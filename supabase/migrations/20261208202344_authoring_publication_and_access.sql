-- Versioned publishing and offer-based access. Existing learning records stay in place.
begin;
-- Preserve the legacy limits; canonical authored lessons support the editor's full CEFR/duration range.
alter table public.episodes drop constraint episodes_level_check;
alter table public.episodes add constraint episodes_level_check check(level=any(array['A1','A2','B1','B2','C+']) or code='AUTH-'||id::text and level=any(array['A1','A2','B1','B1+','B2','B2+','C1','C2']));
alter table public.episodes drop constraint episodes_minutes_check;
alter table public.episodes add constraint episodes_minutes_check check(minutes between 5 and 240 or code='AUTH-'||id::text and minutes between 1 and 600);
create table public.authoring_workflow_events(
 id uuid primary key default gen_random_uuid(),item_id uuid not null references public.authoring_items(id),revision integer not null,
 actor_id uuid not null references public.profiles(id),action text not null check(action in ('submit','approve','changes','withdraw','publish','new_draft')),
 note text not null default '',details jsonb not null default '{}',created_at timestamptz not null default now(),
 foreign key(item_id,revision) references public.authoring_revisions(item_id,revision)
);
create index authoring_workflow_item on public.authoring_workflow_events(item_id,created_at desc,id);
create trigger authoring_workflow_immutable before update or delete on public.authoring_workflow_events for each row execute function authoring_private.immutable_record();
create table public.authoring_publications(
 item_id uuid not null,revision integer not null,kind text not null check(kind in ('lesson','course')),
 program_id uuid not null references public.courses(id),title text not null,description text not null,level text not null,minutes integer not null,
 category text not null default 'series' check(category in ('series','film','short','interview')),cover_url text not null default '',
 assessment_schema_id uuid references public.lesson_assessment_schemas(id),published_by uuid not null references public.profiles(id),published_at timestamptz not null default now(),
 primary key(item_id,revision),foreign key(item_id,revision) references public.authoring_revisions(item_id,revision)
);
create trigger authoring_publication_immutable before update or delete on public.authoring_publications for each row execute function authoring_private.immutable_record();
create table public.authoring_publication_lessons(
 course_id uuid not null,course_revision integer not null,module_id uuid not null,position integer not null,
 lesson_id uuid not null references public.episodes(id),lesson_revision integer,source text not null check(source in ('authored','legacy')),
 primary key(course_id,course_revision,lesson_id),foreign key(course_id,course_revision) references public.authoring_publications(item_id,revision),
 foreign key(lesson_id,lesson_revision) references public.authoring_publications(item_id,revision),check((source='legacy')=(lesson_revision is null))
);
create index authoring_publication_lesson_lookup on public.authoring_publication_lessons(lesson_id,course_id,course_revision);
create trigger authoring_manifest_immutable before update or delete on public.authoring_publication_lessons for each row execute function authoring_private.immutable_record();
create table public.authoring_offers(
 id uuid primary key,revision integer not null default 1,title text not null,description text not null default '',
 visibility text[] not null check(cardinality(visibility) between 1 and 4 and visibility<@array['public','private','staff','students']::text[]),
 private_token uuid not null unique default gen_random_uuid(),active boolean not null default true,
 access_days integer not null default 0 check(access_days between 0 and 3650),grace_days integer not null default 7 check(grace_days between 0 and 90),
 created_by uuid not null references public.profiles(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.authoring_offer_courses(
 offer_id uuid not null references public.authoring_offers(id),course_id uuid not null,course_revision integer not null,
 primary key(offer_id,course_id),foreign key(course_id,course_revision) references public.authoring_publications(item_id,revision)
);
create table public.authoring_payment_access(staff_id uuid primary key references public.staff_profiles(user_id),granted_by uuid not null references public.profiles(id),created_at timestamptz not null default now());
create table public.authoring_enrollments(
 id uuid primary key,student_id uuid not null references public.profiles(id),offer_id uuid not null references public.authoring_offers(id),
 offer_revision integer not null,course_refs jsonb not null check(jsonb_typeof(course_refs)='array'),access_days integer not null,grace_days integer not null,
 state text not null default 'pending' check(state in ('pending','active','regularizing','suspended','cancelled')),
 payment_state text not null default 'pending' check(payment_state in ('pending','confirmed','rejected')),
 granted_by uuid references public.profiles(id),grant_reason text not null default '',granted_at timestamptz,expires_at timestamptz,regularize_until timestamptz,
 created_by uuid not null references public.profiles(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index authoring_enrollment_student on public.authoring_enrollments(student_id,offer_id,state);
create index authoring_enrollment_offer on public.authoring_enrollments(offer_id,created_at desc);
create table public.authoring_entitlements(
 enrollment_id uuid not null references public.authoring_enrollments(id),course_id uuid not null,course_revision integer not null,
 primary key(enrollment_id,course_id),foreign key(course_id,course_revision) references public.authoring_publications(item_id,revision)
);
create index authoring_entitlement_course on public.authoring_entitlements(course_id,course_revision,enrollment_id);
create trigger authoring_entitlement_immutable before update or delete on public.authoring_entitlements for each row execute function authoring_private.immutable_record();
create table public.authoring_operations_audit(
 id uuid primary key default gen_random_uuid(),actor_id uuid not null references public.profiles(id),action text not null,entity_id uuid not null,
 details jsonb not null default '{}',created_at timestamptz not null default now()
);
create index authoring_operations_entity on public.authoring_operations_audit(entity_id,created_at desc);
create trigger authoring_operations_immutable before update or delete on public.authoring_operations_audit for each row execute function authoring_private.immutable_record();
do $$declare t text;begin
 foreach t in array array['authoring_workflow_events','authoring_publications','authoring_publication_lessons','authoring_offers','authoring_offer_courses','authoring_payment_access','authoring_enrollments','authoring_entitlements','authoring_operations_audit'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
 end loop;
end$$;

alter table public.lesson_assignments add column authoring_revision integer,add column authoring_course_id uuid,add column authoring_course_revision integer;
alter table public.lesson_assignments add foreign key(episode_id,authoring_revision) references public.authoring_publications(item_id,revision),add foreign key(authoring_course_id,authoring_course_revision) references public.authoring_publications(item_id,revision);
alter table public.lesson_attempts add column authoring_revision integer;
alter table public.lesson_attempts add foreign key(episode_id,authoring_revision) references public.authoring_publications(item_id,revision);
alter table public.lesson_reviews add column authoring_raw_scores jsonb;

create function authoring_private.can_review_content() returns boolean language sql stable security definer set search_path='' as $$
 select authoring_private.active_staff() and (authoring_private.principal() or exists(select 1 from public.authoring_access where staff_id=auth.uid() and can_review))
$$;
create function authoring_private.can_publish_content() returns boolean language sql stable security definer set search_path='' as $$
 select authoring_private.active_staff() and (authoring_private.principal() or exists(select 1 from public.authoring_access where staff_id=auth.uid() and can_publish))
$$;
create function authoring_private.can_confirm_payment() returns boolean language sql stable security definer set search_path='' as $$
 select authoring_private.active_staff() and (authoring_private.principal() or exists(select 1 from public.authoring_payment_access where staff_id=auth.uid()))
$$;
create function authoring_private.enrollment_live(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.authoring_enrollments e where e.id=p_id and e.granted_at is not null
 and (e.state='active' or e.state='regularizing' and e.regularize_until>now()) and (e.expires_at is null or e.expires_at>now()))
$$;
create function authoring_private.has_enrollment() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (exists(select 1 from public.enrollments where student_id=auth.uid()) or exists(
 select 1 from public.authoring_enrollments e where e.student_id=auth.uid() and authoring_private.enrollment_live(e.id)))
$$;
create function authoring_private.lesson_granted(p_student uuid,p_lesson uuid) returns boolean language sql stable security definer set search_path='' as $$
 select p_student is not null and p_student=auth.uid() and exists(
 select 1 from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id
 join public.authoring_publication_lessons l on l.course_id=g.course_id and l.course_revision=g.course_revision
 where e.student_id=p_student and l.lesson_id=p_lesson and authoring_private.enrollment_live(e.id))
$$;
create function authoring_private.student_lesson_granted(p_student uuid,p_lesson uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id join public.authoring_publication_lessons l on l.course_id=g.course_id and l.course_revision=g.course_revision where e.student_id=p_student and l.lesson_id=p_lesson and authoring_private.enrollment_live(e.id))
$$;
create or replace function app_private.learning_can_browse() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (app_private.learning_staff() or authoring_private.has_enrollment())
$$;
create or replace function public.learning_access_context() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('signedIn',auth.uid() is not null,'staff',app_private.learning_staff(),'authored',exists(select 1 from public.authoring_enrollments e where e.student_id=auth.uid() and authoring_private.enrollment_live(e.id)),
 'enrolled',coalesce((select jsonb_agg(distinct c.slug) from public.enrollments e join public.courses c on c.id=e.course_id where e.student_id=auth.uid()),'[]'::jsonb))
$$;
create or replace function app_private.learning_can_read_episode(p_episode uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.episodes e join public.series s on s.id=e.series_id where e.id=p_episode
 and (app_private.learning_can_read_course(s.course_id) or authoring_private.lesson_granted(auth.uid(),e.id)) and (app_private.learning_staff() or e.status='published'))
$$;
create function authoring_private.program_metadata(p_program uuid) returns boolean language sql stable security definer set search_path='' as $$
 select app_private.learning_can_read_course(p_program) or exists(
 select 1 from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id
 join public.authoring_publications p on p.item_id=g.course_id and p.revision=g.course_revision
 where e.student_id=auth.uid() and authoring_private.enrollment_live(e.id) and (p.program_id=p_program or exists(
 select 1 from public.authoring_publication_lessons l join public.episodes ep on ep.id=l.lesson_id join public.series s on s.id=ep.series_id where l.course_id=g.course_id and l.course_revision=g.course_revision and s.course_id=p_program)))
$$;
alter policy learning_courses_boundary on public.courses using(authoring_private.program_metadata(id));
alter policy learning_series_boundary on public.series using(authoring_private.program_metadata(course_id));
create policy authoring_program_read on public.courses for select to authenticated using(authoring_private.program_metadata(id));
create policy authoring_series_read on public.series for select to authenticated using(authoring_private.program_metadata(course_id));
create policy authoring_episode_read on public.episodes for select to authenticated using(authoring_private.lesson_granted(auth.uid(),id));

create function authoring_private.request_object(p_data jsonb,p_keys text[]) returns void language plpgsql immutable set search_path='' as $$begin
 if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>786432 then raise exception 'Invalid request' using errcode='22023';end if;
 if exists(select 1 from jsonb_object_keys(p_data) k where not k=any(p_keys)) then raise exception 'Unknown request field' using errcode='22023';end if;
end$$;
-- PUBLISH_RULES is generated from the TypeScript contract before this migration is applied.
create function authoring_private.publish_rules() returns jsonb language sql immutable set search_path='' as $$ select '{"vocabulary":{"rows":{"items":["term","translation","example"]}},"flashcards":{},"context":{},"translation":{"rows":{"items":["prompt","model"]}},"substitution":{"text":["model"]},"grammar":{"text":["explanation"],"rows":{"examples":["text"]}},"chunks":{"rows":{"items":["text","meaning"]}},"practice_choice":{"rows":{"items":["question"]}},"practice_gap":{"rows":{"items":["prompt","answer"]}},"dictation":{"rows":{"items":["text","audioUrl"]}},"outcome":{"text":["situation","task"],"array":["successCriteria"]},"reading":{"text":["text"]},"language_notice":{"text":["explanation"],"rows":{"examples":["text","focus"]}},"rehearsal":{"text":["model"],"rows":{"prompts":["prompt"]}},"production":{"text":["prompt"],"rows":{"rubric":["criterion","description"]}},"transfer":{"text":["prompt"],"rows":{"rubric":["criterion","description"]}},"feedback":{}}'::jsonb $$;
create function authoring_private.publication_problems(p_kind text,p_doc jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
#variable_conflict use_column
declare errors jsonb:='[]';b jsonb;d jsonb;rule jsonb;k text;f jsonb;r jsonb;required text[];t text;criteria integer:=0;bad boolean;begin
 perform authoring_private.validate_document(p_kind,p_doc);
 if jsonb_array_length(p_doc->'objectives')=0 then errors:=errors||'"Defina pelo menos um objetivo de aprendizagem."'::jsonb;end if;
 if (p_doc->>'minutes')::integer<1 then errors:=errors||'"Informe uma duração maior que zero."'::jsonb;end if;
 if p_kind='course' then
  if jsonb_array_length(p_doc->'modules')=0 or exists(select 1 from jsonb_array_elements(p_doc->'modules') m where jsonb_array_length(m->'lessons')=0) then errors:=errors||'"Cada módulo publicado precisa ter pelo menos uma aula."'::jsonb;end if;
 else
  if jsonb_array_length(p_doc->'blocks')=0 then errors:=errors||'"A aula precisa ter blocos de aprendizagem."'::jsonb;end if;
  required:=case p_doc->>'template' when 'svo' then array['vocabulary','flashcards','context','translation','substitution','grammar','chunks','practice_choice','practice_gap','dictation'] when 'applied' then array['outcome','reading','vocabulary','language_notice','rehearsal','production','transfer','feedback'] else '{}'::text[] end;
  foreach t in array required loop if not exists(select 1 from jsonb_array_elements(p_doc->'blocks') x where x->>'type'=t) then errors:=errors||jsonb_build_array('Inclua o bloco '||t||'.');end if;end loop;
  for b in select value from jsonb_array_elements(p_doc->'blocks') loop
   d:=b->'data';rule:=authoring_private.publish_rules()->(b->>'type');bad:=false;
   for k in select jsonb_array_elements_text(coalesce(rule->'text','[]')) loop if length(btrim(coalesce(d->>k,'')))=0 then bad:=true;end if;end loop;
   for k in select jsonb_array_elements_text(coalesce(rule->'array','[]')) loop if jsonb_array_length(coalesce(d->k,'[]'))=0 then bad:=true;end if;end loop;
   for k,f in select key,value from jsonb_each(coalesce(rule->'rows','{}')) loop
    if jsonb_array_length(coalesce(d->k,'[]'))=0 then bad:=true;end if;
    for r in select value from jsonb_array_elements(coalesce(d->k,'[]')) loop if exists(select 1 from jsonb_array_elements_text(f) field where length(btrim(coalesce(r->>field,'')))=0) then bad:=true;end if;end loop;
   end loop;
   case b->>'type'
    when 'flashcards' then if not exists(select 1 from jsonb_array_elements(p_doc->'blocks') v where v->>'type'='vocabulary' and (v->>'id')::uuid=(d->>'sourceBlockId')::uuid) and not exists(select 1 from jsonb_array_elements(coalesce(d->'items','[]')) x where length(btrim(coalesce(x->>'front','')))>0 and length(btrim(coalesce(x->>'back','')))>0) then bad:=true;end if;
    when 'context' then if length(btrim(coalesce(d->>'text','')))=0 and not exists(select 1 from jsonb_array_elements(coalesce(d->'examples','[]')) x where length(btrim(coalesce(x->>'text','')))>0) then bad:=true;end if;
    when 'substitution' then if jsonb_array_length(coalesce(d->'prompts','[]'))=0 and jsonb_array_length(coalesce(d->'subjects','[]'))=0 then bad:=true;end if;
    when 'practice_choice' then if exists(select 1 from jsonb_array_elements(coalesce(d->'items','[]')) x where jsonb_array_length(coalesce(x->'options','[]'))<2 or jsonb_typeof(x->'correctIndex') is distinct from 'number' or exists(select 1 from jsonb_array_elements_text(x->'options') o where length(btrim(o))=0)) then bad:=true;end if;
    when 'practice_gap' then if exists(select 1 from jsonb_array_elements(coalesce(d->'items','[]')) x where x->>'prompt'!~'__+') then bad:=true;end if;
    when 'dictation' then if p_doc->>'template'='svo' and jsonb_array_length(coalesce(d->'items','[]'))<5 then bad:=true;end if;
    when 'feedback' then if length(btrim(coalesce(d->>'reflectionPrompt','')))=0 and not exists(select 1 from jsonb_array_elements_text(coalesce(d->'questions','[]')) x where length(btrim(x))>0) then bad:=true;end if;
    else null;
   end case;
   if b->>'type' in ('production','transfer','feedback') then criteria:=criteria+jsonb_array_length(coalesce(d->'rubric','[]'));end if;
   if bad then errors:=errors||jsonb_build_array((b->>'title')||': complete os elementos principais para publicar.');end if;
  end loop;
  if criteria>40 then errors:=errors||'"Use até 40 critérios de avaliação por aula."'::jsonb;end if;
 end if;
 return errors;
end$$;
create function authoring_private.course_manifest(p_doc jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
#variable_conflict use_column
declare result jsonb:='[]';m jsonb;r jsonb;v integer;pos integer:=0;target uuid;begin
 for m in select value from jsonb_array_elements(p_doc->'modules') loop for r in select value from jsonb_array_elements(m->'lessons') loop
  target:=(r->>'id')::uuid;v:=null;
  if exists(select 1 from public.authoring_items where id=target) then
   select coalesce((r->>'revision')::integer,published_revision) into v from public.authoring_items where id=target and kind='lesson';
   if v is null or not exists(select 1 from public.authoring_publications where item_id=target and revision=v and kind='lesson') then raise exception 'Publique as aulas antes de enviar este curso para revisão' using errcode='22023';end if;
  elsif not exists(select 1 from public.episodes where id=target and status='published') then raise exception 'Aula original ainda não publicada' using errcode='22023';end if;
  result:=result||jsonb_build_array(jsonb_build_object('id',target,'revision',v,'moduleId',m->'id','position',pos,'source',case when v is null then 'legacy' else 'authored' end));pos:=pos+1;
 end loop;end loop;return result;
end$$;
create function authoring_private.workflow(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare h public.authoring_items;doc jsonb;problems jsonb;manifest jsonb;entry jsonb;rev integer;note text;sid uuid;assessment uuid;criteria jsonb;category text;cover text;perm boolean;begin
 if not authoring_private.active_staff() then raise exception 'Staff access required' using errcode='42501';end if;
 perform authoring_private.request_object(p_data,array['id','expectedRevision','note','category','coverUrl']);
 select * into h from public.authoring_items where id=(p_data->>'id')::uuid for update;
 if not found then raise exception 'Conteúdo indisponível' using errcode='22023';end if;
 select document into doc from public.authoring_revisions where item_id=h.id and revision=h.current_revision;
 problems:=authoring_private.publication_problems(h.kind,doc);
 if p_action='read' then
  if h.kind='course' then begin manifest:=authoring_private.course_manifest(doc);exception when invalid_parameter_value then problems:=problems||jsonb_build_array(sqlerrm);end;end if;
  return jsonb_build_object('state',h.state,'revision',h.current_revision,'publishedRevision',h.published_revision,'canAuthor',authoring_private.can_author() and (h.owner_id=auth.uid() or authoring_private.principal()),'canReview',authoring_private.can_review_content(),'canPublish',authoring_private.can_publish_content(),'problems',problems,
  'events',coalesce((select jsonb_agg(x.row order by x.at desc) from (select e.created_at at,jsonb_build_object('action',e.action,'revision',e.revision,'note',e.note,'at',e.created_at,'actor',coalesce(p.full_name,'Equipe')) row from public.authoring_workflow_events e left join public.profiles p on p.id=e.actor_id where e.item_id=h.id order by e.created_at desc,e.id limit 30) x),'[]'::jsonb));
 end if;
 if jsonb_typeof(p_data->'expectedRevision') is distinct from 'number' or (p_data->>'expectedRevision')!~'^[1-9][0-9]{0,5}$' then raise exception 'Expected revision required' using errcode='22023';end if;
 if (p_data->>'expectedRevision')::integer<>h.current_revision then raise exception 'Version conflict' using errcode='40001';end if;
 note:=coalesce(p_data->>'note','');if length(note)>3000 then raise exception 'Note too long' using errcode='22023';end if;
 perm:=authoring_private.can_author() and (h.owner_id=auth.uid() or authoring_private.principal());
 if p_action='submit' then
  if not perm then raise exception 'Authoring permission required' using errcode='42501';end if;
  if h.state<>'draft' or jsonb_array_length(problems)>0 then raise exception 'Complete o rascunho antes de enviar para revisão' using errcode='22023';end if;
  if h.kind='course' then manifest:=authoring_private.course_manifest(doc);end if;
  update public.authoring_items set state='review',updated_at=now() where id=h.id;
 elsif p_action in ('approve','changes') then
  if not authoring_private.can_review_content() then raise exception 'Review permission required' using errcode='42501';end if;
  if h.state<>'review' then raise exception 'Conteúdo não está em revisão' using errcode='22023';end if;
  if p_action='changes' and length(btrim(note))=0 then raise exception 'Informe o ajuste necessário' using errcode='22023';end if;
  update public.authoring_items set state=case when p_action='approve' then 'approved' else 'draft' end,updated_at=now() where id=h.id;
 elsif p_action='withdraw' then
  if not perm then raise exception 'Authoring permission required' using errcode='42501';end if;
  if h.state not in ('review','approved') then raise exception 'Conteúdo indisponível' using errcode='22023';end if;
  update public.authoring_items set state='draft',updated_at=now() where id=h.id;
 elsif p_action='new_draft' then
  if not perm then raise exception 'Authoring permission required' using errcode='42501';end if;
  if h.state<>'published' or h.current_revision>=999999 then raise exception 'Abra a versão de trabalho existente' using errcode='22023';end if;
  rev:=h.current_revision+1;
  insert into public.authoring_revisions(item_id,revision,previous_revision,document,content_hash,created_by) values(h.id,rev,h.current_revision,doc,md5(doc::text),auth.uid());
  update public.authoring_items set current_revision=rev,state='draft',updated_at=now() where id=h.id;
 elsif p_action='publish' then
  if not authoring_private.can_publish_content() then raise exception 'Publication permission required' using errcode='42501';end if;
  if h.state='published' and h.published_revision=h.current_revision then return jsonb_build_object('id',h.id,'revision',h.current_revision,'state','published');end if;
  if h.state<>'approved' or jsonb_array_length(problems)>0 then raise exception 'Aprovação da versão atual é obrigatória' using errcode='22023';end if;
  category:=coalesce(p_data->>'category','series');cover:=coalesce(p_data->>'coverUrl','');
  if category not in ('series','film','short','interview') or length(cover)>2000 or cover<>'' and cover!~'^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:]]*)?$' then raise exception 'Invalid presentation fields' using errcode='22023';end if;
  if h.kind='lesson' then
   select s.id into sid from public.series s where s.course_id=h.program_id and s.slug='authoring-library';
   if sid is null then insert into public.series(course_id,slug,name) values(h.program_id,'authoring-library','Acervo do criador') on conflict(course_id,slug) do update set name=public.series.name returning id into sid;end if;
   insert into public.episodes(id,series_id,code,title,description,lesson_body,level,minutes,status)
    values(h.id,sid,'AUTH-'||h.id::text,doc->>'title',doc->>'description','Conteúdo versionado no criador.',doc->>'level',(doc->>'minutes')::integer,'published')
    on conflict(id) do update set title=excluded.title,description=excluded.description,level=excluded.level,minutes=excluded.minutes,status='published',updated_at=now();
   if exists(select 1 from public.teacher_profiles where user_id=h.owner_id) then insert into public.teacher_lesson_authorship(teacher_id,episode_id,authored_at,registered_by) values(h.owner_id,h.id,now(),auth.uid()) on conflict do nothing;end if;
   select coalesce(jsonb_agg(jsonb_build_object('key',(b->>'id')||':'||(r.n-1)::text,'label',(b->>'title')||' · '||(r.value->>'criterion'),'maximum',coalesce((r.value->>'maxScore')::integer,4),'scale',(select jsonb_agg(n) from generate_series(0,coalesce((r.value->>'maxScore')::integer,4)) n))),'[]'::jsonb)
    into criteria from jsonb_array_elements(doc->'blocks') b cross join lateral jsonb_array_elements(coalesce(b->'data'->'rubric','[]')) with ordinality r(value,n) where b->>'type' in ('production','transfer','feedback');
   if jsonb_array_length(criteria)=0 then criteria:='[{"key":"task","label":"Realização da tarefa","maximum":4,"scale":[0,1,2,3,4]},{"key":"communication","label":"Clareza da comunicação","maximum":4,"scale":[0,1,2,3,4]},{"key":"language","label":"Uso da língua","maximum":4,"scale":[0,1,2,3,4]}]';end if;
   insert into public.lesson_assessment_schemas(episode_id,version,definition) values(h.id,h.current_revision,jsonb_build_object('criteria',criteria,'authoringRevision',h.current_revision)) returning id into assessment;
  end if;
  insert into public.authoring_publications(item_id,revision,kind,program_id,title,description,level,minutes,category,cover_url,assessment_schema_id,published_by)
   values(h.id,h.current_revision,h.kind,h.program_id,doc->>'title',doc->>'description',doc->>'level',(doc->>'minutes')::integer,category,cover,assessment,auth.uid());
  if h.kind='course' then
   select e.details->'manifest' into manifest from public.authoring_workflow_events e where e.item_id=h.id and e.revision=h.current_revision and e.action='submit' order by e.created_at desc,e.id desc limit 1;
   if manifest is null then raise exception 'Plano da revisão ausente' using errcode='22023';end if;
   for entry in select value from jsonb_array_elements(manifest) loop insert into public.authoring_publication_lessons(course_id,course_revision,module_id,position,lesson_id,lesson_revision,source)
    values(h.id,h.current_revision,(entry->>'moduleId')::uuid,(entry->>'position')::integer,(entry->>'id')::uuid,(entry->>'revision')::integer,entry->>'source');end loop;
  end if;
  update public.authoring_items set state='published',published_revision=h.current_revision,published_episode_id=case when h.kind='lesson' then h.id else null end,updated_at=now() where id=h.id;
 else raise exception 'Unknown workflow action' using errcode='22023';end if;
 insert into public.authoring_workflow_events(item_id,revision,actor_id,action,note,details) values(h.id,coalesce(rev,h.current_revision),auth.uid(),p_action,note,case when p_action='submit' then jsonb_build_object('manifest',manifest) else '{}'::jsonb end);
 return jsonb_build_object('id',h.id,'revision',coalesce(rev,h.current_revision),'state',(select state from public.authoring_items where id=h.id));
end$$;

-- All operational writes are transactional and actor-scoped. No financial totals are exposed.
create function authoring_private.storefront(p_token uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'title',o.title,'description',o.description,'visibility',o.visibility,'accessDays',o.access_days,'graceDays',o.grace_days,
 'courses',(select jsonb_agg(jsonb_build_object('id',p.item_id,'revision',p.revision,'title',p.title,'programSlug',c.slug)) from public.authoring_offer_courses r join public.authoring_publications p on p.item_id=r.course_id and p.revision=r.course_revision join public.courses c on c.id=p.program_id where r.offer_id=o.id)) order by o.created_at desc),'[]')
 from public.authoring_offers o where o.active and ('public'=any(o.visibility) or 'private'=any(o.visibility) and o.private_token=p_token or 'students'=any(o.visibility) and authoring_private.has_enrollment() or authoring_private.active_staff())
$$;
create function authoring_private.operations(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare target uuid;student uuid;refs jsonb;r jsonb;o public.authoring_offers;e public.authoring_enrollments;expected integer;note text;vis text[];begin
 if auth.uid() is null then raise exception 'Login necessário' using errcode='42501';end if;
 perform authoring_private.request_object(p_data,array['id','expectedRevision','title','description','visibility','active','accessDays','graceDays','courses','studentId','token','note','staffId','enabled']);
 if p_action='read' then return jsonb_build_object('canPublish',authoring_private.can_publish_content(),'canConfirm',authoring_private.can_confirm_payment(),'principal',authoring_private.principal(),
  'offers',case when authoring_private.can_publish_content() or authoring_private.can_confirm_payment() then coalesce((select jsonb_agg(to_jsonb(x)) from (select o.*, (select jsonb_agg(jsonb_build_object('id',r.course_id,'revision',r.course_revision)) from public.authoring_offer_courses r where r.offer_id=o.id) courses from public.authoring_offers o order by o.created_at desc) x),'[]') else '[]'::jsonb end,
  'enrollments',coalesce((select jsonb_agg(to_jsonb(x)) from (select e.id,e.student_id,e.offer_id,e.offer_revision,e.state,e.payment_state,e.granted_at,e.expires_at,e.regularize_until,e.grant_reason,e.course_refs,authoring_private.enrollment_live(e.id) live,p.full_name student_name,o.title offer_title from public.authoring_enrollments e join public.profiles p on p.id=e.student_id join public.authoring_offers o on o.id=e.offer_id where e.student_id=auth.uid() or authoring_private.can_confirm_payment() order by e.created_at desc limit 200) x),'[]'),
  'students',case when authoring_private.can_confirm_payment() then coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name)) from public.profiles p),'[]') else '[]'::jsonb end,
  'paymentStaff',case when authoring_private.principal() then coalesce((select jsonb_agg(jsonb_build_object('id',s.user_id,'name',p.full_name,'enabled',a.staff_id is not null)) from public.staff_profiles s join public.profiles p on p.id=s.user_id left join public.authoring_payment_access a on a.staff_id=s.user_id where s.active),'[]') else '[]'::jsonb end);end if;
 if p_action='payment_access' then
  if not authoring_private.principal() then raise exception 'Principal necessário' using errcode='42501';end if;
  target:=(p_data->>'staffId')::uuid;
  if not exists(select 1 from public.staff_profiles where user_id=target and active) or jsonb_typeof(p_data->'enabled') is distinct from 'boolean' then raise exception 'Staff inválida' using errcode='22023';end if;
  if (p_data->>'enabled')::boolean then insert into public.authoring_payment_access(staff_id,granted_by) values(target,auth.uid()) on conflict(staff_id) do update set granted_by=excluded.granted_by,created_at=now();else delete from public.authoring_payment_access where staff_id=target;end if;
 elsif p_action='offer_save' then
  if not authoring_private.can_publish_content() then raise exception 'Publicação não autorizada' using errcode='42501';end if;
  target:=(p_data->>'id')::uuid;expected:=coalesce((p_data->>'expectedRevision')::integer,0);
  if target is null or length(btrim(coalesce(p_data->>'title',''))) not between 1 and 150 or length(coalesce(p_data->>'description',''))>10000 or jsonb_typeof(p_data->'courses') is distinct from 'array' or jsonb_array_length(p_data->'courses') not between 1 and 30 or jsonb_typeof(p_data->'visibility') is distinct from 'array' then raise exception 'Complete a oferta e os cursos' using errcode='22023';end if;
  select array_agg(distinct x) into vis from jsonb_array_elements_text(p_data->'visibility') x;
  if coalesce(cardinality(vis),0) not between 1 and 4 or not vis<@array['public','private','staff','students']::text[] then raise exception 'Visibilidade inválida' using errcode='22023';end if;
  for r in select value from jsonb_array_elements(p_data->'courses') loop
   perform authoring_private.request_object(r,array['id','revision']);
   if not exists(select 1 from public.authoring_publications where item_id=(r->>'id')::uuid and revision=(r->>'revision')::integer and kind='course') then raise exception 'Vincule somente cursos publicados' using errcode='22023';end if;
  end loop;
  if (select count(distinct x->>'id') from jsonb_array_elements(p_data->'courses') x)<>jsonb_array_length(p_data->'courses') then raise exception 'Curso repetido' using errcode='22023';end if;
  select * into o from public.authoring_offers where id=target for update;
  if found then
   if expected<>o.revision then raise exception 'Version conflict' using errcode='40001';end if;
   update public.authoring_offers set revision=revision+1,title=btrim(p_data->>'title'),description=coalesce(p_data->>'description',''),visibility=vis,active=coalesce((p_data->>'active')::boolean,true),access_days=coalesce((p_data->>'accessDays')::integer,0),grace_days=coalesce((p_data->>'graceDays')::integer,7),updated_at=now() where id=target;
   delete from public.authoring_offer_courses where offer_id=target;
  else
   if expected<>0 then raise exception 'Version conflict' using errcode='40001';end if;
   insert into public.authoring_offers(id,title,description,visibility,active,access_days,grace_days,created_by) values(target,btrim(p_data->>'title'),coalesce(p_data->>'description',''),vis,coalesce((p_data->>'active')::boolean,true),coalesce((p_data->>'accessDays')::integer,0),coalesce((p_data->>'graceDays')::integer,7),auth.uid());
  end if;
  for r in select value from jsonb_array_elements(p_data->'courses') loop insert into public.authoring_offer_courses values(target,(r->>'id')::uuid,(r->>'revision')::integer);end loop;
 elsif p_action='request' then
  select * into o from public.authoring_offers where id=(p_data->>'id')::uuid and active for update;
  if not found then raise exception 'Oferta indisponível' using errcode='22023';end if;
  student:=coalesce((p_data->>'studentId')::uuid,auth.uid());
  if student<>auth.uid() and not authoring_private.can_confirm_payment() then raise exception 'Matrícula não autorizada' using errcode='42501';end if;
  if student=auth.uid() and not authoring_private.can_confirm_payment() and not coalesce(('public'=any(o.visibility) or 'private'=any(o.visibility) and o.private_token=(p_data->>'token')::uuid or 'students'=any(o.visibility) and authoring_private.has_enrollment()),false) then raise exception 'Oferta indisponível' using errcode='42501';end if;
  if not exists(select 1 from public.profiles where id=student) then raise exception 'Pessoa indisponível' using errcode='22023';end if;
  select * into e from public.authoring_enrollments where student_id=student and offer_id=o.id and (state='pending' or authoring_private.enrollment_live(id)) order by created_at desc limit 1;
  if found then return jsonb_build_object('id',e.id,'state',e.state);end if;
  select jsonb_agg(jsonb_build_object('id',course_id,'revision',course_revision)) into refs from public.authoring_offer_courses where offer_id=o.id;
  if refs is null then raise exception 'Oferta sem cursos' using errcode='22023';end if;
  target:=gen_random_uuid();insert into public.authoring_enrollments(id,student_id,offer_id,offer_revision,course_refs,access_days,grace_days,created_by) values(target,student,o.id,o.revision,refs,o.access_days,o.grace_days,auth.uid());
 elsif p_action in ('confirm','override','reject','suspend','cancel') then
  if p_action='override' and not authoring_private.principal() or p_action<>'override' and not authoring_private.can_confirm_payment() then raise exception 'Conferência não autorizada' using errcode='42501';end if;
  target:=(p_data->>'id')::uuid;note:=btrim(coalesce(p_data->>'note',''));
  if length(note)>3000 or p_action in ('override','reject','suspend','cancel') and length(note)=0 then raise exception 'Informe o motivo' using errcode='22023';end if;
  select * into e from public.authoring_enrollments where id=target for update;
  if not found or e.state='cancelled' then raise exception 'Matrícula indisponível' using errcode='22023';end if;
  if p_action in ('confirm','override') then
   update public.authoring_enrollments set state='active',payment_state=case when p_action='confirm' then 'confirmed' else payment_state end,granted_by=coalesce(granted_by,auth.uid()),grant_reason=case when p_action='override' then note else grant_reason end,granted_at=coalesce(granted_at,now()),expires_at=case when access_days=0 then null when expires_at is null or expires_at<=now() then now()+make_interval(days=>access_days) else expires_at end,regularize_until=null,updated_at=now() where id=target;
   for r in select value from jsonb_array_elements(e.course_refs) loop insert into public.authoring_entitlements values(target,(r->>'id')::uuid,(r->>'revision')::integer) on conflict do nothing;end loop;
  elsif p_action='reject' then update public.authoring_enrollments set payment_state='rejected',state=case when granted_at is null then 'pending' else 'regularizing' end,regularize_until=case when granted_at is not null then now()+make_interval(days=>grace_days) end,updated_at=now() where id=target;
  else update public.authoring_enrollments set state=case when p_action='suspend' then 'suspended' else 'cancelled' end,updated_at=now() where id=target;end if;
 else raise exception 'Unknown operation' using errcode='22023';end if;
 insert into public.authoring_operations_audit(actor_id,action,entity_id,details) values(auth.uid(),p_action,target,p_data);
 return jsonb_build_object('id',target,'saved',true);
end$$;












-- Integrate published courses with the existing learning records.
create function authoring_private.revision_granted(p_student uuid,p_lesson uuid,p_revision integer) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id join public.authoring_publication_lessons l on l.course_id=g.course_id and l.course_revision=g.course_revision where e.student_id=p_student and l.lesson_id=p_lesson and authoring_private.enrollment_live(e.id) and (l.lesson_revision is not distinct from p_revision or exists(select 1 from public.lesson_assignments a where a.student_id=p_student and a.episode_id=p_lesson and a.authoring_revision is not distinct from p_revision)))
$$;
create function authoring_private.answers_valid(p_doc jsonb,p_answers jsonb,p_complete boolean,p_attempt uuid default null) returns void language plpgsql stable security definer set search_path='' as $$
#variable_conflict use_column
declare k text;a jsonb;b jsonb;d jsonb;items jsonb;v jsonb;i integer;ready boolean;words integer;begin
 if jsonb_typeof(p_answers) is distinct from 'object' or octet_length(p_answers::text)>524288 then raise exception 'Respostas inválidas' using errcode='22023';end if;
 for k,a in select key,value from jsonb_each(p_answers) loop
  if not exists(select 1 from jsonb_array_elements(p_doc->'blocks') b where b->>'id'=k) then raise exception 'Bloco desconhecido' using errcode='22023';end if;
  perform authoring_private.request_object(a,array['completed','values','choices','ratings','text']);
  if a?'completed' and jsonb_typeof(a->'completed')<>'boolean' or a?'text' and (jsonb_typeof(a->'text')<>'string' or length(a->>'text')>30000) then raise exception 'Resposta inválida' using errcode='22023';end if;
  for k in select unnest(array['values','choices','ratings']) loop
   if a?k then
    if jsonb_typeof(a->k)<>'array' or jsonb_array_length(a->k)>500 then raise exception 'Respostas inválidas' using errcode='22023';end if;
    for v in select value from jsonb_array_elements(a->k) loop
     if k='values' and (jsonb_typeof(v)<>'string' or length(v#>>'{}')>10000) or k<>'values' and (jsonb_typeof(v)<>'number' or v::text!~'^-?[0-9]{1,3}$' or k='choices' and (v#>>'{}')::integer < -1 or k='ratings' and (v#>>'{}')::integer<0) or k='ratings' and (v#>>'{}')::integer>3 then raise exception 'Resposta inválida' using errcode='22023';end if;
    end loop;
   end if;
  end loop;
 end loop;
 if not p_complete then return;end if;
 for b in select value from jsonb_array_elements(p_doc->'blocks') loop
  a:=coalesce(p_answers->(b->>'id'),'{}');d:=b->'data';items:=coalesce(d->'items','[]');ready:=false;
  case b->>'type'
   when 'translation','practice_gap','dictation' then ready:=jsonb_array_length(coalesce(a->'values','[]'))=jsonb_array_length(items) and not exists(select 1 from jsonb_array_elements_text(coalesce(a->'values','[]')) x where length(btrim(x))=0);
   when 'substitution','rehearsal' then ready:=(select count(*) from jsonb_array_elements_text(coalesce(a->'values','[]')) x where length(btrim(x))>0)>=greatest(coalesce(nullif((d->>'minimumResponses')::integer,0),2),jsonb_array_length(coalesce(d->'prompts','[]')));
   when 'practice_choice' then
    ready:=jsonb_array_length(coalesce(a->'choices','[]'))=jsonb_array_length(items);
    for i in 0..jsonb_array_length(items)-1 loop if coalesce((a->'choices'->>i)::integer,-1)<0 or coalesce((a->'choices'->>i)::integer,999)>=jsonb_array_length(items->i->'options') then ready:=false;end if;end loop;
   when 'reading' then ready:=(a->>'completed')::boolean is true and jsonb_array_length(coalesce(a->'values','[]'))>=jsonb_array_length(coalesce(d->'questions','[]')) and not exists(select 1 from jsonb_array_elements_text(coalesce(a->'values','[]')) with ordinality x(value,n) where n<=jsonb_array_length(coalesce(d->'questions','[]')) and length(btrim(value))=0);
   when 'production','transfer' then
    words:=case when length(btrim(coalesce(a->>'text','')))=0 then 0 else cardinality(regexp_split_to_array(btrim(a->>'text'),'\s+')) end;
    ready:=coalesce((d->>'allowText')::boolean,true) and words>=greatest(coalesce((d->>'minimumWords')::integer,1),1) and (coalesce((d->>'maximumWords')::integer,0)=0 or words<=(d->>'maximumWords')::integer);
    if not ready and (d->>'allowAudio')::boolean is true then ready:=exists(select 1 from public.lesson_submission_files where attempt_id=p_attempt and activity_key=b->>'id' and mime_type like 'audio/%');end if;
   when 'feedback' then ready:=length(btrim(coalesce(a->>'text','')))>0 or jsonb_array_length(coalesce(d->'questions','[]'))>0 and jsonb_array_length(coalesce(a->'values','[]'))>=jsonb_array_length(d->'questions') and not exists(select 1 from jsonb_array_elements_text(coalesce(a->'values','[]')) x where length(btrim(x))=0);
   else ready:=(a->>'completed')::boolean is true;
  end case;
  if not coalesce(ready,false) then raise exception 'Conclua % antes de enviar',b->>'title' using errcode='22023';end if;
 end loop;
end$$;
create function authoring_private.learning(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare target uuid;course uuid;rev integer;cr integer;doc jsonb;result jsonb;p public.authoring_publications;l public.authoring_publication_lessons;asgn public.lesson_assignments;attempt public.lesson_attempts;teacher uuid;answers jsonb;staff boolean:=authoring_private.active_staff();begin
 perform authoring_private.request_object(p_data,array['id','revision','courseId','courseRevision','assignmentId','attemptId','answers','programId']);
 if auth.uid() is null then raise exception 'Login necessário' using errcode='42501';end if;
 if p_action='dashboard' then
  result:='[]'::jsonb;
  for target in select distinct g.course_id from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id where e.student_id=auth.uid() and authoring_private.enrollment_live(e.id) loop result:=result||jsonb_build_array(authoring_private.learning('course',jsonb_build_object('id',target)));end loop;
  return jsonb_build_object('programIds',authoring_private.learning('programs','{}'),'courses',result);
 end if;
 if p_action='programs' then return coalesce((select jsonb_agg(distinct program) from (
  select p.program_id program from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id join public.authoring_publications p on p.item_id=g.course_id and p.revision=g.course_revision where e.student_id=auth.uid() and authoring_private.enrollment_live(e.id)
  union select s.course_id from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id join public.authoring_publication_lessons l on l.course_id=g.course_id and l.course_revision=g.course_revision join public.episodes ep on ep.id=l.lesson_id join public.series s on s.id=ep.series_id where e.student_id=auth.uid() and authoring_private.enrollment_live(e.id)) x),'[]');end if;
 if p_action in ('catalog','course') then
  if not app_private.learning_can_browse() then raise exception 'Matrícula liberada necessária para catálogo interno' using errcode='42501';end if;
  if p_action='catalog' then return coalesce((select jsonb_agg(jsonb_build_object('id',p.item_id,'revision',p.revision,'programId',p.program_id,'programSlug',c.slug,'title',p.title,'description',p.description,'level',p.level,'minutes',p.minutes,'category',p.category,'coverUrl',p.cover_url,'lessonCount',(select count(*) from public.authoring_publication_lessons lc where lc.course_id=p.item_id and lc.course_revision=p.revision),'owned',staff or exists(select 1 from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id where e.student_id=auth.uid() and g.course_id=p.item_id and authoring_private.enrollment_live(e.id))) order by p.published_at desc) from public.authoring_items h join public.authoring_publications p on p.item_id=h.id and p.revision=h.published_revision join public.courses c on c.id=p.program_id where p.kind='course' and (p_data->>'programId' is null or p.program_id=(p_data->>'programId')::uuid)),'[]');end if;
  target:=(p_data->>'id')::uuid;
  -- The student's contracted edition wins over the latest catalog edition.
  select g.course_revision into cr from public.authoring_enrollments e join public.authoring_entitlements g on g.enrollment_id=e.id where e.student_id=auth.uid() and g.course_id=target and authoring_private.enrollment_live(e.id) order by e.granted_at limit 1;
  select p1.* into p from public.authoring_publications p1 join public.authoring_items h on h.id=p1.item_id where p1.item_id=target and p1.kind='course' and p1.revision=coalesce(cr,h.published_revision);
  if not found then return null;end if;
  select r.document into doc from public.authoring_revisions r where r.item_id=p.item_id and r.revision=p.revision;
  return jsonb_build_object('id',p.item_id,'revision',p.revision,'programId',p.program_id,'programSlug',(select slug from public.courses where id=p.program_id),'title',p.title,'description',p.description,'level',p.level,'minutes',p.minutes,'category',p.category,'coverUrl',p.cover_url,'lessonCount',(select count(*) from public.authoring_publication_lessons lc where lc.course_id=p.item_id and lc.course_revision=p.revision),'owned',staff or cr is not null,'document',doc,
  'lessons',coalesce((select jsonb_agg(jsonb_build_object('id',l.lesson_id,'revision',l.lesson_revision,'moduleId',l.module_id,'position',l.position,'title',coalesce(lp.title,ep.title),'level',coalesce(lp.level,ep.level),'source',l.source,'code',ep.code) order by l.position) from public.authoring_publication_lessons l join public.episodes ep on ep.id=l.lesson_id left join public.authoring_publications lp on lp.item_id=l.lesson_id and lp.revision=l.lesson_revision where l.course_id=p.item_id and l.course_revision=p.revision),'[]'));
 end if;
 if p_action='review' then
  select * into attempt from public.lesson_attempts where id=(p_data->>'attemptId')::uuid;
  if not staff or not app_private.can_review_attempt(attempt.id,auth.uid()) then raise exception 'Correção não autorizada' using errcode='42501';end if;
  select r.document into doc from public.authoring_revisions r where r.item_id=attempt.episode_id and r.revision=attempt.authoring_revision;
  return jsonb_build_object('document',doc,'revision',attempt.authoring_revision);
 end if;
 if p_action in ('save','submit') then
  select * into attempt from public.lesson_attempts where id=(p_data->>'attemptId')::uuid and student_id=auth.uid() for update;
  if not found or attempt.authoring_revision is null or attempt.status not in ('draft','revision_requested') or not authoring_private.revision_granted(auth.uid(),attempt.episode_id,attempt.authoring_revision) then raise exception 'Atividade não disponível para edição' using errcode='42501';end if;
  select document into doc from public.authoring_revisions where item_id=attempt.episode_id and revision=attempt.authoring_revision;
  answers:=p_data->'answers';perform authoring_private.answers_valid(doc,answers,p_action='submit',attempt.id);
  insert into public.lesson_responses(attempt_id,activity_key,field_key,response) values(attempt.id,'authored','portfolio',jsonb_build_object('value',answers)) on conflict(attempt_id,activity_key,field_key) do update set response=excluded.response,updated_at=now();
  if p_action='submit' then perform public.submit_lesson_attempt(attempt.id);end if;
  return jsonb_build_object('saved',true,'status',case when p_action='submit' then 'submitted' else attempt.status end);
 end if;
 if p_action='preview' then
  if not staff then raise exception 'Prévia reservada à equipe' using errcode='42501';end if;
  target:=(p_data->>'id')::uuid;select coalesce((p_data->>'revision')::integer,h.current_revision) into rev from public.authoring_items h where h.id=target and h.kind='lesson';
  select document into doc from public.authoring_revisions where item_id=target and revision=rev;
  if doc is null then return null;end if;
 elsif p_action in ('player','start') then
  if p_data?'assignmentId' then select * into asgn from public.lesson_assignments where id=(p_data->>'assignmentId')::uuid and student_id=auth.uid();if not found then raise exception 'Atividade indisponível' using errcode='42501';end if;target:=asgn.episode_id;rev:=asgn.authoring_revision;course:=asgn.authoring_course_id;cr:=asgn.authoring_course_revision;
  else
   target:=(p_data->>'id')::uuid;course:=(p_data->>'courseId')::uuid;
   if course is not null then
    select l1.* into l from public.authoring_publication_lessons l1 join public.authoring_entitlements g on g.course_id=l1.course_id and g.course_revision=l1.course_revision join public.authoring_enrollments e on e.id=g.enrollment_id where l1.lesson_id=target and l1.course_id=course and e.student_id=auth.uid() and authoring_private.enrollment_live(e.id) order by e.granted_at limit 1;
   else
    select l1.* into l from public.authoring_publication_lessons l1 join public.authoring_entitlements g on g.course_id=l1.course_id and g.course_revision=l1.course_revision join public.authoring_enrollments e on e.id=g.enrollment_id where l1.lesson_id=target and e.student_id=auth.uid() and authoring_private.enrollment_live(e.id) order by e.granted_at limit 1;
   end if;
   if l.lesson_id is not null then rev:=l.lesson_revision;course:=l.course_id;cr:=l.course_revision;
   elsif staff and p_action='player' then
    if course is not null then
     select l1.* into l from public.authoring_publication_lessons l1 join public.authoring_items h on h.id=l1.course_id where l1.lesson_id=target and l1.course_id=course and l1.course_revision=coalesce((p_data->>'courseRevision')::integer,h.published_revision);
     if not found then raise exception 'Aula ausente desta versão do curso' using errcode='22023';end if;rev:=l.lesson_revision;cr:=l.course_revision;
    else select published_revision into rev from public.authoring_items where id=target and kind='lesson';end if;
   else raise exception 'Esta aula precisa estar em um curso contratado e liberado' using errcode='42501';end if;
   select * into asgn from public.lesson_assignments where episode_id=target and student_id=auth.uid();
   if found and asgn.authoring_revision is not null then rev:=asgn.authoring_revision;course:=asgn.authoring_course_id;cr:=asgn.authoring_course_revision;end if;
  end if;
  if not staff and not authoring_private.revision_granted(auth.uid(),target,rev) then raise exception 'Acesso suspenso ou versão não contratada' using errcode='42501';end if;
  if p_action='start' then
   if not authoring_private.revision_granted(auth.uid(),target,rev) then raise exception 'Matrícula liberada necessária para iniciar' using errcode='42501';end if;
   perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||target::text,0));
   if asgn.id is null then
    select staff_id into teacher from public.staff_student_assignments where student_id=auth.uid() and active limit 1;
    if not exists(select 1 from public.teacher_profiles t join public.staff_profiles s on s.user_id=t.user_id where t.user_id=teacher and t.active and s.active) then teacher:=null;end if;
    insert into public.lesson_assignments(episode_id,student_id,reviewer_mode,teacher_id,authoring_revision,authoring_course_id,authoring_course_revision) values(target,auth.uid(),case when teacher is null then 'pool' else 'individual' end,teacher,rev,course,cr) on conflict(student_id,episode_id) do nothing returning * into asgn;
    if asgn.id is null then select * into asgn from public.lesson_assignments where episode_id=target and student_id=auth.uid();end if;
   end if;
   if rev is null then return jsonb_build_object('assignmentId',asgn.id,'legacy',true);end if;
   select * into attempt from public.lesson_attempts where assignment_id=asgn.id order by created_at desc limit 1;
   if not found then
    select * into p from public.authoring_publications where item_id=target and revision=asgn.authoring_revision;
    insert into public.lesson_attempts(assignment_id,student_id,episode_id,assessment_schema_id,authoring_revision,status) values(asgn.id,auth.uid(),target,p.assessment_schema_id,asgn.authoring_revision,'draft') returning * into attempt;
   end if;
  end if;
  if rev is null then return null;end if;
  select document into doc from public.authoring_revisions where item_id=target and revision=rev;
 else raise exception 'Unknown learning action' using errcode='22023';end if;
 if doc is null then return null;end if;
 if asgn.id is not null and attempt.id is null then select * into attempt from public.lesson_attempts where assignment_id=asgn.id order by created_at desc limit 1;end if;
 select response->'value' into answers from public.lesson_responses where attempt_id=attempt.id and activity_key='authored' and field_key='portfolio';
 result:=jsonb_build_object('id',target,'revision',rev,'document',doc,'programSlug',(select c.slug from public.authoring_items h join public.courses c on c.id=h.program_id where h.id=target),'staff',staff,'canStudy',p_action<>'preview' and authoring_private.revision_granted(auth.uid(),target,rev),'courseId',course,'courseRevision',cr,
 'assignment',case when asgn.id is not null then jsonb_build_object('id',asgn.id,'dueAt',asgn.due_at) end,'attempt',case when attempt.id is not null then jsonb_build_object('id',attempt.id,'status',attempt.status,'studentId',attempt.student_id) end,'answers',coalesce(answers,'{}'),
 'files',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'activity_key',f.activity_key,'storage_path',f.storage_path,'mime_type',f.mime_type,'bytes',f.bytes)) from public.lesson_submission_files f where f.attempt_id=attempt.id),'[]'),
 'reviews',coalesce((select jsonb_agg(jsonb_build_object('feedback',r.feedback,'outcome',r.outcome,'created_at',r.created_at,'rubric_scores',coalesce(r.authoring_raw_scores,r.rubric_scores)) order by r.created_at) from public.lesson_reviews r where r.attempt_id=attempt.id),'[]'),
 'cumulative','[]'::jsonb);
 if course is not null and (staff or authoring_private.revision_granted(auth.uid(),target,rev)) then
  select coalesce(jsonb_agg(x.term),'[]') into answers from (select distinct on(lower(v->>'term')) v term from public.authoring_publication_lessons l join public.authoring_revisions r on r.item_id=l.lesson_id and r.revision=l.lesson_revision cross join lateral jsonb_array_elements(r.document->'blocks') b cross join lateral jsonb_array_elements(coalesce(b->'data'->'items','[]')) v where l.course_id=course and l.course_revision=cr and l.position<(select position from public.authoring_publication_lessons where course_id=course and course_revision=cr and lesson_id=target) and b->>'type'='vocabulary' order by lower(v->>'term') limit 200) x;
  result:=jsonb_set(result,'{cumulative}',answers);
 end if;return result;
