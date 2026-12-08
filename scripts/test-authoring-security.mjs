import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadProjectModule} from './load-project-module.mjs';
import {validBlockData,invalidBlockCases} from './fixtures/authoring-block-cases.mjs';
process.on('uncaughtException',e=>{console.error(e.message,e.code||'');process.exit(1);});
const db=await PGlite.create();
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const [principal,a,b,monitor,inactive,student,outsider,program,series,legacy,course,lesson]=[1,2,3,4,5,6,7,100,101,102,200,201].map(uuid);
const [coordinator,leader]=[8,9].map(uuid);
await db.exec(`create role authenticated;create role anon;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;
 create table public.profiles(id uuid primary key,full_name text,role text);
 create table public.staff_profiles(user_id uuid primary key,hierarchy text,active boolean);
 create table public.courses(id uuid primary key,slug text,title text);
 create table public.series(id uuid primary key,course_id uuid);
 create table public.episodes(id uuid primary key,series_id uuid,code text,title text,level text,status text,updated_at timestamptz,lesson_body text);
 create table public.lesson_assignments(id uuid,student_id uuid,episode_id uuid);
 create table public.lesson_responses(id uuid,response text);
 create table public.lesson_completion_credits(id uuid,minutes integer);
 create table public.enrollments(student_id uuid,course_id uuid);
 insert into profiles values('${principal}','Principal','admin'),('${a}','Author A','teacher'),('${b}','Author B','teacher'),('${monitor}','Monitor','student'),('${inactive}','Inactive','teacher'),('${student}','Student','student'),('${outsider}','Not staff','admin');
 insert into profiles values('${coordinator}','Coordinator','student'),('${leader}','Leader','student');
 insert into staff_profiles values('${principal}','Principal',true),('${a}','Teacher',true),('${b}','Instructor',true),('${monitor}','Monitor',true),('${inactive}','Coordinator',false),('${coordinator}','Coordinator',true),('${leader}','Leader',true);
 insert into courses values('${program}','agroenglish','AgroEnglish');insert into series values('${series}','${program}');
 insert into episodes values('${legacy}','${series}','AGRO-A1-01','Legacy original','A1','published',now(),'UNCHANGED ORIGINAL BODY');
 insert into lesson_assignments values('${uuid(500)}','${student}','${legacy}');
 insert into lesson_responses values('${uuid(501)}','UNCHANGED STUDENT ANSWER');
 insert into lesson_completion_credits values('${uuid(502)}',60);
 insert into enrollments values('${student}','${program}');
`);
const before=await db.query("select (select row_to_json(x) from episodes x) episode,(select row_to_json(x) from lesson_responses x) response,(select row_to_json(x) from lesson_assignments x) assignment,(select row_to_json(x) from lesson_completion_credits x) credit,(select row_to_json(x) from enrollments x) enrollment");
const migration=fs.readdirSync('supabase/migrations').find(n=>n.endsWith('_authoring_foundation.sql'));
await db.exec(fs.readFileSync('supabase/migrations/'+migration,'utf8'));
const editorMigration=fs.readdirSync('supabase/migrations').find(n=>n.endsWith('_authoring_block_editor.sql'));
if(editorMigration)await db.exec(fs.readFileSync('supabase/migrations/'+editorMigration,'utf8'));
let checks=0;
async function as(user,sql,params=[]){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);await db.exec('set role '+(user?'authenticated':'anon'));return (await db.query(sql,params)).rows;}
const value=async(user,sql,params=[])=>Object.values((await as(user,sql,params))[0])[0];
const eq=(x,y,why)=>{assert.deepEqual(x,y,why);checks++;};
async function denied(fn,code){await assert.rejects(fn,e=>!code||e.code===code);checks++;}
const command=(user,action,payload)=>value(user,'select public.authoring_command($1,$2::jsonb)',[action,JSON.stringify(payload)]);
const catalog=(user,kind='course',search='',offset=0,limit=30)=>value(user,'select public.authoring_catalog($1,$2,$3,$4)',[kind,search,offset,limit]);
const document=(user,id,revision=null)=>value(user,'select public.authoring_document($1,$2)',[id,revision]);
const base={schemaVersion:1,title:'English for Coffee',description:'Professional communication',level:'A1',template:'svo',objectives:['Introduce your work'],minutes:60};
const lessonDoc={...base,title:'Meet a coffee grower',blocks:[{id:uuid(900),type:'vocabulary',title:'Vocabulary',instructions:'',data:{}}]};
const courseDoc={...base,modules:[]};
for(const user of [null,student,inactive,outsider]){
 await denied(()=>catalog(user),'42501');await denied(()=>document(user,course),'42501');
 await denied(()=>command(user,'create',{id:course,kind:'course',programId:program,document:courseDoc}),'42501');
}
for(const user of [a,b,monitor,coordinator,leader]){
 eq((await catalog(user)).access.canAuthor,false,'Staff read does not imply creation');
 eq((await catalog(user,'existing')).items[0].id,legacy,'Staff can inspect existing catalog metadata');
 eq(JSON.stringify(await catalog(user,'existing')).includes('UNCHANGED ORIGINAL BODY'),false,'Catalog omits lesson bodies and student responses');
 await denied(()=>command(user,'create',{id:course,kind:'course',programId:program,document:courseDoc}),'42501');
 await denied(()=>command(user,'access',{staffId:user,canAuthor:true,canReview:true,canPublish:true}),'42501');
}
for(const user of [a,b])await command(principal,'access',{staffId:user,canAuthor:true,canReview:false,canPublish:false});
eq((await catalog(a)).access,{canAuthor:true,manageAccess:false,canReview:false,canPublish:false},'Explicit capabilities are independent');
eq((await catalog(principal)).access.manageAccess,true,'Principal manages access');
eq((await catalog(a)).staff,undefined,'Only Principal sees access administration');
eq((await catalog(principal)).staff.length,6,'Only active staff are grant targets');
await denied(()=>command(principal,'access',{staffId:inactive,canAuthor:true,canReview:true,canPublish:true}),'22023');
const create={id:lesson,kind:'lesson',programId:program,document:lessonDoc};
eq((await command(a,'create',create)).revision,1,'A draft starts at revision 1');
eq((await command(a,'create',create)).created,false,'Retrying the same identity is idempotent');
await denied(()=>command(b,'create',create),'23505');
await denied(()=>command(a,'create',{...create,document:{...lessonDoc,title:'A different identity'}}),'23505');
await denied(()=>command(a,'create',{...create,id:legacy}),'23505');
await denied(()=>command(a,'create',{...create,id:uuid(210),ownerId:b}),'22023');
await denied(()=>command(a,'create',{...create,id:uuid(211),document:{...lessonDoc,state:'published'}}),'22023');
const linkedCourse={...courseDoc,modules:[{id:uuid(901),title:'Introductions',description:'',lessons:[{id:lesson,revision:1},{id:legacy}]}]};
await command(a,'create',{id:course,kind:'course',programId:program,document:linkedCourse});
eq((await document(monitor,course)).document.modules[0].lessons.length,2,'Courses reuse references without copying lesson bodies');
eq((await document(monitor,lesson)).canEdit,false,'Monitor reads content but cannot edit');
eq((await document(a,lesson)).canEdit,true,'Author can edit own draft');
eq((await document(b,lesson)).canEdit,false,'Other authorized author cannot edit someone else');
eq((await document(principal,lesson)).canEdit,true,'Principal can correct a draft');
await denied(()=>command(b,'save',{id:lesson,expectedRevision:1,document:{...lessonDoc,title:'Stolen'}}),'42501');
const revised={...lessonDoc,title:'Meet a coffee grower · revised'};
eq((await command(a,'save',{id:lesson,expectedRevision:1,document:revised})).revision,2,'Saving creates an immutable revision');
eq((await command(a,'create',create)).revision,2,'A late retry of creation does not overwrite a newer revision');
await denied(()=>command(a,'save',{id:lesson,expectedRevision:1,document:{...lessonDoc,title:'Stale overwrite'}}),'40001');
eq((await document(a,lesson,1)).document.title,lessonDoc.title,'Original revision remains unchanged');
eq((await document(a,lesson,1)).canEdit,false,'Historical revisions are read-only');
eq((await document(a,course)).document.modules[0].lessons[0].revision,1,'A pinned reference is not changed by another lesson revision');
eq((await command(a,'save',{id:lesson,expectedRevision:2,document:revised})).changed,false,'Saving identical content does not create noise');
await command(principal,'save',{id:lesson,expectedRevision:2,document:{...revised,description:'Reviewed by Principal'}});
eq((await document(a,lesson)).createdBy,principal,'Actual session actor is recorded');
eq((await document(a,lesson)).history.length,3,'All revisions remain discoverable');
const invalidDocs=[
 {...lessonDoc,schemaVersion:2},{...lessonDoc,minutes:0},{...lessonDoc,minutes:1.5},{...lessonDoc,level:'C3'},
 {...lessonDoc,blocks:[lessonDoc.blocks[0],lessonDoc.blocks[0]]},
 {...lessonDoc,blocks:[{...lessonDoc.blocks[0],type:'html'}]},
 {...lessonDoc,objectives:[null]},{...lessonDoc,title:null},{...lessonDoc,blocks:{}},
 {...lessonDoc,blocks:[{...lessonDoc.blocks[0],data:[]}]},{...lessonDoc,unknown:'injected'}
];
for(const doc of invalidDocs)await denied(()=>command(a,'create',{...create,id:uuid(700),document:doc}),'22023');
for(const refs of [[{id:lesson},{id:lesson}],[{id:uuid(999)}],[{id:lesson,revision:999}],[{id:legacy,revision:1}]]){
 const doc={...courseDoc,modules:[{id:uuid(902),title:'Module',description:'',lessons:refs}]};
 await denied(()=>command(a,'create',{id:uuid(701),kind:'course',programId:program,document:doc}),'22023');
}
const otherCourse=uuid(212);
await command(b,'create',{id:otherCourse,kind:'course',programId:program,document:linkedCourse});
eq((await document(b,otherCourse)).document.modules[0].lessons[0].id,lesson,'The same canonical lesson may be referenced by another course');
eq((await catalog(a,'course')).total,2,'Catalog counts stored drafts');
eq((await catalog(a,'course','Coffee',1,1)).items.length,1,'Catalog pagination is bounded');
await denied(()=>catalog(a,'course','',0,101),'22023');
for(const table of ['authoring_items','authoring_revisions','authoring_access','authoring_audit']){
 eq(await value(student,`select count(*)::int from public.${table}`),0,'Students cannot read authoring tables');
 await denied(()=>as(null,`select * from public.${table}`),'42501');
 await denied(()=>as(a,`delete from public.${table}`),'42501');
}
await denied(()=>as(a,"update public.authoring_items set owner_id=$1 where id=$2",[b,lesson]),'42501');
await denied(()=>as(a,"insert into public.authoring_access(staff_id,can_author,can_review,can_publish,granted_by) values($1,true,true,true,$1)",[a]),'42501');
await denied(()=>command(a,'publish',{id:course}),'22023');
await command(principal,'access',{staffId:a,canAuthor:false,canReview:false,canPublish:false});
eq((await document(a,lesson)).canEdit,false,'Revoked authoring capability takes effect immediately');
await denied(()=>command(a,'save',{id:lesson,expectedRevision:3,document:lessonDoc}),'42501');
await db.exec('reset role');await db.query('update staff_profiles set active=false where user_id=$1',[b]);
await denied(()=>document(b,otherCourse),'42501');
await db.exec('reset role');
await denied(()=>db.query("update public.authoring_revisions set document='{}'::jsonb where item_id=$1",[lesson]),'55000');
await denied(()=>db.query('delete from public.authoring_audit'),'55000');
if(editorMigration){
 const expected=loadProjectModule('src/lib/authoring-blocks.ts').blockValidationSchemas();
 eq((await db.query('select authoring_private.block_schema() schema')).rows[0].schema,JSON.parse(JSON.stringify(expected)),'Browser and database use the same validation schema');
 let index=10000;
 for(const [type,data] of Object.entries(validBlockData)){
  const doc={...lessonDoc,blocks:[{id:uuid(15000),type,title:'Exercise',instructions:'',data}]};
  eq((await command(principal,'create',{id:uuid(++index),kind:'lesson',programId:program,document:doc})).revision,1,type+' data is accepted by the database');
 }
 for(const [name,type,data] of invalidBlockCases){
  const doc={...lessonDoc,blocks:[{id:uuid(15000),type,title:name,instructions:'',data}]};
  await denied(()=>command(principal,'create',{id:uuid(++index),kind:'lesson',programId:program,document:doc}),'22023');
 }
 const vocab={id:uuid(16000),type:'vocabulary',title:'Vocabulary',instructions:'',data:validBlockData.vocabulary};
 const cards={id:uuid(16001),type:'flashcards',title:'Cards',instructions:'',data:{sourceBlockId:vocab.id,includeCumulative:true}};
 await command(principal,'create',{id:uuid(++index),kind:'lesson',programId:program,document:{...lessonDoc,blocks:[vocab,cards]}});
 await denied(()=>command(principal,'create',{id:uuid(++index),kind:'lesson',programId:program,document:{...lessonDoc,blocks:[cards]}}),'22023');
 const refs=user=>value(user,'select public.authoring_references($1::jsonb)',[JSON.stringify([{id:lesson,revision:1},{id:lesson},{id:legacy}])]);
 const rows=await refs(monitor);
 eq(rows.length,3,'Active staff can resolve selected and pinned lesson metadata');
 eq(rows.find(r=>r.id===lesson&&r.revision===1).title,lessonDoc.title,'Pinned reference title comes from the selected version');
 eq(rows.find(r=>r.id===legacy).source,'legacy','Original lesson keeps its canonical identity');
 eq(JSON.stringify(rows).includes('UNCHANGED ORIGINAL BODY'),false,'Reference metadata excludes lesson bodies');
 eq(JSON.stringify(rows).includes('UNCHANGED STUDENT ANSWER'),false,'Reference metadata excludes student responses');
 await denied(()=>refs(student),'42501');await denied(()=>refs(null),'42501');await denied(()=>refs(inactive),'42501');
 await denied(()=>value(monitor,'select public.authoring_references($1::jsonb)',[JSON.stringify([{id:legacy,revision:0}])]),'22023');
}
await db.exec('reset role');
const after=await db.query("select (select row_to_json(x) from episodes x) episode,(select row_to_json(x) from lesson_responses x) response,(select row_to_json(x) from lesson_assignments x) assignment,(select row_to_json(x) from lesson_completion_credits x) credit,(select row_to_json(x) from enrollments x) enrollment");
eq(after.rows,before.rows,'Existing lessons, assignments, responses, credits and enrollments are unchanged');
eq((await db.query("select count(*)::int n from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'authoring_%' and c.relkind='r' and not c.relrowsecurity")).rows[0].n,0,'All authoring tables have RLS');
eq((await db.query("select count(*)::int n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'authoring_%' and p.prosecdef")).rows[0].n,0,'Exposed RPCs use SECURITY INVOKER');
await db.close();console.log(`Authoring security: ${checks} draft, identity, ownership, immutability, version conflict, revocation and legacy-preservation checks passed (isolated PostgreSQL).`);
