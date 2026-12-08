-- Authoring foundation. Additive: drafts only; no legacy content or student records change.
begin;
create schema authoring_private;
revoke all on schema authoring_private from public,anon;
grant usage on schema authoring_private to authenticated;

create table public.authoring_access(
 staff_id uuid primary key references public.staff_profiles(user_id),
 can_author boolean not null default false,can_review boolean not null default false,can_publish boolean not null default false,
 granted_by uuid not null references public.profiles(id),updated_at timestamptz not null default now()
);
create table public.authoring_items(
 id uuid primary key,kind text not null check(kind in ('course','lesson')),
 program_id uuid not null references public.courses(id),owner_id uuid not null references public.profiles(id),
 current_revision integer not null check(current_revision between 1 and 1000000),
 state text not null default 'draft' check(state in ('draft','review','approved','published','archived')),
 published_revision integer,published_episode_id uuid unique references public.episodes(id),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(published_episode_id is null or (kind='lesson' and published_episode_id=id))
);
create index authoring_items_owner on public.authoring_items(owner_id,updated_at desc,id);
create index authoring_items_program on public.authoring_items(program_id,kind);
create index authoring_items_catalog on public.authoring_items(kind,updated_at desc,id);
create table public.authoring_revisions(
 item_id uuid not null references public.authoring_items(id),revision integer not null check(revision between 1 and 1000000),
 previous_revision integer,document jsonb not null,content_hash text not null,
 created_by uuid not null references public.profiles(id),created_at timestamptz not null default now(),
 primary key(item_id,revision),foreign key(item_id,previous_revision) references public.authoring_revisions(item_id,revision),
 check((revision=1)=(previous_revision is null)),check(previous_revision is null or previous_revision=revision-1),
 check(jsonb_typeof(document)='object' and document->'schemaVersion'='1'::jsonb),
 check(octet_length(document::text)<=262144)
);
alter table public.authoring_items add constraint authoring_head_version
 foreign key(id,current_revision) references public.authoring_revisions(item_id,revision) deferrable initially deferred;
alter table public.authoring_items add constraint authoring_published_version
 foreign key(id,published_revision) references public.authoring_revisions(item_id,revision) deferrable initially deferred;
create index authoring_revisions_actor on public.authoring_revisions(created_by);
create index authoring_items_published_revision on public.authoring_items(id,published_revision) where published_revision is not null;
create index authoring_access_grantor on public.authoring_access(granted_by);
create table public.authoring_audit(
 id uuid primary key default gen_random_uuid(),actor_id uuid not null references public.profiles(id),
 action text not null check(action in ('create','save','access')),entity_id uuid not null,
 revision integer,details jsonb not null default '{}'::jsonb,created_at timestamptz not null default now()
);
create index authoring_audit_entity on public.authoring_audit(entity_id,created_at desc);
create index authoring_audit_actor on public.authoring_audit(actor_id);

create function authoring_private.active_staff() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.staff_profiles where user_id=auth.uid() and active)
$$;
create function authoring_private.principal() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.staff_profiles where user_id=auth.uid() and active and hierarchy='Principal')
$$;
create function authoring_private.can_author() returns boolean language sql stable security definer set search_path='' as $$
 select authoring_private.active_staff() and (authoring_private.principal() or exists(
 select 1 from public.authoring_access where staff_id=auth.uid() and can_author))
$$;
create function authoring_private.immutable_record() returns trigger language plpgsql set search_path='' as $$
 begin raise exception 'Authoring history is immutable' using errcode='55000';end
$$;
create trigger authoring_revision_immutable before update or delete on public.authoring_revisions
 for each row execute function authoring_private.immutable_record();
create trigger authoring_audit_immutable before update or delete on public.authoring_audit
 for each row execute function authoring_private.immutable_record();