end$$;

create function authoring_private.assignment_guard() returns trigger language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare l public.authoring_publication_lessons;begin
 if tg_op='UPDATE' then
  if new.authoring_revision is distinct from old.authoring_revision or new.authoring_course_id is distinct from old.authoring_course_id or new.authoring_course_revision is distinct from old.authoring_course_revision or (old.authoring_course_id is not null or old.authoring_revision is not null) and (new.episode_id<>old.episode_id or new.student_id<>old.student_id) then raise exception 'A versão da atividade é imutável' using errcode='42501';end if;return new;
 end if;
 if exists(select 1 from public.authoring_items where id=new.episode_id) or new.authoring_course_id is not null then
  select l1.* into l from public.authoring_publication_lessons l1 join public.authoring_entitlements g on g.course_id=l1.course_id and g.course_revision=l1.course_revision join public.authoring_enrollments e on e.id=g.enrollment_id where l1.lesson_id=new.episode_id and e.student_id=new.student_id and authoring_private.enrollment_live(e.id) and (new.authoring_course_id is null or l1.course_id=new.authoring_course_id) and (new.authoring_course_revision is null or l1.course_revision=new.authoring_course_revision) and (new.authoring_revision is null or l1.lesson_revision=new.authoring_revision) order by e.granted_at limit 1;
  if l.lesson_id is null then raise exception 'Oferta liberada necessária para atribuir esta aula' using errcode='42501';end if;
  new.authoring_revision:=l.lesson_revision;new.authoring_course_id:=l.course_id;new.authoring_course_revision:=l.course_revision;
 end if;return new;
