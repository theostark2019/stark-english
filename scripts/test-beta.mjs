import fs from 'node:fs';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {loadProjectModule} from './load-project-module.mjs';
process.on('uncaughtException',e=>{console.error(e.message,e.code||'');process.exit(1);});
const {loginDestination,safeReturnPath}=loadProjectModule('src/lib/login-destination.ts');
const {saoPauloTimestamp,saoPauloInput,betaError}=loadProjectModule('src/lib/beta.ts');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};const denied=async(fn,code)=>{await assert.rejects(fn,e=>!code||e.code===code);checks++};
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const [principal,student,teacher,inactive,legacyAdmin,coordinator,program,registry,source]=[1,2,3,4,5,6,100,200,201].map(uuid);
const db=await PGlite.create();
try{
 await db.exec(fs.readFileSync('scripts/fixtures/publication-lms.sql','utf8'));
 await db.exec(fs.readFileSync('scripts/fixtures/publication-existing-functions.sql','utf8'));
 await db.exec(fs.readFileSync('scripts/fixtures/publication-assignment-functions.sql','utf8'));
 for(const suffix of ['authoring_foundation','authoring_block_editor','authoring_validated_import','authoring_publication_and_access'])await db.exec(fs.readFileSync('supabase/migrations/'+fs.readdirSync('supabase/migrations').find(f=>f.endsWith('_'+suffix+'.sql')),'utf8'));
 await db.exec(`create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function app_private.staff_level() returns text language sql stable security definer set search_path='' as $$select hierarchy from public.staff_profiles where user_id=auth.uid() and active$$;
 create function app_private.staff_rank(text) returns integer language sql immutable as $$select case $1 when 'Principal' then 6 when 'Coordinator' then 5 when 'Teacher' then 3 else 0 end$$;
 alter table courses add unique(slug);alter table enrollments add unique(student_id,course_id);alter table staff_student_assignments add unique(staff_id,student_id);
 create table notion_student_registry(id uuid primary key default gen_random_uuid(),source_page_url text unique,full_name text,source_status text,academic_fields jsonb default '{}',contact_fields jsonb default '{}',linked_student_id uuid unique,assigned_course_id uuid,assigned_teacher_id uuid,course_assignment_basis text,imported_at timestamptz default now(),updated_at timestamptz default now(),assignment_updated_at timestamptz);
 create table notion_registry_assignment_audit(id uuid default gen_random_uuid(),registry_student_id uuid,previous_course_id uuid,new_course_id uuid,previous_teacher_id uuid,new_teacher_id uuid,changed_by uuid);
 create table student_portfolios(student_id uuid primary key,fields jsonb,notion_page_url text,updated_at timestamptz);
 create table student_contact_profiles(student_id uuid primary key,fields jsonb,updated_at timestamptz);
 create table student_course_requests(id uuid primary key default gen_random_uuid(),student_id uuid,course_id uuid,status text default 'pending',requested_at timestamptz default now(),reviewed_at timestamptz,reviewed_by uuid,review_note text);
 create schema extensions;
 -- Deterministic token digest fixture. Cryptographic token entropy is outside this integration test.
 create function extensions.digest(bytea,text) returns bytea language sql immutable as $$select convert_to(md5($1),'UTF8')$$;
 create function extensions.gen_random_bytes(integer) returns bytea language sql as $$select convert_to(repeat('x',$1),'UTF8')$$;
 create function public.redeem_student_invite(uuid) returns boolean language sql as $$select false$$;
 create function public.staff_create_student_invite(text,uuid) returns boolean language sql as $$select false$$;
 insert into profiles values('${principal}','Principal','admin'),('${student}','Student','student'),('${teacher}','Teacher','teacher'),('${inactive}','Inactive','admin'),('${legacyAdmin}','Legacy admin','admin'),('${coordinator}','Coordinator','teacher');
 insert into auth.users values('${principal}','principal@example.test',now()),('${student}','student@example.test',now());
 insert into staff_profiles values('${principal}','Principal',true),('${teacher}','Teacher',true),('${inactive}','Principal',false),('${coordinator}','Coordinator',true);
 insert into teacher_profiles values('${principal}',true),('${teacher}',true);
 insert into courses values('${program}','stark-english','Stark English','Existing program');
 insert into notion_student_registry(id,source_page_url,full_name,source_status,contact_fields,assigned_course_id,assigned_teacher_id) values('${registry}','https://www.notion.so/${source.replaceAll('-','')}','Existing student','Student','{"Email":"student@example.test"}','${program}','${principal}');
 `);
 await db.exec(fs.readFileSync('docs/student_registration_invites.sql','utf8'));
 await db.exec(fs.readFileSync('docs/course_choice_approval_fix.sql','utf8'));
 await db.exec(fs.readFileSync('supabase/migrations/'+fs.readdirSync('supabase/migrations').find(f=>f.endsWith('_beta_private_crm.sql')),'utf8'));
 async function as(user,sql,params=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return (await db.query(sql,params)).rows;}
 const value=async(u,s,p=[])=>Object.values((await as(u,s,p))[0])[0];
 const rpc=(u,a,d={})=>value(u,'select beta_workspace($1,$2::jsonb)',[a,JSON.stringify(d)]);
 const root=async(s,p=[])=>{await db.exec('reset role');return (await db.query(s,p)).rows;};
 const batch=[{url:'https://app.notion.com/p/'+source.replaceAll('-',''),name:'Existing student',status:'Student',email:'student@example.test',phone:'35999999999',fields:{CEFR:['A1']}},{url:'https://app.notion.com/p/'+uuid(202).replaceAll('-',''),name:'Prospect one',status:'Lead',email:'',phone:'35999999999',fields:{Action:'Converse sobre objetivos'}},{url:'https://app.notion.com/p/'+uuid(203).replaceAll('-',''),name:'Guardian sample',status:'Guardian',email:'',phone:'35999999999',fields:{}}];
 await denied(()=>root('select beta_private.import_people($1::jsonb,$2)',[JSON.stringify(batch),student]),'42501');
 eq((await root('select beta_private.import_people($1::jsonb,$2) result',[JSON.stringify(batch),principal]))[0].result.inserted,3,'Import includes every source category');
 eq((await root('select beta_private.import_people($1::jsonb,$2) result',[JSON.stringify(batch),principal]))[0].result.alreadyImported,true,'Exact import is idempotent');
 eq((await root('select beta_private.import_people($1::jsonb,$2) result',[JSON.stringify([...batch].reverse()),principal]))[0].result.inserted,0,'Reordered import never duplicates a source identity');
 eq((await root('select count(*)::int n from notion_student_registry'))[0].n,1,'Existing student registry is not duplicated');
 let state=await rpc(principal,'read');const existing=state.people.find(p=>p.source_page_id===source),lead=state.people.find(p=>p.category==='lead');
 eq(existing.registry_id,registry,'Matching source IDs link old and new Notion URL forms');eq(state.stats.students,1);eq(state.stats.leads,1);eq(state.stats.duplicates,3,'Shared family phone is flagged, never merged');eq(state.people.length,3);
 for(const user of [null,student,teacher,inactive,legacyAdmin,coordinator]){
  await denied(()=>rpc(user,'read'),'42501');await denied(()=>rpc(user,'save_person',{id:uuid(300),expectedRevision:0,name:'Forged admin',email:'',phone:'',category:'lead'}),'42501');
  if(user){eq((await as(user,'select * from beta_people')).length,0,'RLS prevents direct reads');await denied(()=>as(user,"insert into beta_events(actor_id,action) values($1,'forged')",[user]),'42501');}
  await denied(()=>as(user,'select beta_private.import_people($1::jsonb,$2)',[JSON.stringify(batch),principal]),'42501');
 }
 for(const table of ['beta_people','beta_opportunities','beta_events','beta_identity_reviews','beta_import_batches']){eq((await as(student,'select * from '+table)).length,0);await denied(()=>as(principal,'delete from '+table),'42501');}
 await denied(()=>as(principal,"update profiles set role='admin' where id=$1",[student]),'42501');
 await denied(()=>as(student,'select redeem_student_invite($1)',[uuid(999)]),'42501');
 await denied(()=>rpc(principal,'read',{ownerId:student}),'22023');
 await denied(()=>rpc(principal,'save_person',{id:lead.id,expectedRevision:1,name:'Changed',email:'bad email',phone:'',category:'lead'}),'22023');
 await rpc(principal,'save_person',{id:lead.id,expectedRevision:1,name:'Updated prospect',email:'prospect@example.test',phone:'35999999999',category:'lead'});
 await denied(()=>rpc(principal,'save_person',{id:lead.id,expectedRevision:1,name:'Stale overwrite',email:'',phone:'',category:'lead'}),'40001');
 await root('select beta_private.import_people($1::jsonb,$2)',[JSON.stringify(batch.slice(0,2)),principal]);eq((await rpc(principal,'read',{personId:lead.id})).person.full_name,'Updated prospect','Reimport never overwrites local work');
 const payload={id:lead.id,expectedRevision:1,stage:'qualified',programId:program,offerId:'',nextAction:'Call with diagnosis options',nextActionAt:'2026-01-01T13:00:00-03:00',note:'Commercial context'};
 await rpc(principal,'save_lead',payload);state=await rpc(principal,'read',{personId:lead.id});eq(state.person.stage,'qualified');eq(state.stats.overdue,1,'Overdue actions derive from actual dates');
 eq((await rpc(principal,'read',{section:'crm',stage:'qualified',due:true})).total,1,'CRM filters combine stage and overdue date');eq((await rpc(principal,'read',{section:'crm',stage:'new'})).total,0,'CRM stage filters use current stage, not imported status');eq((await rpc(principal,'read',{section:'crm',waiting:true})).total,0,'Waitlist filter is separate from sales stage');
 await denied(()=>rpc(principal,'save_lead',payload),'40001');
 await denied(()=>rpc(principal,'save_lead',{...payload,expectedRevision:2,stage:'lost',lostReason:''}),'22023');
 await denied(()=>rpc(principal,'save_lead',{...payload,expectedRevision:2,stage:'won'}),'22023');
 await rpc(principal,'save_lead',{...payload,expectedRevision:2,stage:'lost',lostReason:'Not available this semester'});eq((await rpc(principal,'read')).stats.leads,0);
 eq((await rpc(principal,'read',{section:'alunos'})).people.length,1);eq((await rpc(principal,'read',{search:'Updated'})).people.length,1);eq((await rpc(principal,'read',{section:'crm'})).people.length,1);
 state=await rpc(principal,'read',{section:'revisao'});const pair=state.duplicates[0];await rpc(principal,'different_people',{id:pair.a,otherId:pair.b,note:'Responsible adult and learner, separately verified'});eq((await rpc(principal,'read')).stats.duplicates,2);eq((await rpc(principal,'read')).stats.people,3,'Review retains both records');
 await rpc(principal,'prepare_registration',{id:lead.id,programId:program,teacherId:principal});const prepared=(await rpc(principal,'read',{personId:lead.id})).person.registry_id;assert.ok(prepared);checks++;
 await rpc(principal,'prepare_registration',{id:lead.id,programId:program,teacherId:principal});eq((await root('select count(*)::int n from notion_student_registry'))[0].n,2,'Preparing an invitation is idempotent');
 eq((await root('select count(*)::int n from enrollments'))[0].n,0,'Import and preparation grant no courses');
 const token='a'.repeat(64);
 await root("insert into student_registration_invites(registry_student_id,token_hash,issued_by,expires_at) values($1,extensions.digest(convert_to($2,'UTF8'),'sha256'),$3,now()+interval '1 day')",[registry,token,principal]);
 eq((await value(student,'select student_claim_registration_invite($1)',[token])).status,'linked','Verified invitation binds identity only');
 eq((await root('select count(*)::int n from enrollments'))[0].n,0,'Accepting the invitation does not release content');
 await rpc(principal,'request_program',{id:existing.id,programId:program});const req=(await root('select id from student_course_requests'))[0].id;
 await denied(()=>value(teacher,'select teacher_review_course_request($1,true,$2)',[req,'I am the teacher']),'42501');
 await denied(()=>value(principal,'select teacher_review_course_request($1,true,$2)',[req,'']),'22023');
 await value(principal,'select teacher_review_course_request($1,true,$2)',[req,'Beta access released by Principal after manual review']);
 eq((await root('select count(*)::int n from enrollments'))[0].n,1,'Principal explicitly grants the selected program');
 const audit=(await root("select actor_id,details from beta_events where action='principal_course_override'"))[0];eq(audit.actor_id,principal);eq(audit.details.reason,'Beta access released by Principal after manual review');
 // Storefront conversion uses the actual authoring operations and cannot activate the entitlement.
 const authored=uuid(700),offer=uuid(701);await db.exec('reset role;begin');await root("insert into authoring_items(id,kind,program_id,owner_id,current_revision,state) values($1,'course',$2,$3,1,'published')",[authored,program,principal]);
 await root("insert into authoring_revisions(item_id,revision,document,content_hash,created_by) values($1,1,'{\"schemaVersion\":1}','hash',$2)",[authored,principal]);
 await root("insert into authoring_publications(item_id,revision,kind,program_id,title,description,level,minutes,category,cover_url,published_by) values($1,1,'course',$2,'Published course','Description','A1',60,'series','',$3)",[authored,program,principal]);await db.exec('commit');
 await root("insert into authoring_offers(id,title,description,visibility,created_by) values($1,'Beta package','Description',array['staff'],$2)",[offer,principal]);await root('insert into authoring_offer_courses values($1,$2,1)',[offer,authored]);
 await denied(()=>rpc(principal,'save_lead',{...payload,expectedRevision:3,stage:'won',offerId:offer}),'22023');
 await rpc(principal,'save_lead',{id:existing.id,expectedRevision:0,stage:'won',offerId:offer,programId:program,nextAction:'Confirm payment'});
 eq((await root('select state from authoring_enrollments'))[0].state,'pending','Won creates an actual pending enrollment');eq((await root('select count(*)::int n from authoring_entitlements'))[0].n,0,'Won never grants lesson access');
 for(const [staff,target] of [[null,'/dashboard'],[{hierarchy:'Principal',active:true},'/beta'],[{hierarchy:'Teacher',active:true},'/teacher'],[{hierarchy:'Principal',active:false},'/dashboard']])eq(loginDestination(staff),target);
 for(const target of ['https://evil.test','//evil.test','/\\evil.test','\n/dashboard','javascript:alert(1)'])eq(safeReturnPath(target),null);
 eq(loginDestination({hierarchy:'Principal',active:true},'/teacher/authoring'),'/teacher/authoring');eq(saoPauloTimestamp('2026-12-08T14:30'),'2026-12-08T17:30:00.000Z');eq(saoPauloInput('2026-12-08T17:30:00Z'),'2026-12-08T14:30');eq(betaError({message:'internal SQL secret'}).includes('secret'),false);
 const newPerson={id:uuid(900),expectedRevision:0,name:'New private contact',email:'new@example.test',phone:'',category:'review'};
 await rpc(principal,'save_person',newPerson);eq((await rpc(principal,'save_person',newPerson)).alreadyCreated,true,'Retry of a committed new contact preserves one identity');
 await denied(()=>rpc(principal,'save_person',{...newPerson,name:'Different request reusing the identity'}),'40001');
 if(process.env.STARK_BETA_IMPORT_SQL){
  const sql=fs.readFileSync(process.env.STARK_BETA_IMPORT_SQL,'utf8').replace(/,'[a-f0-9-]+'::uuid\) result;\s*$/i,",'"+principal+"'::uuid) result;");
  await db.exec('reset role');const result=(await db.query(sql)).rows[0].result;
  eq(result.inserted,293,'Full private source rehearsal imports all 293 records');
  eq((await root("select count(*)::int n from beta_people where source_status='Student'"))[0].n,59,'All 58 source students survive alongside the isolated test student');
  eq((await db.query(sql)).rows[0].result.alreadyImported,true,'Full private source rehearsal is idempotent');
 }
 console.log(`Beta: ${checks} import, deduplication, RLS, role, CRM, login, invitation and paid-access checks passed.`);
}finally{await db.close();}