do $$declare t text;begin
 foreach t in array array['authoring_items','authoring_revisions','authoring_access','authoring_audit'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy authoring_staff_read on public.%I for select to authenticated using ((select authoring_private.active_staff()))',t);
 end loop;
end$$;
drop policy authoring_staff_read on public.authoring_access;
create policy authoring_access_self on public.authoring_access for select to authenticated
 using((select authoring_private.active_staff()) and (staff_id=(select auth.uid()) or (select authoring_private.principal())));

create function authoring_private.validate_document(p_kind text,p_doc jsonb) returns void
language plpgsql stable security definer set search_path='' as $$
declare b jsonb;m jsonb;ref jsonb;v jsonb;k text;ids uuid[]:='{}';block_ids uuid[]:='{}';module_ids uuid[]:='{}';
 ref_id uuid;chosen integer;allowed text[];
begin
 if not authoring_private.active_staff() then raise exception 'Staff access required' using errcode='42501';end if;
 if p_kind not in ('course','lesson') or jsonb_typeof(p_doc) is distinct from 'object'
 or octet_length(p_doc::text)>262144 or p_doc->'schemaVersion' is distinct from '1'::jsonb
 then raise exception 'Invalid document format' using errcode='22023';end if;
 allowed:=array['schemaVersion','title','description','level','template','objectives','minutes',case when p_kind='course' then 'modules' else 'blocks' end];
 if exists(select 1 from jsonb_object_keys(p_doc) key where not key=any(allowed))
 or exists(select 1 from unnest(allowed) key where not p_doc?key)
 then raise exception 'Invalid document fields' using errcode='22023';end if;
 if jsonb_typeof(p_doc->'title') is distinct from 'string' or length(btrim(p_doc->>'title')) not between 2 and 150
 or jsonb_typeof(p_doc->'description') is distinct from 'string' or length(p_doc->>'description')>10000
 or jsonb_typeof(p_doc->'level') is distinct from 'string' or (p_doc->>'level') not in ('A1','A2','B1','B1+','B2','B2+','C1','C2')
 or jsonb_typeof(p_doc->'template') is distinct from 'string' or (p_doc->>'template') not in ('svo','applied','custom')
 or jsonb_typeof(p_doc->'minutes') is distinct from 'number' or (p_doc->>'minutes')!~'^[0-9]{1,5}$'
 then raise exception 'Invalid document metadata' using errcode='22023';end if;
 if (p_doc->>'minutes')::integer not between (case when p_kind='course' then 0 else 1 end) and (case when p_kind='course' then 60000 else 600 end)
 then raise exception 'Invalid duration' using errcode='22023';end if;
 if jsonb_typeof(p_doc->'objectives') is distinct from 'array' then raise exception 'Invalid objectives' using errcode='22023';end if;
 if jsonb_array_length(p_doc->'objectives')>20 then raise exception 'Too many objectives' using errcode='22023';end if;
 for v in select value from jsonb_array_elements(p_doc->'objectives') loop
  if jsonb_typeof(v) is distinct from 'string' or length(btrim(v#>>'{}')) not between 2 and 600
  then raise exception 'Invalid objective' using errcode='22023';end if;
 end loop;
 if p_kind='lesson' then
  if jsonb_typeof(p_doc->'blocks') is distinct from 'array' then raise exception 'Invalid blocks' using errcode='22023';end if;
  if jsonb_array_length(p_doc->'blocks')>40 then raise exception 'Too many blocks' using errcode='22023';end if;
  for b in select value from jsonb_array_elements(p_doc->'blocks') loop
   if jsonb_typeof(b) is distinct from 'object' then raise exception 'Invalid block' using errcode='22023';end if;
   if exists(select 1 from jsonb_object_keys(b) key where key not in ('id','type','title','instructions','data'))
   or not b?&array['id','type','title','instructions','data']
   or jsonb_typeof(b->'id') is distinct from 'string' or (b->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   or jsonb_typeof(b->'type') is distinct from 'string' or (b->>'type') not in ('vocabulary','flashcards','context','translation','substitution','grammar','chunks','practice_choice','practice_gap','dictation','outcome','reading','language_notice','rehearsal','production','transfer','feedback')
   or jsonb_typeof(b->'title') is distinct from 'string' or length(btrim(b->>'title')) not between 2 and 100
   or jsonb_typeof(b->'instructions') is distinct from 'string' or length(b->>'instructions')>5000
   or jsonb_typeof(b->'data') is distinct from 'object' or octet_length((b->'data')::text)>65536
   then raise exception 'Invalid block fields' using errcode='22023';end if;
   ref_id:=(b->>'id')::uuid;
   if ref_id=any(block_ids) then raise exception 'Duplicate block identity' using errcode='22023';end if;
   block_ids:=array_append(block_ids,ref_id);
  end loop;
 else
  if jsonb_typeof(p_doc->'modules') is distinct from 'array' then raise exception 'Invalid modules' using errcode='22023';end if;
  if jsonb_array_length(p_doc->'modules')>100 then raise exception 'Too many modules' using errcode='22023';end if;
  for m in select value from jsonb_array_elements(p_doc->'modules') loop
   if jsonb_typeof(m) is distinct from 'object' then raise exception 'Invalid module' using errcode='22023';end if;
   if exists(select 1 from jsonb_object_keys(m) key where key not in ('id','title','description','lessons'))
   or not m?&array['id','title','description','lessons']
   or jsonb_typeof(m->'id') is distinct from 'string' or (m->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   or jsonb_typeof(m->'title') is distinct from 'string' or length(btrim(m->>'title')) not between 2 and 150
   or jsonb_typeof(m->'description') is distinct from 'string' or length(m->>'description')>5000
   or jsonb_typeof(m->'lessons') is distinct from 'array'
   then raise exception 'Invalid module fields' using errcode='22023';end if;
   ref_id:=(m->>'id')::uuid;
   if ref_id=any(module_ids) then raise exception 'Duplicate module identity' using errcode='22023';end if;
   module_ids:=array_append(module_ids,ref_id);
   if jsonb_array_length(m->'lessons')>200 then raise exception 'Too many lesson references' using errcode='22023';end if;
   for ref in select value from jsonb_array_elements(m->'lessons') loop
    if jsonb_typeof(ref) is distinct from 'object' then raise exception 'Invalid lesson reference' using errcode='22023';end if;
    if exists(select 1 from jsonb_object_keys(ref) key where key not in ('id','revision')) or not ref?'id'
    or jsonb_typeof(ref->'id') is distinct from 'string' or (ref->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then raise exception 'Invalid lesson reference fields' using errcode='22023';end if;
    ref_id:=(ref->>'id')::uuid;
    if ref_id=any(ids) then raise exception 'Duplicate lesson identity in course' using errcode='22023';end if;
    ids:=array_append(ids,ref_id);
    if cardinality(ids)>1000 then raise exception 'Too many course lessons' using errcode='22023';end if;
    if ref?'revision' and ref->'revision'<>'null'::jsonb then
     if jsonb_typeof(ref->'revision') is distinct from 'number' or (ref->>'revision')!~'^[1-9][0-9]{0,5}$'
     then raise exception 'Invalid referenced revision' using errcode='22023';end if;
     chosen:=(ref->>'revision')::integer;
    else chosen:=null;end if;
    if not exists(select 1 from public.authoring_items i where i.id=ref_id and i.kind='lesson'
     and (chosen is null or exists(select 1 from public.authoring_revisions r where r.item_id=i.id and r.revision=chosen)))
    and not (chosen is null and exists(select 1 from public.episodes e where e.id=ref_id))
    then raise exception 'Unknown lesson or revision' using errcode='22023';end if;
   end loop;
  end loop;
 end if;
end$$;

create function authoring_private.command(p_action text,p_payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare me uuid:=auth.uid();target uuid;program uuid;kind text;expected integer;head public.authoring_items%rowtype;
 doc jsonb;rev integer;original jsonb;flags jsonb;
begin
 if not authoring_private.active_staff() then raise exception 'Staff access required' using errcode='42501';end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>300000
 then raise exception 'Invalid request' using errcode='22023';end if;
 if p_action='access' then
  if not authoring_private.principal() then raise exception 'Principal permission required' using errcode='42501';end if;
  if exists(select 1 from jsonb_object_keys(p_payload) key where key not in ('staffId','canAuthor','canReview','canPublish'))
  or not p_payload?&array['staffId','canAuthor','canReview','canPublish']
  or jsonb_typeof(p_payload->'canAuthor') is distinct from 'boolean' or jsonb_typeof(p_payload->'canReview') is distinct from 'boolean'
  or jsonb_typeof(p_payload->'canPublish') is distinct from 'boolean' then raise exception 'Invalid capabilities' using errcode='22023';end if;
  target:=(p_payload->>'staffId')::uuid;
  if not exists(select 1 from public.staff_profiles where user_id=target and active)
  then raise exception 'Active staff member required' using errcode='22023';end if;
  flags:=jsonb_build_object('canAuthor',(p_payload->>'canAuthor')::boolean,'canReview',(p_payload->>'canReview')::boolean,'canPublish',(p_payload->>'canPublish')::boolean);
  insert into public.authoring_access(staff_id,can_author,can_review,can_publish,granted_by)
  values(target,(p_payload->>'canAuthor')::boolean,(p_payload->>'canReview')::boolean,(p_payload->>'canPublish')::boolean,me)
  on conflict(staff_id) do update set can_author=excluded.can_author,can_review=excluded.can_review,can_publish=excluded.can_publish,granted_by=me,updated_at=now();
  insert into public.authoring_audit(actor_id,action,entity_id,details) values(me,'access',target,flags);
  return flags;
 end if;
 if not authoring_private.can_author() then raise exception 'Authoring permission required' using errcode='42501';end if;
 if p_action not in ('create','save') or p_action is null then raise exception 'Unknown authoring action' using errcode='22023';end if;
 if exists(select 1 from jsonb_object_keys(p_payload) key where not key=any(case when p_action='create' then array['id','kind','programId','document'] else array['id','expectedRevision','document'] end))
 then raise exception 'Invalid request fields' using errcode='22023';end if;
 target:=(p_payload->>'id')::uuid;doc:=p_payload->'document';
 if target is null then raise exception 'Canonical identity required' using errcode='22023';end if;
 if p_action='create' then
  kind:=p_payload->>'kind';program:=(p_payload->>'programId')::uuid;
  if kind not in ('course','lesson') or kind is null or program is null
  or not exists(select 1 from public.courses where id=program) then raise exception 'Invalid kind or program' using errcode='22023';end if;
  perform authoring_private.validate_document(kind,doc);
  if exists(select 1 from public.episodes where id=target) and not exists(select 1 from public.authoring_items where id=target)
  then raise exception 'Existing lesson identity must be reused by reference' using errcode='23505';end if;
  insert into public.authoring_items(id,kind,program_id,owner_id,current_revision) values(target,kind,program,me,1) on conflict(id) do nothing;
  if not found then
   select * into head from public.authoring_items where id=target for update;
   select document into original from public.authoring_revisions where item_id=target and revision=1;
   if head.owner_id<>me or head.kind<>kind or head.program_id<>program or original is distinct from doc
   then raise exception 'Canonical identity already exists' using errcode='23505';end if;
   return jsonb_build_object('id',target,'revision',head.current_revision,'created',false);
  end if;
  rev:=1;
 else
  if jsonb_typeof(p_payload->'expectedRevision') is distinct from 'number' or (p_payload->>'expectedRevision')!~'^[1-9][0-9]{0,5}$'
  then raise exception 'Expected revision required' using errcode='22023';end if;
  expected:=(p_payload->>'expectedRevision')::integer;
  select * into head from public.authoring_items where id=target for update;
  if not found or (head.owner_id<>me and not authoring_private.principal()) then raise exception 'Draft ownership required' using errcode='42501';end if;
  if head.state<>'draft' then raise exception 'Only draft editing is available' using errcode='22023';end if;
  if head.current_revision<>expected then raise exception 'Version conflict: reload before saving' using errcode='40001';end if;
  kind:=head.kind;perform authoring_private.validate_document(kind,doc);
  select document into original from public.authoring_revisions where item_id=target and revision=expected;
  if original=doc then return jsonb_build_object('id',target,'revision',expected,'changed',false);end if;
  rev:=expected+1;
 end if;
 insert into public.authoring_revisions(item_id,revision,previous_revision,document,content_hash,created_by)
 values(target,rev,case when rev=1 then null else rev-1 end,doc,md5(doc::text),me);
 update public.authoring_items set current_revision=rev,updated_at=now() where id=target;
 insert into public.authoring_audit(actor_id,action,entity_id,revision,details) values(me,p_action,target,rev,jsonb_build_object('kind',kind));
 return jsonb_build_object('id',target,'revision',rev,'created',p_action='create','changed',true);
end$$;

create function authoring_private.catalog(p_kind text,p_search text,p_offset integer,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;items jsonb;total integer;permissions jsonb;begin
 if not authoring_private.active_staff() then raise exception 'Staff access required' using errcode='42501';end if;
 if p_kind not in ('course','lesson','existing') or p_kind is null or p_offset is null or p_offset<0 or p_offset>100000
 or p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid catalog window' using errcode='22023';end if;
 p_search:=left(btrim(coalesce(p_search,'')),80);
 select jsonb_build_object('canAuthor',authoring_private.can_author(),'manageAccess',authoring_private.principal(),
 'canReview',authoring_private.principal() or coalesce(a.can_review,false),
 'canPublish',authoring_private.principal() or coalesce(a.can_publish,false)) into permissions
 from (select 1) singleton left join public.authoring_access a on a.staff_id=auth.uid();
 if p_kind='existing' then
  select count(*) into total from public.episodes e where p_search='' or (e.title||' '||e.code) ilike '%'||p_search||'%';
  select coalesce(jsonb_agg(x.doc order by x.code),'[]'::jsonb) into items from (
   select e.code,jsonb_build_object('id',e.id,'kind','existing','title',e.title,'level',e.level,'code',e.code,
    'state',e.status,'programId',s.course_id,'programTitle',c.title,'revision',null,'ownerLabel',null,'template',null,'updatedAt',e.updated_at) doc
   from public.episodes e join public.series s on s.id=e.series_id join public.courses c on c.id=s.course_id
   where p_search='' or (e.title||' '||e.code) ilike '%'||p_search||'%' order by e.code limit p_limit offset p_offset
  ) x;
 else
  select count(*) into total from public.authoring_items i join public.authoring_revisions r on r.item_id=i.id and r.revision=i.current_revision
   where i.kind=p_kind and (p_search='' or r.document->>'title' ilike '%'||p_search||'%');
  select coalesce(jsonb_agg(x.doc order by x.updated_at desc,x.id),'[]'::jsonb) into items from (
   select i.id,i.updated_at,jsonb_build_object('id',i.id,'kind',i.kind,'title',r.document->>'title','level',r.document->>'level',
    'template',r.document->>'template','state',i.state,'revision',i.current_revision,'ownerId',i.owner_id,
    'ownerLabel',coalesce(p.full_name,'Equipe'),'programId',i.program_id,'programTitle',c.title,'updatedAt',i.updated_at) doc
   from public.authoring_items i join public.authoring_revisions r on r.item_id=i.id and r.revision=i.current_revision
   join public.courses c on c.id=i.program_id left join public.profiles p on p.id=i.owner_id
   where i.kind=p_kind and (p_search='' or r.document->>'title' ilike '%'||p_search||'%')
   order by i.updated_at desc,i.id limit p_limit offset p_offset
  ) x;
 end if;
 result:=jsonb_build_object('access',permissions,'items',items,'total',total,'offset',p_offset,'limit',p_limit,
  'counts',jsonb_build_object('courses',(select count(*) from public.authoring_items where kind='course'),
    'lessons',(select count(*) from public.authoring_items where kind='lesson'),'existing',(select count(*) from public.episodes)),
  'programs',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'slug',slug) order by title) from public.courses),'[]'::jsonb));
 if authoring_private.principal() then
  result:=result||jsonb_build_object('staff',coalesce((select jsonb_agg(jsonb_build_object('id',s.user_id,'label',coalesce(p.full_name,'Equipe'),
   'hierarchy',s.hierarchy,'canAuthor',coalesce(a.can_author,false),'canReview',coalesce(a.can_review,false),'canPublish',coalesce(a.can_publish,false)) order by p.full_name)
   from public.staff_profiles s left join public.profiles p on p.id=s.user_id left join public.authoring_access a on a.staff_id=s.user_id where s.active),'[]'::jsonb));
 end if;
 return result;
end$$;

create function authoring_private.document(p_id uuid,p_revision integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare head public.authoring_items%rowtype;rev integer;result jsonb;begin
 if not authoring_private.active_staff() then raise exception 'Staff access required' using errcode='42501';end if;
 select * into head from public.authoring_items where id=p_id;
 if not found then return null;end if;
 rev:=coalesce(p_revision,head.current_revision);
 select jsonb_build_object('id',head.id,'kind',head.kind,'programId',head.program_id,'ownerId',head.owner_id,
 'state',head.state,'currentRevision',head.current_revision,'revision',r.revision,'document',r.document,
 'createdAt',r.created_at,'createdBy',r.created_by,'canEdit',authoring_private.can_author() and (head.owner_id=auth.uid() or authoring_private.principal()) and head.state='draft' and rev=head.current_revision,
 'history',coalesce((select jsonb_agg(x.doc order by x.revision desc) from (
  select h.revision,jsonb_build_object('revision',h.revision,'createdAt',h.created_at,'createdBy',h.created_by,'title',h.document->>'title') doc
  from public.authoring_revisions h where h.item_id=p_id order by h.revision desc limit 50) x),'[]'::jsonb))
 into result from public.authoring_revisions r where r.item_id=p_id and r.revision=rev;
 return result;
end$$;

create function public.authoring_catalog(p_kind text default 'course',p_search text default '',p_offset integer default 0,p_limit integer default 30)
returns jsonb language sql stable security invoker set search_path='' as $$select authoring_private.catalog(p_kind,p_search,p_offset,p_limit)$$;
create function public.authoring_document(p_id uuid,p_revision integer default null)
returns jsonb language sql stable security invoker set search_path='' as $$select authoring_private.document(p_id,p_revision)$$;
create function public.authoring_command(p_action text,p_payload jsonb)
returns jsonb language sql volatile security invoker set search_path='' as $$select authoring_private.command(p_action,p_payload)$$;

revoke all on all functions in schema authoring_private from public,anon,authenticated;
grant execute on function authoring_private.active_staff(),authoring_private.principal(),authoring_private.can_author(),
 authoring_private.catalog(text,text,integer,integer),authoring_private.document(uuid,integer),authoring_private.command(text,jsonb) to authenticated;
revoke all on function public.authoring_catalog(text,text,integer,integer),public.authoring_document(uuid,integer),public.authoring_command(text,jsonb) from public,anon;
grant execute on function public.authoring_catalog(text,text,integer,integer),public.authoring_document(uuid,integer),public.authoring_command(text,jsonb) to authenticated;
commit;