end$$;
create trigger authoring_assignment_guard before insert or update on public.lesson_assignments for each row execute function authoring_private.assignment_guard();
create function authoring_private.attempt_guard() returns trigger language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare a public.lesson_assignments;schema_id uuid;doc jsonb;answers jsonb;begin
 select * into a from public.lesson_assignments where id=new.assignment_id;
 if a.authoring_course_id is null and a.authoring_revision is null and new.authoring_revision is null then return new;end if;
 if new.student_id<>a.student_id or new.episode_id<>a.episode_id or tg_op='UPDATE' and (new.assignment_id<>old.assignment_id or new.authoring_revision is distinct from old.authoring_revision or new.assessment_schema_id is distinct from old.assessment_schema_id) then raise exception 'Identidade da atividade inválida' using errcode='42501';end if;
 if tg_op='INSERT' then
  if new.status<>'draft' or new.claimed_by is not null or new.claimed_at is not null or new.finalized_at is not null or new.submitted_at is not null then raise exception 'Inicie a atividade em rascunho' using errcode='42501';end if;
  if not authoring_private.revision_granted(a.student_id,a.episode_id,a.authoring_revision) then raise exception 'Acesso indisponível' using errcode='42501';end if;
  if new.authoring_revision is not null and new.authoring_revision is distinct from a.authoring_revision then raise exception 'Versão incompatível' using errcode='42501';end if;
  new.authoring_revision:=a.authoring_revision;
  if a.authoring_revision is not null then select assessment_schema_id into schema_id from public.authoring_publications where item_id=a.episode_id and revision=a.authoring_revision;new.assessment_schema_id:=schema_id;end if;
 elsif new.status in ('claimed','finalized','revision_requested') and old.status<>new.status then
  if not authoring_private.active_staff() or not app_private.can_review_attempt(new.id,auth.uid()) then raise exception 'Professor ativo necessário para corrigir' using errcode='42501';end if;
 elsif new.status='submitted' and old.status<>new.status then
  if not authoring_private.revision_granted(a.student_id,a.episode_id,a.authoring_revision) then raise exception 'Acesso suspenso' using errcode='42501';end if;
  if a.authoring_revision is not null then
   select document into doc from public.authoring_revisions where item_id=a.episode_id and revision=a.authoring_revision;
   select response->'value' into answers from public.lesson_responses where attempt_id=new.id and activity_key='authored' and field_key='portfolio';
   perform authoring_private.answers_valid(doc,coalesce(answers,'{}'),true,new.id);
  end if;
 end if;return new;
