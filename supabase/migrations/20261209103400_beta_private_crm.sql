-- Authenticated beta. Notion rows are imported privately, never bundled with the site.
create schema if not exists beta_private;
revoke all on schema beta_private from public,anon,authenticated;
grant usage on schema beta_private to authenticated;
create function beta_private.principal() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.staff_profiles where user_id=auth.uid() and active and hierarchy='Principal')
$$;
revoke all on function beta_private.principal() from public,anon,authenticated;
grant execute on function beta_private.principal() to authenticated;

create table public.beta_people(
 id uuid primary key default gen_random_uuid(),source_page_id uuid unique,source_url text,
 full_name text not null check(length(btrim(full_name)) between 2 and 300),
 email text not null default '' check(length(email)<=254),phone text not null default '' check(length(phone)<=100),
 source_status text not null default '',category text not null check(category in ('student','lead','guardian','partner','network','archived','review')),
 fields jsonb not null default '{}' check(jsonb_typeof(fields)='object' and octet_length(fields::text)<=50000),
 registry_id uuid unique references public.notion_student_registry(id),
 revision integer not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.beta_opportunities(
 id uuid primary key default gen_random_uuid(),person_id uuid not null unique references public.beta_people(id),
 stage text not null check(stage in ('new','contacted','qualified','diagnosis','proposal','negotiation','pending','won','lost','nurture')),
 waiting_for_group boolean not null default false,program_id uuid references public.courses(id),
 offer_id uuid references public.authoring_offers(id),enrollment_id uuid references public.authoring_enrollments(id),
 owner_id uuid references public.profiles(id),next_action text not null default '' check(length(next_action)<=1000),
 next_action_at timestamptz,lost_reason text not null default '' check(length(lost_reason)<=1200),
 note text not null default '' check(length(note)<=5000),revision integer not null default 1,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(stage<>'lost' or length(btrim(lost_reason))>0),check(stage<>'won' or offer_id is not null)
);
create table public.beta_events(
 id uuid primary key default gen_random_uuid(),person_id uuid references public.beta_people(id),
 actor_id uuid not null references public.profiles(id),action text not null,details jsonb not null default '{}',created_at timestamptz not null default now()
);
create table public.beta_identity_reviews(
 person_a uuid not null references public.beta_people(id),person_b uuid not null references public.beta_people(id),
 reviewed_by uuid not null references public.profiles(id),reason text not null check(length(btrim(reason)) between 2 and 1200),
 created_at timestamptz not null default now(),primary key(person_a,person_b),check(person_a<person_b)
);
create table public.beta_import_batches(
 id uuid primary key default gen_random_uuid(),source text not null,source_hash text not null unique,
 actor_id uuid not null references public.profiles(id),source_count integer not null,inserted_count integer not null,created_at timestamptz not null default now()
);
create index beta_people_category_idx on public.beta_people(category);
create index beta_opportunity_due_idx on public.beta_opportunities(next_action_at) where stage not in ('won','lost');
create index beta_events_person_idx on public.beta_events(person_id,created_at desc);
alter table public.beta_people enable row level security;
alter table public.beta_opportunities enable row level security;
alter table public.beta_events enable row level security;
alter table public.beta_identity_reviews enable row level security;
alter table public.beta_import_batches enable row level security;
revoke all on public.beta_people,public.beta_opportunities,public.beta_events,public.beta_identity_reviews,public.beta_import_batches from public,anon,authenticated;
grant select on public.beta_people,public.beta_opportunities,public.beta_events,public.beta_identity_reviews,public.beta_import_batches to authenticated;
create policy beta_people_read on public.beta_people for select to authenticated using((select beta_private.principal()));
create policy beta_leads_read on public.beta_opportunities for select to authenticated using((select beta_private.principal()));
create policy beta_events_read on public.beta_events for select to authenticated using((select beta_private.principal()));
create policy beta_reviews_read on public.beta_identity_reviews for select to authenticated using((select beta_private.principal()));
create policy beta_batches_read on public.beta_import_batches for select to authenticated using((select beta_private.principal()));

create function beta_private.source_id(p_url text) returns uuid language sql immutable set search_path='' as $$
 select nullif(substring(replace(lower(split_part(split_part(coalesce(p_url,''),'?',1),'#',1)),'-','') from '([a-f0-9]{32})$'),'')::uuid
$$;
create function beta_private.category(p_status text) returns text language sql immutable set search_path='' as $$
 select case when p_status='Student' then 'student' when p_status in ('Lead','Contact','Interview','Onboarding','Aguardando Turma','Paliativo') then 'lead'
 when p_status='Guardian' then 'guardian' when p_status='Partner' then 'partner' when p_status='Network' then 'network' when p_status='GRAVEYARD' then 'archived' else 'review' end
$$;
-- Only the administrative import connection may execute this function. It is not a Data API RPC.
create function beta_private.import_people(p_rows jsonb,p_actor uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb;source uuid;reg uuid;target uuid;count_new integer:=0;rows_total integer;fingerprint text;cat text;
begin
 if not exists(select 1 from public.staff_profiles s join auth.users u on u.id=s.user_id where s.user_id=p_actor and s.active and s.hierarchy='Principal' and u.email_confirmed_at is not null) then raise exception 'Verified Principal required' using errcode='42501';end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000 then raise exception 'Invalid import' using errcode='22023';end if;
 fingerprint:=md5(p_rows::text);rows_total:=jsonb_array_length(p_rows);
 if exists(select 1 from public.beta_import_batches where source_hash=fingerprint) then return jsonb_build_object('inserted',0,'alreadyImported',true);end if;
 for r in select value from jsonb_array_elements(p_rows) loop
  if jsonb_typeof(r) is distinct from 'object' or exists(select 1 from jsonb_object_keys(r) k where k<>all(array['url','name','status','email','phone','fields'])) or length(btrim(coalesce(r->>'name',''))) not between 2 and 300 then raise exception 'Invalid source record' using errcode='22023';end if;
  source:=beta_private.source_id(r->>'url');if source is null or (r->>'url')!~'^https://(app\.)?notion\.(com|so)/' then raise exception 'Invalid source identity' using errcode='22023';end if;
  reg:=null;select id into reg from public.notion_student_registry where beta_private.source_id(source_page_url)=source;
  cat:=beta_private.category(coalesce(r->>'status',''));target:=null;
  insert into public.beta_people(source_page_id,source_url,full_name,email,phone,source_status,category,fields,registry_id)
  values(source,r->>'url',btrim(r->>'name'),lower(btrim(coalesce(r->>'email',''))),btrim(coalesce(r->>'phone','')),coalesce(r->>'status',''),cat,coalesce(r->'fields','{}'),reg)
  on conflict(source_page_id) do nothing returning id into target;
  if target is not null then
   count_new:=count_new+1;
   if cat='lead' then insert into public.beta_opportunities(person_id,stage,waiting_for_group,owner_id,next_action,program_id)
    values(target,case r->>'status' when 'Contact' then 'contacted' when 'Interview' then 'diagnosis' when 'Onboarding' then 'pending' when 'Aguardando Turma' then 'qualified' when 'Paliativo' then 'nurture' else 'new' end,
     r->>'status'='Aguardando Turma',p_actor,left(coalesce(r->'fields'->>'Action',''),1000),(select id from public.courses where slug=case r->'fields'->>'Curso solicitado' when 'AgroEnglish' then 'agroenglish' when 'Stark English' then 'stark-english' when 'Stark English para Empresas' then 'business-english' else '' end));end if;
  end if;
 end loop;
 insert into public.beta_import_batches(source,source_hash,actor_id,source_count,inserted_count) values('Notion People',fingerprint,p_actor,rows_total,count_new);
 insert into public.beta_events(actor_id,action,details) values(p_actor,'import',jsonb_build_object('source','Notion People','rows',rows_total,'inserted',count_new));
 return jsonb_build_object('inserted',count_new,'sourceRows',rows_total);
end $$;
revoke all on function beta_private.import_people(jsonb,uuid),beta_private.source_id(text),beta_private.category(text) from public,anon,authenticated;

create function beta_private.duplicate_pairs() returns table(a uuid,b uuid,reason text) language sql stable security definer set search_path='' as $$
 select a.id,b.id,case when a.email<>'' and lower(a.email)=lower(b.email) then 'E-mail em comum' when length(regexp_replace(a.phone,'\D','','g'))>=10 and regexp_replace(a.phone,'\D','','g')=regexp_replace(b.phone,'\D','','g') then 'Telefone em comum' else 'Nome em comum' end
 from public.beta_people a join public.beta_people b on a.id<b.id and (
  a.email<>'' and lower(a.email)=lower(b.email) or length(regexp_replace(a.phone,'\D','','g'))>=10 and regexp_replace(a.phone,'\D','','g')=regexp_replace(b.phone,'\D','','g') or lower(btrim(a.full_name))=lower(btrim(b.full_name)))
 where not exists(select 1 from public.beta_identity_reviews x where x.person_a=a.id and x.person_b=b.id)
$$;
revoke all on function beta_private.duplicate_pairs() from public,anon,authenticated;

create function beta_private.workspace(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare target uuid;person public.beta_people;lead public.beta_opportunities;reg public.notion_student_registry;expected integer;section text;q text;page_offset integer;category_filter text;result jsonb;v_stage text;v_note text;v_offer uuid;v_program uuid;account uuid;enrollment jsonb;other uuid;
begin
 if not beta_private.principal() then raise exception 'Principal required' using errcode='42501';end if;
 if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>20000 or exists(select 1 from jsonb_object_keys(p_data) k where k<>all(array['id','expectedRevision','name','email','phone','category','stage','waitingForGroup','programId','offerId','nextAction','nextActionAt','lostReason','note','section','search','offset','personId','otherId','teacherId','due','waiting'])) then raise exception 'Invalid data' using errcode='22023';end if;
 if p_action='read' then
  section:=coalesce(p_data->>'section','home');q:=lower(left(btrim(coalesce(p_data->>'search','')),100));page_offset:=greatest(0,least(coalesce((p_data->>'offset')::integer,0),100000));category_filter:=nullif(p_data->>'category','');
  if section='alunos' then category_filter:='student';end if;
  if section='crm' then category_filter:='opportunity';end if;
  select jsonb_build_object(
   'stats',jsonb_build_object('people',(select count(*) from public.beta_people),'students',(select count(*) from public.beta_people where category='student'),'leads',(select count(*) from public.beta_opportunities where stage not in ('won','lost')),'linked',(select count(*) from public.beta_people p join public.notion_student_registry r on r.id=p.registry_id where r.linked_student_id is not null),'overdue',(select count(*) from public.beta_opportunities where next_action_at<now() and stage not in ('won','lost')),'duplicates',(select count(*) from beta_private.duplicate_pairs()),'programs',(select count(*) from public.courses),'lessons',(select count(*) from public.episodes),'offers',(select count(*) from public.authoring_offers where active)),
   'stages',(select jsonb_object_agg(stage,n) from (select stage,count(*) n from public.beta_opportunities group by stage) t),
   'people',coalesce((select jsonb_agg(to_jsonb(x)) from (select p.*,r.linked_student_id,r.assigned_teacher_id,c.title course_title,o.id opportunity_id,o.stage,o.waiting_for_group,o.next_action,o.next_action_at,o.revision lead_revision,o.program_id,o.offer_id,o.lost_reason,o.note,o.enrollment_id
     from public.beta_people p left join public.notion_student_registry r on r.id=p.registry_id left join public.courses c on c.id=r.assigned_course_id left join public.beta_opportunities o on o.person_id=p.id
     where (category_filter is null or p.category=category_filter or category_filter='opportunity' and o.id is not null) and (q='' or position(q in lower(p.full_name||' '||p.email||' '||p.phone||' '||p.source_status))>0) and (nullif(p_data->>'stage','') is null or o.stage=p_data->>'stage') and (coalesce((p_data->>'due')::boolean,false)=false or o.next_action_at<now() and o.stage not in ('won','lost')) and (coalesce((p_data->>'waiting')::boolean,false)=false or o.waiting_for_group)
     order by lower(p.full_name),p.id limit 30 offset page_offset)x),'[]'),
   'total',(select count(*) from public.beta_people p left join public.beta_opportunities o on o.person_id=p.id where (category_filter is null or p.category=category_filter or category_filter='opportunity' and o.id is not null) and (q='' or position(q in lower(p.full_name||' '||p.email||' '||p.phone||' '||p.source_status))>0) and (nullif(p_data->>'stage','') is null or o.stage=p_data->>'stage') and (coalesce((p_data->>'due')::boolean,false)=false or o.next_action_at<now() and o.stage not in ('won','lost')) and (coalesce((p_data->>'waiting')::boolean,false)=false or o.waiting_for_group)),
   'offset',page_offset,'limit',30,'programs',(select jsonb_agg(jsonb_build_object('id',id,'title',title,'slug',slug)) from public.courses),
   'offers',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title)) from public.authoring_offers where active),'[]'),
   'teachers',coalesce((select jsonb_agg(jsonb_build_object('id',s.user_id,'title',coalesce(nullif(p.full_name,''),'Professor'))) from public.staff_profiles s join public.teacher_profiles t on t.user_id=s.user_id join public.profiles p on p.id=s.user_id where s.active and t.active),'[]'),
   'recent',coalesce((select jsonb_agg(to_jsonb(x)) from (select e.action,e.created_at,e.person_id,p.full_name from public.beta_events e left join public.beta_people p on p.id=e.person_id order by e.created_at desc,e.id limit 8)x),'[]'),
   'due',coalesce((select jsonb_agg(to_jsonb(x)) from (select o.person_id,p.full_name,o.next_action,o.next_action_at from public.beta_opportunities o join public.beta_people p on p.id=o.person_id where o.next_action_at is not null and o.stage not in ('won','lost') order by o.next_action_at,o.id limit 8)x),'[]'),
   'duplicates',case when section='revisao' then coalesce((select jsonb_agg(to_jsonb(x)) from (select d.*,a.full_name name_a,b.full_name name_b from beta_private.duplicate_pairs() d join public.beta_people a on a.id=d.a join public.beta_people b on b.id=d.b order by d.a,d.b limit 100)x),'[]') else '[]'::jsonb end,
   'batch',(select to_jsonb(x) from (select source,source_count,inserted_count,created_at from public.beta_import_batches order by created_at desc limit 1)x)) into result;
  if nullif(p_data->>'personId','') is not null then
   select result||jsonb_build_object('person',to_jsonb(x)) into result from (select p.*,r.linked_student_id,r.assigned_teacher_id,c.title course_title,o.id opportunity_id,o.stage,o.waiting_for_group,o.next_action,o.next_action_at,o.revision lead_revision,o.program_id,o.offer_id,o.lost_reason,o.note,o.enrollment_id from public.beta_people p left join public.notion_student_registry r on r.id=p.registry_id left join public.courses c on c.id=r.assigned_course_id left join public.beta_opportunities o on o.person_id=p.id where p.id=(p_data->>'personId')::uuid)x;
   if not found then raise exception 'Person not found' using errcode='P0002';end if;
  end if;
  return result;
 end if;
 target:=(p_data->>'id')::uuid;expected:=coalesce((p_data->>'expectedRevision')::integer,0);
 if p_action='save_person' then
  if length(btrim(coalesce(p_data->>'name',''))) not between 2 and 300 or length(coalesce(p_data->>'email',''))>254 or length(coalesce(p_data->>'phone',''))>100 or coalesce(p_data->>'category','') not in ('student','lead','guardian','partner','network','archived','review') then raise exception 'Complete the person' using errcode='22023';end if;
  if coalesce(p_data->>'email','')<>'' and (p_data->>'email')!~'^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'Invalid email' using errcode='22023';end if;
  select * into person from public.beta_people where id=target for update;
  if found then
   if expected=0 and person.revision=1 and person.source_page_id is null and person.full_name=btrim(p_data->>'name') and person.email=lower(btrim(coalesce(p_data->>'email',''))) and person.phone=btrim(coalesce(p_data->>'phone','')) and person.category=p_data->>'category' then return jsonb_build_object('id',target,'saved',true,'alreadyCreated',true);end if;
   if person.revision<>expected then raise exception 'Conflict' using errcode='40001';end if;
   update public.beta_people set full_name=btrim(p_data->>'name'),email=lower(btrim(coalesce(p_data->>'email',''))),phone=btrim(coalesce(p_data->>'phone','')),category=p_data->>'category',revision=revision+1,updated_at=now() where id=target;
  else
   if expected<>0 or target is null then raise exception 'Conflict' using errcode='40001';end if;
   insert into public.beta_people(id,full_name,email,phone,category) values(target,btrim(p_data->>'name'),lower(btrim(coalesce(p_data->>'email',''))),btrim(coalesce(p_data->>'phone','')),p_data->>'category');
  end if;
  if p_data->>'category'='lead' then insert into public.beta_opportunities(person_id,stage,owner_id) values(target,'new',auth.uid()) on conflict(person_id) do nothing;end if;
  update public.notion_student_registry r set full_name=btrim(p_data->>'name'),contact_fields=r.contact_fields||jsonb_build_object('Email',lower(btrim(coalesce(p_data->>'email',''))),'Contact',btrim(coalesce(p_data->>'phone',''))),updated_at=now() from public.beta_people p where p.id=target and r.id=p.registry_id;
 elsif p_action='prepare_registration' then
  select * into person from public.beta_people where id=target for update;if not found then raise exception 'Person not found' using errcode='22023';end if;
  if person.registry_id is not null then return jsonb_build_object('id',target,'saved',true);end if;
  v_program:=(p_data->>'programId')::uuid;account:=(p_data->>'teacherId')::uuid;
  if v_program is null or not exists(select 1 from public.courses where id=v_program) or not exists(select 1 from public.staff_profiles s join public.teacher_profiles t on t.user_id=s.user_id where s.user_id=account and s.active and t.active) then raise exception 'Select a program and an active teacher' using errcode='22023';end if;
  insert into public.notion_student_registry(source_page_url,full_name,source_status,academic_fields,contact_fields,assigned_course_id,assigned_teacher_id,course_assignment_basis)
  values(coalesce(person.source_url,'stark-beta://'||person.id),person.full_name,'Student',person.fields,jsonb_build_object('Email',person.email,'Contact',person.phone),v_program,account,'manual_override') returning * into reg;
  update public.beta_people set registry_id=reg.id,revision=revision+1,updated_at=now() where id=target;
 elsif p_action='request_program' then
  select * into person from public.beta_people where id=target for update;
  select r.linked_student_id into account from public.notion_student_registry r join auth.users u on u.id=r.linked_student_id where r.id=person.registry_id and u.email_confirmed_at is not null;
  v_program:=(p_data->>'programId')::uuid;
  if account is null or v_program is null or not exists(select 1 from public.courses where id=v_program) then raise exception 'Link the verified account and select a program' using errcode='22023';end if;
  if exists(select 1 from public.enrollments where student_id=account and course_id=v_program) then raise exception 'This program is already released' using errcode='22023';end if;
  if exists(select 1 from public.student_course_requests where student_id=account and course_id<>v_program and status='pending') then raise exception 'Avalie a solicitação de programa já pendente antes de criar outra.' using errcode='22023';end if;
  if not exists(select 1 from public.student_course_requests where student_id=account and course_id=v_program and status='pending') then insert into public.student_course_requests(student_id,course_id,status) values(account,v_program,'pending');end if;
 elsif p_action='save_lead' then
  select * into person from public.beta_people where id=target for update;if not found then raise exception 'Person not found' using errcode='22023';end if;
  select * into lead from public.beta_opportunities where person_id=target for update;
  if coalesce(lead.revision,0)<>expected then raise exception 'Conflict' using errcode='40001';end if;
  v_stage:=p_data->>'stage';v_note:=coalesce(p_data->>'note','');v_offer:=nullif(p_data->>'offerId','')::uuid;v_program:=nullif(p_data->>'programId','')::uuid;
  if v_stage is null or v_stage not in ('new','contacted','qualified','diagnosis','proposal','negotiation','pending','won','lost','nurture') or length(v_note)>5000 or length(coalesce(p_data->>'nextAction',''))>1000 or length(coalesce(p_data->>'lostReason',''))>1200 or v_stage='lost' and length(btrim(coalesce(p_data->>'lostReason','')))=0 then raise exception 'Complete sales information' using errcode='22023';end if;
  if nullif(p_data->>'nextActionAt','') is not null and length(btrim(coalesce(p_data->>'nextAction','')))=0 then raise exception 'Describe the next action' using errcode='22023';end if;
  if v_stage='won' then
   if v_offer is null then raise exception 'Choose an offer before winning' using errcode='22023';end if;
   select r.linked_student_id into account from public.notion_student_registry r join auth.users u on u.id=r.linked_student_id where r.id=person.registry_id and u.email_confirmed_at is not null;
   if account is null then raise exception 'Vincule a conta confirmada do aluno antes de concluir a matrícula. Use Matrícula pendente enquanto isso.' using errcode='22023';end if;
   enrollment:=authoring_private.operations('request',jsonb_build_object('id',v_offer,'studentId',account));
   update public.beta_people set category='student',revision=revision+1,updated_at=now() where id=target;
  end if;
  insert into public.beta_opportunities(person_id,stage,waiting_for_group,program_id,offer_id,enrollment_id,owner_id,next_action,next_action_at,lost_reason,note)
   values(target,v_stage,coalesce((p_data->>'waitingForGroup')::boolean,false),v_program,v_offer,(enrollment->>'id')::uuid,auth.uid(),coalesce(p_data->>'nextAction',''),nullif(p_data->>'nextActionAt','')::timestamptz,coalesce(p_data->>'lostReason',''),v_note)
   on conflict(person_id) do update set stage=excluded.stage,waiting_for_group=excluded.waiting_for_group,program_id=excluded.program_id,offer_id=excluded.offer_id,enrollment_id=coalesce(excluded.enrollment_id,public.beta_opportunities.enrollment_id),next_action=excluded.next_action,next_action_at=excluded.next_action_at,lost_reason=excluded.lost_reason,note=excluded.note,revision=public.beta_opportunities.revision+1,updated_at=now();
 elsif p_action='different_people' then
  other:=(p_data->>'otherId')::uuid;v_note:=coalesce(p_data->>'note','');
  if length(btrim(v_note)) not between 2 and 1200 or target=other or not exists(select 1 from beta_private.duplicate_pairs() d where d.a=least(target,other) and d.b=greatest(target,other)) then raise exception 'Invalid identity review' using errcode='22023';end if;
  insert into public.beta_identity_reviews(person_a,person_b,reviewed_by,reason) values(least(target,other),greatest(target,other),auth.uid(),v_note);
 else raise exception 'Unknown action' using errcode='22023';end if;
 insert into public.beta_events(person_id,actor_id,action,details) values(target,auth.uid(),p_action,case when p_action='save_lead' then jsonb_build_object('fromStage',lead.stage,'toStage',v_stage,'offerId',v_offer,'enrollmentId',enrollment->>'id') when p_action='different_people' then jsonb_build_object('otherId',other,'reason',v_note) else jsonb_build_object('previousRevision',expected) end);
 return jsonb_build_object('id',target,'saved',true);
