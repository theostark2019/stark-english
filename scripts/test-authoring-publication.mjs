import fs from 'node:fs';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {loadProjectModule} from './load-project-module.mjs';
import {validBlockData} from './fixtures/authoring-block-cases.mjs';
const lib=loadProjectModule('src/lib/authoring-publication.ts');
const auth=loadProjectModule('src/lib/authoring.ts');
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const [principal,author,reviewer,publisher,student,other,inactive,payment,program,foreign,legacy,legacySeries]=[1,2,3,4,5,6,7,8,100,101,102,103].map(uuid);
let n=1000,checks=0;
const eq=(a,b,label)=>{assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),label);checks++};
const ok=(v,label)=>{assert.ok(v,label);checks++};
const db=await PGlite.create();
try{
 await db.exec(fs.readFileSync('scripts/fixtures/publication-lms.sql','utf8'));
 await db.exec(fs.readFileSync('scripts/fixtures/publication-existing-functions.sql','utf8'));
 await db.exec(fs.readFileSync('scripts/fixtures/publication-assignment-functions.sql','utf8'));
 for(const suffix of ['authoring_foundation','authoring_block_editor','authoring_validated_import','authoring_publication_and_access']){
  const file=fs.readdirSync('supabase/migrations').find(f=>f.endsWith('_'+suffix+'.sql'));await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
 }
 await db.exec(`create trigger credit_finalized_lesson after update of status on lesson_attempts for each row execute function app_private.credit_finalized_lesson_attempt();
 grant usage on schema app_private to authenticated;
 grant select on courses,series,episodes to authenticated;
 grant select,insert,update on lesson_assignments,lesson_attempts,lesson_responses,lesson_submission_files,stark02_work_sessions to authenticated;
 insert into profiles values('${principal}','Principal','admin'),('${author}','Author','teacher'),('${reviewer}','Reviewer','teacher'),('${publisher}','Publisher','teacher'),('${student}','Student','student'),('${other}','Other','student'),('${inactive}','Inactive','teacher'),('${payment}','Payment','teacher');
 insert into staff_profiles values('${principal}','Principal',true),('${author}','Teacher',true),('${reviewer}','Coordinator',true),('${publisher}','Monitor',true),('${inactive}','Teacher',false),('${payment}','Instructor',true);
 insert into teacher_profiles values('${author}',true),('${reviewer}',true),('${principal}',true);
 insert into courses values('${program}','agroenglish','AgroEnglish','Program'),('${foreign}','med-english','Med','Other');
 insert into series values('${legacySeries}','${foreign}','old','Original');
 insert into episodes(id,series_id,code,title,level,minutes,status,lesson_body) values('${legacy}','${legacySeries}','MED-01','Original lesson','A1',40,'published','ORIGINAL BODY');
 insert into staff_student_assignments values('${author}','${student}',true);`);
 async function as(user,sql,params=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return (await db.query(sql,params)).rows;}
 const value=async(user,sql,params=[])=>Object.values((await as(user,sql,params))[0])[0];
 const rpc=(user,name,action,data)=>value(user,`select public.${name}($1,$2::jsonb)`,[action,JSON.stringify(data)]);
 const wf=(u,a,d)=>rpc(u,'authoring_workflow',a,d),ops=(u,a,d)=>rpc(u,'authoring_operations',a,d),learn=(u,a,d)=>rpc(u,'authoring_learning',a,d);
 const denied=async(fn,code)=>{await assert.rejects(fn,e=>!code||e.code===code);checks++};
 for(const [staff,caps] of [[author,[true,false,false]],[reviewer,[false,true,false]],[publisher,[false,false,true]]])await rpc(principal,'authoring_command','access',{staffId:staff,canAuthor:caps[0],canReview:caps[1],canPublish:caps[2]});
 const lesson=auth.newAuthoringDocument('lesson',{title:'Farm visit',description:'An original lesson',level:'A1',template:'applied',objectives:['Introduce your work.'],minutes:45},()=>uuid(++n));
 for(const b of lesson.blocks)b.data=JSON.parse(JSON.stringify(validBlockData[b.type]));
 eq(lib.publicationProblems('lesson',lesson),[],'Complete applied lesson is publishable');
 const id=uuid(++n),course=uuid(++n);
 await rpc(author,'authoring_command','create',{id,kind:'lesson',programId:program,document:lesson});
 let info=await wf(author,'read',{id});eq(info.problems,[],'SQL and TypeScript readiness agree');eq(info.canPublish,false,'Author cannot publish');
 for(const user of [null,student,inactive])await denied(()=>wf(user,'read',{id}),'42501');
 await denied(()=>wf(author,'publish',{id,expectedRevision:1}),'42501');
 await denied(()=>wf(publisher,'publish',{id,expectedRevision:1}),'22023');
 await wf(author,'submit',{id,expectedRevision:1});
 await denied(()=>rpc(author,'authoring_command','save',{id,expectedRevision:1,document:{...lesson,title:'Changed'}}),'22023');
 await denied(()=>wf(author,'approve',{id,expectedRevision:1}),'42501');
 await denied(()=>wf(reviewer,'changes',{id,expectedRevision:1,note:''}),'22023');
 await wf(reviewer,'changes',{id,expectedRevision:1,note:'Conferir os exemplos.'});eq((await wf(author,'read',{id})).state,'draft','Review can return with an actionable note');
 await wf(author,'submit',{id,expectedRevision:1});await wf(reviewer,'approve',{id,expectedRevision:1});
 await denied(()=>wf(publisher,'publish',{id,expectedRevision:1,coverUrl:'javascript:alert(1)'}),'22023');
 await wf(publisher,'publish',{id,expectedRevision:1});await wf(publisher,'publish',{id,expectedRevision:1});
 await db.exec('reset role');eq((await db.query('select count(*)::int n from episodes where id=$1',[id])).rows[0].n,1,'Publishing uses the same canonical lesson ID exactly once');
 eq((await db.query('select lesson_body from episodes where id=$1',[legacy])).rows[0].lesson_body,'ORIGINAL BODY','Legacy body preserved');
 const courseDoc=auth.newAuthoringDocument('course',{title:'Visits and introductions',description:'A new course',level:'A1',template:'applied',objectives:['Introduce colleagues.'],minutes:85},()=>uuid(++n));
 courseDoc.modules=[{id:uuid(++n),title:'Introductions',description:'Course module',lessons:[{id},{id:legacy}]}];
 await rpc(author,'authoring_command','create',{id:course,kind:'course',programId:program,document:courseDoc});
 await wf(author,'submit',{id:course,expectedRevision:1});
 // A subsequent lesson release cannot change a course already submitted for review.
 await wf(author,'new_draft',{id,expectedRevision:1});await rpc(author,'authoring_command','save',{id,expectedRevision:2,document:{...lesson,title:'Farm visit, second edition',minutes:90}});
 await wf(author,'submit',{id,expectedRevision:3});await wf(reviewer,'approve',{id,expectedRevision:3});await wf(publisher,'publish',{id,expectedRevision:3});
 await wf(reviewer,'approve',{id:course,expectedRevision:1});await wf(publisher,'publish',{id:course,expectedRevision:1,category:'film'});
 await db.exec('reset role');eq((await db.query('select lesson_revision from authoring_publication_lessons where course_id=$1 and lesson_id=$2',[course,id])).rows[0].lesson_revision,1,'Review freezes course lesson dependencies');
 await denied(()=>learn(student,'catalog',{}),'42501');await denied(()=>learn(student,'player',{id}),'42501');
 eq(await value(null,'select authoring_storefront()'),[],'No published offer means no fabricated storefront');
 const offer=uuid(++n),offerData={id:offer,expectedRevision:0,title:'Visits package',description:'Enrollment test',visibility:['public'],accessDays:30,graceDays:7,courses:[{id:course,revision:1}]};
 await denied(()=>ops(author,'offer_save',offerData),'42501');await ops(publisher,'offer_save',offerData);
 eq((await value(null,'select authoring_storefront()')).length,1,'Public offers available before login without internal lesson content');
 const enrollment=await ops(student,'request',{id:offer});eq((await ops(student,'request',{id:offer})).id,enrollment.id,'Repeated enrollment request is idempotent');
 await denied(()=>ops(student,'confirm',{id:enrollment.id}),'42501');await denied(()=>ops(publisher,'confirm',{id:enrollment.id}),'42501');
 eq((await ops(publisher,'read',{})).students,[],'Publishers do not receive the student roster');eq((await ops(publisher,'read',{})).enrollments,[],'Publishing does not expose student enrollment data');
 eq((await ops(student,'read',{})).enrollments[0].live,false,'Pending request never releases content');
 await denied(()=>learn(student,'player',{id,courseId:course}),'42501');
 await denied(()=>ops(principal,'override',{id:enrollment.id,note:''}),'22023');
 await ops(principal,'payment_access',{staffId:payment,enabled:true});
 await ops(payment,'confirm',{id:enrollment.id});
 eq((await value(student,'select learning_access_context()')).authored,true,'Released authoring enrollment opens internal discovery');
 let catalog=await learn(student,'catalog',{});eq(catalog[0].owned,true,'Student sees contracted published course');
 const outline=await learn(student,'course',{id:course});eq(outline.lessons[0].revision,1,'Course uses approved pinned lesson revision');
 let context=await learn(student,'player',{id,courseId:course});eq(context.revision,1,'Student receives the contracted lesson instead of latest revision 3');eq(context.assignment,null,'Reading a player does not auto-create an assignment');
 eq((await learn(principal,'player',{id,courseId:course})).revision,1,'Staff viewing a course also receives its published manifest revision');
 context=await learn(student,'start',{id,courseId:course});ok(context.attempt?.id,'Start reuses the established LMS attempts');
 const storagePath=student+'/'+context.attempt.id+'/evidence.webm';
 await as(student,"insert into storage.objects(bucket_id,name) values('lesson-submissions',$1)",[storagePath]);
 eq((await as(student,'select * from storage.objects where name=$1',[storagePath])).length,1,'Own evidence storage is available during a released enrollment');
 eq((await as(other,'select * from storage.objects where name=$1',[storagePath])).length,0,'Another student cannot download this evidence');
 const ownDashboard=await learn(student,'dashboard',{});eq(ownDashboard.courses[0].id,course,'Dashboard receives the actual contracted course');eq(ownDashboard.programIds.sort(),[program,foreign].sort(),'Program metadata covers reused original lessons without granting whole programs');
 const available=await as(author,'select * from supervision_available_lessons($1)',[student]);eq(available.length,2,'Teacher can assign contracted authored and original lessons without a whole-program enrollment');
 eq(await value(author,'select supervision_assign_lesson($1,$2)',[student,id]),context.assignment.id,'Teacher assignment reuses the canonical version-pinned activity');
 const legacyStart=await learn(student,'start',{id:legacy,courseId:course});eq(legacyStart.legacy,true,'A packaged original lesson opens its established player');
 eq((await as(student,'select lesson_body from episodes where id=$1',[legacy]))[0].lesson_body,'ORIGINAL BODY','RLS grants the exact reused original lesson');
 eq((await learn(student,'start',{id,courseId:course})).attempt.id,context.attempt.id,'Repeated start never duplicates activity attempts');
 await denied(()=>learn(other,'player',{assignmentId:context.assignment.id}),'42501');
 await denied(()=>learn(other,'save',{attemptId:context.attempt.id,answers:{}}),'42501');
 await denied(()=>learn(student,'save',{attemptId:context.attempt.id,answers:{unknown:{text:'forged'}}}),'22023');
 await denied(()=>learn(student,'submit',{attemptId:context.attempt.id,answers:{}}),'22023');
 const answers=Object.fromEntries(lesson.blocks.map(b=>[b.id,b.type==='production'?{text:Array(32).fill('word').join(' ')}:b.type==='transfer'?{text:'I introduce a new colleague.'}:b.type==='feedback'?{text:'I added a clearer role.'}:b.type==='reading'?{completed:true,values:['Coffee.']}:b.type==='rehearsal'?{values:['She is a grower.','He grows coffee.']}:{completed:true}]));
 eq(lib.playerResponseProblems(lesson,answers),[],'Student response contract covers all applied blocks');
 await learn(student,'save',{attemptId:context.attempt.id,answers});eq((await learn(student,'player',{assignmentId:context.assignment.id})).answers,answers,'Saved answers return from the same canonical attempt');
 await as(student,'select stark02_log_work($1,$2,60)',[uuid(++n),context.assignment.id]);
 await learn(student,'submit',{attemptId:context.attempt.id,answers});
 const review=await learn(author,'review',{attemptId:context.attempt.id});eq(review.revision,1,'Reviewer receives the pinned document and rubric');
 await db.exec('reset role');await db.query('update staff_profiles set active=false where user_id=$1',[author]);await denied(()=>value(author,'select claim_lesson_attempt($1)',[context.attempt.id]),'42501');await db.exec('reset role');await db.query('update staff_profiles set active=true where user_id=$1',[author]);
 await value(author,'select claim_lesson_attempt($1)',[context.attempt.id]);
 await denied(()=>value(author,"select review_lesson_attempt($1,'finalized','Good work.',$2::jsonb)",[context.attempt.id,JSON.stringify({task:4})]),'22023');
 const criteria=lib.assessmentCriteria(lesson),scores=Object.fromEntries(criteria.map(c=>[c.key,c.maximum]));
 await value(author,"select review_lesson_attempt($1,'finalized','Clear introduction. Keep practicing.',$2::jsonb)",[context.attempt.id,JSON.stringify(scores)]);
 await db.exec('reset role');eq((await db.query('select minutes from lesson_completion_credits where attempt_id=$1',[context.attempt.id])).rows[0].minutes,45,'Credits use original 45-minute revision, not new 90-minute metadata');
 eq((await db.query('select count(*)::int n from lesson_completion_credits where student_id=$1 and episode_id=$2',[student,id])).rows[0].n,1,'Canonical lesson credit is counted once');
 await denied(()=>as(student,'update lesson_assignments set authoring_revision=3 where id=$1',[context.assignment.id]),'42501');
 await denied(()=>as(student,'update lesson_attempts set authoring_revision=3 where id=$1',[context.attempt.id]),'42501');
 await ops(payment,'reject',{id:enrollment.id,note:'Comprovante rejeitado.'});eq((await ops(student,'read',{})).enrollments[0].live,true,'Already-released enrollment enters grace period');
 await db.exec('reset role');await db.query("update authoring_enrollments set regularize_until=now()-interval '1 minute' where id=$1",[enrollment.id]);
 await denied(()=>learn(student,'player',{assignmentId:context.assignment.id}),'42501');await denied(()=>as(student,'select stark02_log_work($1,$2,60)',[uuid(++n),context.assignment.id]),'42501');
 eq((await as(student,'select * from storage.objects where name=$1',[storagePath])).length,0,'Expired grace also blocks new evidence download URLs');
 await denied(()=>as(student,"insert into storage.objects(bucket_id,name) values('lesson-submissions',$1)",[storagePath+'.new']),'42501');
 await ops(principal,'override',{id:enrollment.id,note:'Acesso autorizado para regularização.'});eq((await ops(student,'read',{})).enrollments[0].live,true,'Principal override releases with a mandatory reason');
 await ops(payment,'suspend',{id:enrollment.id,note:'Suspender para teste.'});await denied(()=>learn(student,'player',{id}),'42501');
 await ops(payment,'confirm',{id:enrollment.id});await db.exec('reset role');await db.query("update authoring_enrollments set expires_at=now()-interval '1 second' where id=$1",[enrollment.id]);await denied(()=>learn(student,'player',{id}),'42501');
 // Four visibility modes can be combined. Private tokens never appear in storefront results.
 for(const visibility of [['private'],['staff'],['students'],['public','students']]){
  const offer2=uuid(++n);await ops(publisher,'offer_save',{...offerData,id:offer2,visibility});
  const all=(await ops(publisher,'read',{})).offers;const token=all.find(o=>o.id===offer2).private_token;
  const seen=(await value(other,'select authoring_storefront()')).some(o=>o.id===offer2);eq(seen,visibility.includes('public'),'Visibility '+visibility.join('+'));
  if(visibility[0]==='private'){const privateView=await value(other,'select authoring_storefront($1)',[token]);ok(privateView.some(o=>o.id===offer2),'Private link grants storefront discovery only');ok(!JSON.stringify(privateView).includes(token),'Storefront never leaks private link tokens');await denied(()=>ops(other,'request',{id:offer2}),'42501');await ops(other,'request',{id:offer2,token});}
  if(visibility[0]==='staff')await denied(()=>ops(other,'request',{id:offer2}),'42501');
 }
 const pending=(await ops(other,'read',{})).enrollments[0];await ops(payment,'reject',{id:pending.id,note:'Rejeitado antes da liberação.'});eq((await ops(other,'read',{})).enrollments[0].live,false,'Rejecting the first proof never grants access');
 await db.exec('reset role');eq((await db.query("select count(*)::int n from authoring_operations_audit where action='override' and details->>'note'<>''")).rows[0].n,1,'Principal override keeps actor, timestamp and reason in immutable audit');
 for(const table of ['authoring_publications','authoring_workflow_events','authoring_entitlements','authoring_enrollments'])await denied(()=>as(student,'select * from '+table),'42501');
 for(const name of ['authoring_workflow','authoring_operations','authoring_learning'])eq(await value(principal,"select p.prosecdef from pg_proc p where p.oid=$1::regprocedure",[name+'(text,jsonb)']),false,'Public API is invoker');
 eq((await value(principal,"select public.authoring_catalog('existing','',0,30)")).items.length,1,'Canonical authoring projections are excluded from legacy catalog');
 await denied(()=>as(principal,"select authoring_private.publication_problems('lesson','{}')"),'42501');
 // Real contract validation is reused by publication, including URL safety and missing blocks.
 for(const [type,data] of Object.entries(validBlockData)){
  const custom={...lesson,template:'custom',blocks:[{id:uuid(++n),type,title:'Exercise',instructions:'',data}]};
  const newId=uuid(++n);await rpc(principal,'authoring_command','create',{id:newId,kind:'lesson',programId:program,document:custom});eq((await wf(principal,'read',{id:newId})).problems.length,lib.publicationProblems('lesson',custom).length,'Readiness parity: '+type);
 }
 for(const [level,minutes] of [['B1+',1],['B2+',600],['C1',5],['C2',240]]){const target=uuid(++n),doc={...lesson,title:'Level '+level,level,minutes};await rpc(principal,'authoring_command','create',{id:target,kind:'lesson',programId:program,document:doc});for(const a of ['submit','approve','publish'])await wf(principal,a,{id:target,expectedRevision:1});eq((await learn(principal,'player',{id:target})).document.level,level,'Publishing supports '+level+' and '+minutes+' minutes');}
 await db.exec('reset role');eq((await db.query('select count(*)::int n from teacher_lesson_authorship where teacher_id=$1 and episode_id=$2',[author,id])).rows[0].n,1,'Teacher authorship KPI counts the canonical lesson once across publications');
 // Renewal may continue a previously pinned canonical activity, without silently migrating evidence.
 await wf(author,'new_draft',{id:course,expectedRevision:1});
 for(const action of ['submit','approve','publish'])await wf(principal,action,{id:course,expectedRevision:2});
 await ops(publisher,'offer_save',{...offerData,expectedRevision:1,courses:[{id:course,revision:2}]});
 const renewed=await ops(student,'request',{id:offer});await ops(payment,'confirm',{id:renewed.id});
 eq((await learn(student,'course',{id:course})).revision,2,'Renewal receives the newly contracted course edition');
 eq((await learn(student,'player',{id,courseId:course})).revision,1,'Canonical activity evidence stays on its original version across renewal');
 const newStudentEnrollment=await ops(other,'request',{id:offer});await ops(payment,'confirm',{id:newStudentEnrollment.id});
 eq((await learn(other,'player',{id,courseId:course})).revision,3,'New students receive the lesson edition pinned in the new offer');
 // Published tables and work state roll back together if the projection cannot be written.
 const fail=uuid(++n);await rpc(principal,'authoring_command','create',{id:fail,kind:'lesson',programId:program,document:{...lesson,title:'Atomic publication test'}});for(const a of ['submit','approve'])await wf(principal,a,{id:fail,expectedRevision:1});
 await db.exec('reset role');await db.exec(`create function reject_publication_test() returns trigger language plpgsql as $$begin if new.item_id='${fail}' then raise exception 'Synthetic failure';end if;return new;end$$;create trigger reject_publication_test before insert on authoring_publications for each row execute function reject_publication_test();`);
 await denied(()=>wf(principal,'publish',{id:fail,expectedRevision:1}),'P0001');await db.exec('reset role');eq((await db.query('select count(*)::int n from episodes where id=$1',[fail])).rows[0].n,0,'Publication failure leaves no half-published episode');eq((await wf(principal,'read',{id:fail})).state,'approved','Publication failure preserves the approved work state');
 console.log(`Authoring publication: ${checks} workflow, immutable manifest, canonical identity, four visibilities, manual access, pinned player, review, credit, grace, revocation and privacy checks passed.`);
}catch(e){console.error(e.stack,e.code||'',e.query?.slice(0,200)||'');process.exitCode=1;}finally{await db.close();}