end$$;
create trigger authoring_attempt_guard before insert or update on public.lesson_attempts for each row execute function authoring_private.attempt_guard();
create function authoring_private.evidence_guard() returns trigger language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare a public.lesson_attempts;s public.lesson_assignments;doc jsonb;begin
 select * into a from public.lesson_attempts where id=new.attempt_id;select * into s from public.lesson_assignments where id=a.assignment_id;
 if s.authoring_course_id is null and a.authoring_revision is null then return new;end if;
 if a.student_id<>auth.uid() or a.status not in ('draft','revision_requested') or not authoring_private.revision_granted(a.student_id,a.episode_id,a.authoring_revision) then raise exception 'Evidência não autorizada' using errcode='42501';end if;
 if a.authoring_revision is not null then
  select document into doc from public.authoring_revisions where item_id=a.episode_id and revision=a.authoring_revision;
  if tg_table_name='lesson_responses' then
   if new.activity_key<>'authored' or new.field_key<>'portfolio' then raise exception 'Use o portfólio da aula' using errcode='22023';end if;
   perform authoring_private.request_object(new.response,array['value']);perform authoring_private.answers_valid(doc,new.response->'value',false,a.id);
  else
   if new.storage_path not like a.student_id::text||'/'||a.id::text||'/%' or new.mime_type not in ('audio/webm','audio/mp4','audio/mpeg','audio/wav') or new.bytes not between 1 and 52428800 or not exists(select 1 from jsonb_array_elements(doc->'blocks') b where b->>'id'=new.activity_key and b->>'type' in ('production','transfer') and (b->'data'->>'allowAudio')::boolean is true) then raise exception 'Anexo inválido para este bloco' using errcode='22023';end if;
  end if;
 end if;return new;