end $$;
revoke all on function beta_private.workspace(text,jsonb) from public,anon,authenticated;
grant execute on function beta_private.workspace(text,jsonb) to authenticated;
create function public.beta_workspace(p_action text,p_data jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$ select beta_private.workspace(p_action,p_data) $$;
revoke all on function public.beta_workspace(text,jsonb) from public,anon,authenticated;
grant execute on function public.beta_workspace(text,jsonb) to authenticated;

-- Identity onboarding must not grant paid access. Existing enrollments remain untouched.
create or replace function app_private.complete_student_invite_link(p_registry uuid,p_user uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.notion_student_registry;
begin
 select * into r from public.notion_student_registry where id=p_registry for update;
 if not found or (r.linked_student_id is not null and r.linked_student_id<>p_user) then raise exception 'Record already claimed';end if;
 if exists(select 1 from public.notion_student_registry where linked_student_id=p_user and id<>p_registry) then raise exception 'Account already linked';end if;
 if not exists(select 1 from public.staff_profiles s join public.teacher_profiles t on t.user_id=s.user_id where s.user_id=r.assigned_teacher_id and s.active and t.active) then raise exception 'Active teacher required';end if;
 update public.notion_student_registry set linked_student_id=p_user,updated_at=now() where id=p_registry;
 update public.profiles set full_name=r.full_name where id=p_user and role='student';
 insert into public.staff_student_assignments(staff_id,student_id,active) values(r.assigned_teacher_id,p_user,true) on conflict(staff_id,student_id) do update set active=true;
 insert into public.student_portfolios(student_id,fields,notion_page_url) values(p_user,r.academic_fields,r.source_page_url) on conflict(student_id) do update set fields=excluded.fields||public.student_portfolios.fields,notion_page_url=excluded.notion_page_url,updated_at=now();
 insert into public.student_contact_profiles(student_id,fields) values(p_user,r.contact_fields) on conflict(student_id) do update set fields=excluded.fields||public.student_contact_profiles.fields,updated_at=now();
end $$;
revoke all on function app_private.complete_student_invite_link(uuid,uuid) from public,anon,authenticated;
alter function public.student_claim_registration_invite(text) set schema beta_private;
revoke all on function beta_private.student_claim_registration_invite(text) from public,anon,authenticated;
grant execute on function beta_private.student_claim_registration_invite(text) to authenticated;
create function public.student_claim_registration_invite(p_token text) returns jsonb language sql security invoker set search_path='' as $$
 select case when result->>'status'='enrolled' then result||jsonb_build_object('status','linked') else result end from (select beta_private.student_claim_registration_invite(p_token) result) x
$$;
revoke all on function public.student_claim_registration_invite(text) from public,anon,authenticated;
grant execute on function public.student_claim_registration_invite(text) to authenticated;
-- Obsolete invitation RPCs have no callers in the current application.
revoke execute on function public.redeem_student_invite(uuid),public.staff_create_student_invite(text,uuid) from public,anon,authenticated;

-- Existing course-request grants now require an active Principal and an explicit reason.
-- Preserve the original implementation, including its enrollment/assignment reconciliation.
alter function public.teacher_review_course_request(uuid,boolean,text) set schema beta_private;
revoke all on function beta_private.teacher_review_course_request(uuid,boolean,text) from public,anon,authenticated;
create function public.teacher_review_course_request(p_request uuid,p_approve boolean,p_note text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;person uuid;
begin
 if not beta_private.principal() then raise exception 'Principal required' using errcode='42501';end if;
 if p_note is null or length(btrim(p_note)) not between 2 and 1200 then raise exception 'Informe o motivo da liberação ou da recusa' using errcode='22023';end if;
 result:=beta_private.teacher_review_course_request(p_request,p_approve,p_note);
 select p.id into person from public.beta_people p join public.notion_student_registry r on r.id=p.registry_id where r.linked_student_id=(result->>'studentId')::uuid;
 insert into public.beta_events(person_id,actor_id,action,details) values(person,auth.uid(),case when p_approve then 'principal_course_override' else 'course_declined' end,jsonb_build_object('requestId',p_request,'courseId',result->>'courseId','reason',btrim(p_note)));
 return result;
end $$;
revoke all on function public.teacher_review_course_request(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.teacher_review_course_request(uuid,boolean,text) to authenticated;
-- Profile/role mutation remains confined to existing trusted functions and Auth triggers.
revoke all on public.profiles,public.staff_profiles from anon;
revoke insert,update,delete,truncate,references,trigger on public.profiles,public.staff_profiles from authenticated;
