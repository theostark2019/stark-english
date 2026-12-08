import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadProjectModule} from './load-project-module.mjs';

const db=await PGlite.create();
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const [noCourse,pending,medStudent,agroStudent,inactive,legacy,adminOnly]=[1,2,3,4,5,6,7].map(uuid);
const [agro,med,stark]=[100,101,102].map(uuid);
const [agroSeries,medSeries,starkSeries]=[200,201,202].map(uuid);
const [agroEpisode,medEpisode,starkEpisode,draftEpisode]=[300,301,302,303].map(uuid);
const collection=uuid(400);
const levels=['Principal','Coordinator','Leader','Teacher','Instructor','Monitor'];
const staff=levels.map((level,i)=>({level,id:uuid(20+i)}));
await db.exec(`
 create role authenticated;create role anon;create schema auth;create schema app_private;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;
 create table profiles(id uuid primary key,role text);
 create table staff_profiles(user_id uuid primary key,hierarchy text,active boolean);
 create table courses(id uuid primary key,slug text,title text,description text);
 create table series(id uuid primary key,course_id uuid,name text);
 create table episodes(id uuid primary key,series_id uuid,code text,title text,level text,status text,minutes integer,lesson_body text);
 create table enrollments(student_id uuid,course_id uuid);
 create table lesson_assignments(id uuid,episode_id uuid,student_id uuid);
 create table lesson_activity_definitions(episode_id uuid,config jsonb);
 create table student_course_requests(student_id uuid,course_id uuid,status text);
 create table agro_course_media(episode_code text,slot text,storage_path text);
 create table stark_catalog_collections(id uuid,course_id uuid,slug text,title text,kind text,cefr text,description text,expected_lessons integer,expected_reviews integer,source_record_count integer,status text,series_id uuid,sort_order integer);
 create table stark_catalog_units(collection_id uuid,code text,sequence_no integer,block_number integer,kind text,cefr text,stage text,working_title text,title_verified boolean,proposed_outcome text,status text,source_url text,source_instructions text,source_deliverable text,source_completion text);
 -- Private records intentionally stay outside content permissions.
 create table lesson_responses(student_id uuid,response text);
 create table private_finance(owner_id uuid,amount integer);
 create function public.is_staff() returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.profiles where id=auth.uid() and role in ('teacher','admin'))$$;
 alter table courses enable row level security;alter table series enable row level security;
 alter table episodes enable row level security;alter table enrollments enable row level security;
 alter table lesson_assignments enable row level security;alter table lesson_activity_definitions enable row level security;
 alter table agro_course_media enable row level security;alter table lesson_responses enable row level security;alter table private_finance enable row level security;
 grant select on all tables in schema public to authenticated;
 grant select on agro_course_media to anon;
 grant update on episodes to authenticated;
 create policy enrollments_self on enrollments for select to authenticated using(student_id=auth.uid());
 create policy assignments_self on lesson_assignments for select to authenticated using(student_id=auth.uid());
 create policy courses_read on courses for select to authenticated using(is_staff() or exists(select 1 from enrollments e where e.course_id=courses.id and e.student_id=auth.uid()));
 create policy series_read on series for select to authenticated using(is_staff() or exists(select 1 from enrollments e where e.course_id=series.course_id and e.student_id=auth.uid()));
 create policy episodes_read on episodes for select to authenticated using(is_staff() or (status='published' and exists(select 1 from series s join enrollments e on e.course_id=s.course_id where s.id=episodes.series_id and e.student_id=auth.uid())));
 create policy episodes_assignment_preview on episodes for select to authenticated using(exists(select 1 from lesson_assignments a where a.episode_id=episodes.id and a.student_id=auth.uid()));
 create policy activity_student_read on lesson_activity_definitions for select to authenticated using(exists(select 1 from lesson_assignments a where a.episode_id=lesson_activity_definitions.episode_id and a.student_id=auth.uid()));
 create policy agro_media_public_read on agro_course_media for select using(true);
 create policy response_self on lesson_responses for select to authenticated using(student_id=auth.uid());
 create policy finance_self on private_finance for select to authenticated using(owner_id=auth.uid());
 insert into courses values('${agro}','agroenglish','AgroEnglish','Course'),('${med}','med-english','Med-English','Course'),('${stark}','stark-english','Stark English','Course');
 insert into series values('${agroSeries}','${agro}','Agro A1'),('${medSeries}','${med}','Medicine'),('${starkSeries}','${stark}','SVO');
 insert into episodes values('${agroEpisode}','${agroSeries}','AGRO-A1-01','Agriculture 101','A1','published',60,'PROTECTED_AGRO_BODY'),('${medEpisode}','${medSeries}','MED-01','Anatomy','A1','published',60,'PROTECTED_MED_BODY'),('${starkEpisode}','${starkSeries}','SVO-L01','To Drink / To Study','A1','published',60,'PROTECTED_STARK_BODY'),('${draftEpisode}','${agroSeries}','AGRO-DRAFT','Draft','A1','draft',30,'PROTECTED_DRAFT_BODY');
 insert into profiles values('${noCourse}','student'),('${pending}','student'),('${medStudent}','student'),('${agroStudent}','student'),('${inactive}','teacher'),('${legacy}','teacher'),('${adminOnly}','admin');
 insert into staff_profiles values('${inactive}','Teacher',false);
 insert into enrollments values('${medStudent}','${med}'),('${agroStudent}','${agro}');
 insert into student_course_requests values('${pending}','${agro}','pending');
 -- A stray assignment must not substitute for a released enrollment.
 insert into lesson_assignments values('${uuid(600)}','${agroEpisode}','${noCourse}');
 insert into lesson_activity_definitions values('${agroEpisode}','{"instruction":"PROTECTED_ACTIVITY"}'),('${medEpisode}','{}');
 insert into agro_course_media values('AGRO-A1-01','a1-audio','private-audio.mp3');
 insert into stark_catalog_collections values('${collection}','${stark}','svo','SVO','series','A1','Course',15,5,20,'published','${starkSeries}',1);
 insert into stark_catalog_units values('${collection}','SVO-L01',1,1,'lesson','A1','start','To Drink / To Study',true,'Communication','published','https://example.com/source','PROTECTED_INSTRUCTIONS','Text','Done');
 insert into lesson_responses values('${medStudent}','PRIVATE_STUDENT_RESPONSE');
 insert into private_finance values('${medStudent}',50000);
 ${staff.map(x=>`insert into profiles values('${x.id}','student');insert into staff_profiles values('${x.id}','${x.level}',true);`).join('\n')}
`);
const migration=fs.readdirSync('supabase/migrations').find(n=>n.endsWith('_course_content_access.sql'));
assert.ok(migration,'Access migration must exist');
await db.exec(fs.readFileSync('supabase/migrations/'+migration,'utf8'));
let checks=0;
async function as(user,sql,params=[]){
 await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);
 await db.exec('set role '+(user?'authenticated':'anon'));return (await db.query(sql,params)).rows;
}
const value=async(user,sql,params=[])=>Object.values((await as(user,sql,params))[0])[0];
const eq=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;};
async function denied(fn){await assert.rejects(fn);checks++;}
for(const user of [null,noCourse,pending,inactive,legacy,adminOnly]){
 const preview=await value(user,'select course_preview_catalog()');
 eq(preview.length,3,'The public storefront stays available');
 eq(preview.every(c=>c.series.length===0&&c.publishedEpisodes.length===0),true,'No internal curriculum in public preview');
 eq(await value(user,'select stark_english_catalog()'),[],'No detailed catalog without released enrollment');
 eq(await value(user,"select stark_english_collection('svo')"),null,'No direct collection bypass');
 if(user){
  const access=await value(user,'select learning_access_context()');
  eq(access,{signedIn:true,staff:false,enrolled:[]},'Pending, inactive and legacy role-only accounts have no content access');
  eq(await value(user,"select count(*)::int from episodes"),0,'RLS rejects direct lesson SELECT');
  eq(await value(user,"select count(*)::int from lesson_activity_definitions"),0,'No direct exercise bypass');
  eq(await as(user,"select * from course_catalog('agroenglish')"),[],'No curriculum RPC bypass');
  eq(await value(user,'select internal_series_catalog($1)',[agroSeries]),null,'No series metadata bypass');
  eq(await value(user,'select count(*)::int from agro_course_media'),0,'No protected media manifest');
  await denied(()=>as(user,"select * from stark_english_collection_sources('svo')"));
 }
}
await denied(()=>as(null,'select learning_access_context()'));
await denied(()=>as(null,'select * from episodes'));
await denied(()=>as(null,'select * from agro_course_media'));
// Any released course unlocks internal discovery, but never foreign lesson bodies.
const medAccess=await value(medStudent,'select learning_access_context()');
eq(medAccess,{signedIn:true,staff:false,enrolled:['med-english']},'Only own released enrollments are returned');
const metadata=await value(medStudent,'select internal_series_catalog($1)',[agroSeries]);
eq(metadata.courseSlug,'agroenglish','Med student may browse AgroEnglish');
eq(metadata.episodes.length,2,'Catalog shows planned and published episode metadata');
eq(JSON.stringify(metadata).includes('PROTECTED_'),false,'No body or exercises in metadata');
eq((await as(medStudent,"select * from course_catalog('agroenglish')")).length,2,'Course metadata supports cross-program discovery');
eq((await value(medStudent,'select course_preview_catalog()')).every(c=>c.series.length>0),true,'Internal preview includes course structure');
eq(await value(medStudent,"select count(*)::int from episodes where lesson_body like 'PROTECTED_AGRO%'"),0,'Med enrollment does not release Agro lessons');
eq(await value(medStudent,'select lesson_body from episodes'),'PROTECTED_MED_BODY','Own published content is readable');
eq(await value(medStudent,'select count(*)::int from lesson_activity_definitions'),1,'Only own course activities');
eq(await value(medStudent,'select count(*)::int from agro_course_media'),0,'Foreign media remains restricted');
eq((await value(medStudent,"select stark_english_collection('svo')")).slug,'svo','Cross-program collection metadata is readable');
await denied(()=>as(medStudent,"select * from stark_english_collection_sources('svo')"));
eq(await value(agroStudent,'select lesson_body from episodes'),'PROTECTED_AGRO_BODY','Own published Agro lesson');
eq(await value(agroStudent,"select count(*)::int from episodes where status='draft'"),0,'Students cannot read draft bodies');
eq(await value(agroStudent,'select count(*)::int from agro_course_media'),1,'Own course media is available');
for(const member of staff){
 const access=await value(member.id,'select learning_access_context()');
 eq(access,{signedIn:true,staff:true,enrolled:[]},member.level+' is staff without a student enrollment');
 eq(await value(member.id,'select count(*)::int from episodes'),4,member.level+' reads all lesson bodies, including drafts');
 eq(await value(member.id,'select count(*)::int from lesson_activity_definitions'),2,member.level+' reads all exercises');
 eq(await value(member.id,'select count(*)::int from courses'),3,member.level+' reads all programs');
 eq(await value(member.id,'select count(*)::int from series'),3,member.level+' reads all series');
 eq(await value(member.id,'select count(*)::int from agro_course_media'),1,member.level+' reads media');
 eq((await as(member.id,"select * from stark_english_collection_sources('svo')"))[0].source_instructions,'PROTECTED_INSTRUCTIONS','Staff reads complete original sources');
 eq(await value(member.id,'select count(*)::int from lesson_responses'),0,'Content access does not release another student response');
 eq(await value(member.id,'select count(*)::int from private_finance'),0,'Content access does not release school finances');
 eq((await as(member.id,"update episodes set lesson_body='forbidden' returning id")).length,0,'Content staff grant is read-only');
}
// Revocations take effect on the next database request, without stale JWT role claims.
await db.exec('reset role');await db.query('update staff_profiles set active=false where user_id=$1',[staff[5].id]);
eq(await value(staff[5].id,'select count(*)::int from episodes'),0,'Inactive Monitor loses full content access');
eq((await value(staff[5].id,'select learning_access_context()')).staff,false,'Active staff is checked in the database');
await db.exec('reset role');await db.query('delete from enrollments where student_id=$1',[medStudent]);
eq(await value(medStudent,'select count(*)::int from episodes'),0,'Revoked enrollment loses lesson content');
eq(await value(medStudent,'select internal_series_catalog($1)',[agroSeries]),null,'Last revoked enrollment also closes internal browsing');
// The UI uses the same access matrix; URL params and demo state are not inputs.
const {canBrowseCourses,canReadCourse}=loadProjectModule('src/lib/learning-access-policy.ts');
for(const access of [
 {signedIn:false,staff:false,enrolled:[]},
 {signedIn:true,staff:false,enrolled:[]},
 {signedIn:true,staff:false,enrolled:['med-english']},
 {signedIn:true,staff:false,enrolled:['agroenglish']},
 {signedIn:true,staff:true,enrolled:[]}
]){
 eq(canBrowseCourses(access),access.signedIn&&(access.staff||access.enrolled.length>0),'UI browsing matrix');
 for(const slug of ['agroenglish','med-english','stark-english'])
  eq(canReadCourse(access,slug),access.signedIn&&(access.staff||access.enrolled.includes(slug)),'UI content matrix');
}
await db.close();
console.log(`Course access security: ${checks} storefront, enrollment, cross-program discovery, six staff levels, revocation and privacy checks passed (isolated PostgreSQL).`);