end$$;
create trigger authoring_response_guard before insert or update on public.lesson_responses for each row execute function authoring_private.evidence_guard();
create trigger authoring_file_guard before insert or update on public.lesson_submission_files for each row execute function authoring_private.evidence_guard();
create function authoring_private.review_guard() returns trigger language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare a public.lesson_attempts;schema jsonb;c jsonb;scores jsonb:='{}';v numeric;begin
 select * into a from public.lesson_attempts where id=new.attempt_id;
 if a.authoring_revision is null then return new;end if;
 if not authoring_private.active_staff() or new.teacher_id<>auth.uid() or not app_private.can_review_attempt(a.id,auth.uid()) then raise exception 'Correção não autorizada' using errcode='42501';end if;
 select definition into schema from public.lesson_assessment_schemas where id=a.assessment_schema_id;
 if jsonb_typeof(new.rubric_scores) is distinct from 'object' or exists(select 1 from jsonb_object_keys(new.rubric_scores) k where not exists(select 1 from jsonb_array_elements(schema->'criteria') c where c->>'key'=k)) then raise exception 'Rubrica incompatível com a versão da aula' using errcode='22023';end if;
 for c in select value from jsonb_array_elements(schema->'criteria') loop
  if new.outcome='finalized' and not new.rubric_scores?(c->>'key') then raise exception 'Avalie todos os critérios' using errcode='22023';end if;
  if new.rubric_scores?(c->>'key') then
   if jsonb_typeof(new.rubric_scores->(c->>'key'))<>'number' then raise exception 'Nota inválida' using errcode='22023';end if;
   v:=(new.rubric_scores->>(c->>'key'))::numeric;
   if v<0 or v>coalesce((c->>'maximum')::integer,4) or v<>trunc(v) then raise exception 'Nota fora da escala' using errcode='22023';end if;
   scores:=scores||jsonb_build_object(c->>'key',round(4*v/coalesce((c->>'maximum')::integer,4),4));
  end if;
 end loop;new.authoring_raw_scores:=new.rubric_scores;new.rubric_scores:=scores;return new;
end$$;
create trigger authoring_review_guard before insert on public.lesson_reviews for each row execute function authoring_private.review_guard();
create function authoring_private.work_guard() returns trigger language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare a public.lesson_assignments;begin
 select * into a from public.lesson_assignments where id=new.assignment_id;
 if a.authoring_course_id is not null and (new.student_id<>auth.uid() or new.student_id<>a.student_id or not authoring_private.revision_granted(new.student_id,a.episode_id,a.authoring_revision)) then raise exception 'Tempo de estudo sem acesso liberado' using errcode='42501';end if;return new;
end$$;
create trigger authoring_work_guard before insert or update on public.stark02_work_sessions for each row execute function authoring_private.work_guard();
create function authoring_private.storage_allowed(p_path text,p_write boolean) returns boolean language plpgsql stable security definer set search_path='' as $$
declare a public.lesson_attempts;s public.lesson_assignments;part text:=split_part(p_path,'/',2);begin
 if part!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return true;end if;
 select * into a from public.lesson_attempts where id=part::uuid;select * into s from public.lesson_assignments where id=a.assignment_id;
 if s.authoring_course_id is null and a.authoring_revision is null then return true;end if;
 if a.student_id=auth.uid() then return authoring_private.revision_granted(auth.uid(),a.episode_id,a.authoring_revision) and (not p_write or a.status in ('draft','revision_requested'));end if;
 return not p_write and authoring_private.active_staff() and app_private.can_review_attempt(a.id,auth.uid());
end$$;
create policy authoring_submission_scope on storage.objects as restrictive for all to authenticated using(bucket_id<>'lesson-submissions' or authoring_private.storage_allowed(name,false)) with check(bucket_id<>'lesson-submissions' or authoring_private.storage_allowed(name,true));
alter policy learning_agro_media on public.agro_course_media using(exists(select 1 from public.courses c where c.slug='agroenglish' and app_private.learning_can_read_course(c.id)) or exists(select 1 from public.episodes e where e.code=agro_course_media.episode_code and app_private.learning_can_read_episode(e.id)));
create or replace function app_private.credit_finalized_lesson_attempt() returns trigger language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare planned integer;begin
 if new.status='finalized' and old.status is distinct from 'finalized' then
  if not exists(select 1 from public.lesson_assignments a where a.id=new.assignment_id and a.student_id=new.student_id and a.episode_id=new.episode_id) then raise exception 'Assignment mismatch';end if;
  if new.authoring_revision is not null then select minutes into planned from public.authoring_publications where item_id=new.episode_id and revision=new.authoring_revision;else select minutes into planned from public.episodes where id=new.episode_id;end if;
  if planned is null or planned<=0 then raise exception 'Lesson duration required';end if;
  insert into public.lesson_completion_credits(student_id,episode_id,attempt_id,minutes) values(new.student_id,new.episode_id,new.id,planned) on conflict(student_id,episode_id) do nothing;
 end if;return new;
end$$;

-- Canonical authors do not appear again as legacy lessons.
create or replace function authoring_private.catalog(p_kind text,p_search text,p_offset integer,p_limit integer) returns jsonb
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
  select count(*) into total from public.episodes e where not exists(select 1 from public.authoring_items h where h.id=e.id) and (p_search='' or (e.title||' '||e.code) ilike '%'||p_search||'%');
  select coalesce(jsonb_agg(x.doc order by x.code),'[]'::jsonb) into items from (
   select e.code,jsonb_build_object('id',e.id,'kind','existing','title',e.title,'level',e.level,'code',e.code,
    'state',e.status,'programId',s.course_id,'programTitle',c.title,'revision',null,'ownerLabel',null,'template',null,'updatedAt',e.updated_at) doc
   from public.episodes e join public.series s on s.id=e.series_id join public.courses c on c.id=s.course_id
   where not exists(select 1 from public.authoring_items h where h.id=e.id) and (p_search='' or (e.title||' '||e.code) ilike '%'||p_search||'%') order by e.code limit p_limit offset p_offset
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
    'lessons',(select count(*) from public.authoring_items where kind='lesson'),'existing',(select count(*) from public.episodes e where not exists(select 1 from public.authoring_items h where h.id=e.id))),
  'programs',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'slug',slug) order by title) from public.courses),'[]'::jsonb));
 if authoring_private.principal() then
  result:=result||jsonb_build_object('staff',coalesce((select jsonb_agg(jsonb_build_object('id',s.user_id,'label',coalesce(p.full_name,'Equipe'),
   'hierarchy',s.hierarchy,'canAuthor',coalesce(a.can_author,false),'canReview',coalesce(a.can_review,false),'canPublish',coalesce(a.can_publish,false)) order by p.full_name)
   from public.staff_profiles s left join public.profiles p on p.id=s.user_id left join public.authoring_access a on a.staff_id=s.user_id where s.active),'[]'::jsonb));
 end if;
 return result;
end$$;


CREATE OR REPLACE FUNCTION public.admin_assign_lesson(p_episode uuid, p_student uuid, p_mode text DEFAULT 'pool'::text, p_teacher uuid DEFAULT NULL::uuid, p_group uuid DEFAULT NULL::uuid, p_due timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS lesson_assignments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v public.lesson_assignments; v_course uuid;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and role='admin') then raise exception 'Administrator access required'; end if;
 if p_mode not in ('individual','group','pool') then raise exception 'Invalid assignment mode'; end if;
 if not ((p_mode='individual' and p_teacher is not null and p_group is null) or
 (p_mode='group' and p_teacher is null and p_group is not null) or
 (p_mode='pool' and p_teacher is null and p_group is null)) then raise exception 'Invalid reviewer selection'; end if;
 if p_mode='individual' and not exists(select 1 from public.teacher_profiles where user_id=p_teacher and active) then raise exception 'Teacher is inactive'; end if;
 if p_mode='group' and not exists(select 1 from public.teacher_groups where id=p_group and active) then raise exception 'Group is inactive'; end if;
 select s.course_id into v_course from public.episodes e join public.series s on s.id=e.series_id where e.id=p_episode and e.status='published';
 if v_course is null then raise exception 'Episode is not published'; end if;
 if not exists(select 1 from public.enrollments where student_id=p_student and course_id=v_course) and not authoring_private.student_lesson_granted(p_student,p_episode) then raise exception 'Student is not enrolled in the course'; end if;
 insert into public.lesson_assignments(episode_id,student_id,reviewer_mode,teacher_id,teacher_group_id,due_at)
 values(p_episode,p_student,p_mode,p_teacher,p_group,p_due)
 on conflict(student_id,episode_id) do update set reviewer_mode=excluded.reviewer_mode, teacher_id=excluded.teacher_id,teacher_group_id=excluded.teacher_group_id,due_at=excluded.due_at
 returning * into v;
 return v;
end $function$
;
CREATE OR REPLACE FUNCTION public.supervision_assign_lesson(p_student uuid, p_episode uuid, p_due timestamp with time zone DEFAULT NULL::timestamp with time zone, p_goal uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare course uuid; result uuid; teacher uuid; existing boolean:=false;
begin
 if auth.uid() is null or not app_private.can_supervise_student(p_student,3)
 then raise exception 'Not authorized to assign lessons'; end if;
 select s.course_id into course
 from public.episodes e join public.series s on s.id=e.series_id
 where e.id=p_episode and e.status='published';
 if course is null or not exists(select 1 from public.enrollments en
 where en.student_id=p_student and en.course_id=course) and not authoring_private.student_lesson_granted(p_student,p_episode)
 then raise exception 'Lesson is not published in an enrolled course'; end if;
 if p_due is not null and p_due<=now() then raise exception 'Deadline must be in the future'; end if;
 if p_goal is not null and not exists(select 1 from public.student_learning_goals g
   where g.id=p_goal and g.student_id=p_student)
 then raise exception 'The selected goal does not belong to this student';end if;
 select id into result from public.lesson_assignments where student_id=p_student and episode_id=p_episode;
 existing:=result is not null;
 if not existing then
   select user_id into teacher from public.teacher_profiles
   where user_id=auth.uid() and active;
   if teacher is null then raise exception 'Active teacher credentials required for lesson review';end if;
   insert into public.lesson_assignments(episode_id,student_id,reviewer_mode,teacher_id,teacher_group_id,due_at)
   values(p_episode,p_student,'individual',teacher,null,p_due) returning id into result;
 end if;
 -- Existing assignments are never silently overwritten.
 if p_goal is not null then
  insert into public.student_goal_assignments(goal_id,assignment_id,created_by)
  values(p_goal,result,auth.uid()) on conflict(goal_id,assignment_id) do nothing;
 end if;
 return result;
end $function$
;
CREATE OR REPLACE FUNCTION public.supervision_available_lessons(p_student uuid)
 RETURNS TABLE(episode_id uuid, episode_title text, episode_code text, episode_level text, series_name text, course_title text, assigned_id uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not app_private.can_supervise_student(p_student,3)
 then raise exception 'Not authorized to assign lessons'; end if;
 return query
 select e.id,e.title,e.code,e.level,s.name,c.title,a.id
 from public.courses c
 join public.series s on s.course_id=c.id
 join public.episodes e on e.series_id=s.id and e.status='published'
 left join public.lesson_assignments a on a.episode_id=e.id and a.student_id=p_student
 where authoring_private.student_lesson_granted(p_student,e.id) or (not exists(select 1 from public.authoring_items h where h.id=e.id) and exists(select 1 from public.enrollments en where en.student_id=p_student and en.course_id=c.id))
 order by c.title,s.name,e.code
 limit 1000;
end $function$
;
create function public.authoring_workflow(p_action text,p_data jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select authoring_private.workflow(p_action,p_data)$$;
create function public.authoring_operations(p_action text,p_data jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select authoring_private.operations(p_action,p_data)$$;
create function public.authoring_learning(p_action text,p_data jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select authoring_private.learning(p_action,p_data)$$;
create function public.authoring_storefront(p_token uuid default null) returns jsonb language sql stable security invoker set search_path='' as $$select authoring_private.storefront(p_token)$$;
revoke all on all functions in schema authoring_private from public,anon,authenticated;
-- Existing entry points are explicit; internal validators and trigger functions remain inaccessible.
grant usage on schema authoring_private to authenticated,anon;
grant execute on function authoring_private.catalog(text,text,integer,integer),authoring_private.document(uuid,integer),authoring_private.command(text,jsonb),authoring_private.reference_catalog(jsonb),authoring_private.import_bundle(text,jsonb,text) to authenticated;
grant execute on function authoring_private.workflow(text,jsonb),authoring_private.operations(text,jsonb),authoring_private.learning(text,jsonb),authoring_private.program_metadata(uuid),authoring_private.lesson_granted(uuid,uuid) to authenticated;
grant execute on function authoring_private.active_staff(),authoring_private.principal(),authoring_private.can_author() to authenticated;
grant execute on function authoring_private.storage_allowed(text,boolean) to authenticated;
grant execute on function authoring_private.storefront(uuid) to authenticated,anon;
revoke all on function public.authoring_workflow(text,jsonb),public.authoring_operations(text,jsonb),public.authoring_learning(text,jsonb),public.authoring_storefront(uuid) from public,anon,authenticated;
grant execute on function public.authoring_workflow(text,jsonb),public.authoring_operations(text,jsonb),public.authoring_learning(text,jsonb) to authenticated;
grant execute on function public.authoring_storefront(uuid) to authenticated,anon;
commit;
