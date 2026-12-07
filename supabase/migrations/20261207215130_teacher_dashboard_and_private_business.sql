-- Personal teacher workspace. Additive: no enrolments, content, payments or role grants are created.
begin;
create schema teacher_dashboard_private;
revoke all on schema teacher_dashboard_private from public,anon;
grant usage on schema teacher_dashboard_private to authenticated;

create table public.teacher_dashboard_access(
 teacher_id uuid primary key references public.teacher_profiles(user_id), entrepreneur boolean not null default false,
 settlements_from date, granted_by uuid references public.profiles(id), updated_at timestamptz not null default now()
);
create table public.teacher_review_sessions(
 id uuid primary key, teacher_id uuid not null references public.teacher_profiles(user_id),
 attempt_id uuid not null references public.lesson_attempts(id), seconds integer not null check(seconds between 0 and 14400),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index teacher_review_sessions_owner on public.teacher_review_sessions(teacher_id,created_at);
create index teacher_review_sessions_attempt on public.teacher_review_sessions(attempt_id);
create table public.teacher_trial_lessons(
 id uuid primary key default gen_random_uuid(),teacher_id uuid not null references public.teacher_profiles(user_id),
 lead_key text not null check(length(lead_key) between 1 and 100),label text not null check(length(btrim(label)) between 2 and 200),
 student_id uuid references public.profiles(id),course_id uuid references public.courses(id),
 status text not null check(status in ('scheduled','held','converted','lost','cancelled')),
 scheduled_at timestamptz not null,held_at timestamptz,converted_at timestamptz,
 check(status not in ('held','converted','lost') or held_at is not null),
 check(status<>'converted' or (student_id is not null and course_id is not null and converted_at is not null and converted_at>=held_at))
);
create index teacher_trials_owner on public.teacher_trial_lessons(teacher_id,scheduled_at);
create table public.teacher_lesson_authorship(
 teacher_id uuid not null references public.teacher_profiles(user_id),episode_id uuid not null references public.episodes(id),
 authored_at timestamptz not null,registered_by uuid not null references public.profiles(id),primary key(teacher_id,episode_id)
);
create table public.teacher_class_settlements(
 teacher_id uuid not null references public.teacher_profiles(user_id),meeting_id uuid primary key references public.stark02_meetings(id),
 settled_at timestamptz not null default now(),settled_by uuid not null references public.profiles(id)
);
create index teacher_settlements_owner on public.teacher_class_settlements(teacher_id);
create table public.teacher_student_credit_packs(
 id uuid primary key default gen_random_uuid(),teacher_id uuid not null references public.teacher_profiles(user_id),
 student_id uuid not null references public.profiles(id),lessons integer not null check(lessons between 1 and 1000),
 minutes_per_lesson integer not null check(minutes_per_lesson in (30,60)),starts_on date not null,ends_on date,
 registered_by uuid not null references public.profiles(id),check(ends_on is null or ends_on>=starts_on)
);
create index teacher_credits_owner on public.teacher_student_credit_packs(teacher_id,student_id);
create table public.teacher_meeting_outcomes(
 id uuid primary key default gen_random_uuid(),teacher_id uuid not null references public.teacher_profiles(user_id),
 meeting_id uuid not null references public.stark02_meetings(id),status text not null check(status in ('held','cancelled','scheduled')),
 initiator text not null check(initiator in ('teacher','student','school')),reason text not null check(length(btrim(reason)) between 3 and 500),
 recorded_by uuid not null references public.profiles(id),created_at timestamptz not null default now()
);
create index teacher_outcomes_owner on public.teacher_meeting_outcomes(teacher_id,meeting_id,created_at);
create table public.teacher_inbox_messages(
 id uuid primary key default gen_random_uuid(),teacher_id uuid not null references public.teacher_profiles(user_id),
 subject text not null check(length(btrim(subject)) between 1 and 200),body text not null check(length(body)<=10000),
 created_at timestamptz not null default now(),read_at timestamptz
);
create index teacher_inbox_owner on public.teacher_inbox_messages(teacher_id,created_at);
create table public.teacher_business_settings(
 teacher_id uuid primary key references public.teacher_profiles(user_id),opening_cash_cents bigint,opening_on date,
 assets_cents bigint check(assets_cents between 0 and 100000000000),liabilities_cents bigint check(liabilities_cents between 0 and 100000000000),
 reserve_pct numeric check(reserve_pct between 0 and 100),weekly_capacity numeric check(weekly_capacity>0 and weekly_capacity<=168),
 check((opening_cash_cents is null)=(opening_on is null)),check(abs(opening_cash_cents)<=100000000000)
);
create table public.teacher_business_entries(
 id uuid primary key default gen_random_uuid(),teacher_id uuid not null references public.teacher_profiles(user_id),
 kind text not null check(kind in ('income','expense')),label text not null check(length(btrim(label)) between 2 and 200),
 client_key text check(length(client_key) between 1 and 100),amount_cents bigint not null check(amount_cents between 1 and 100000000000),
 competence date not null check(extract(day from competence)=1),due_on date not null,paid_on date,
 status text not null check(status in ('open','paid','forecast','cancelled')),created_at timestamptz not null default now(),
 check((status='paid')=(paid_on is not null)),check(kind<>'income' or client_key is not null)
);
create index teacher_business_owner on public.teacher_business_entries(teacher_id,competence,due_on);

create function teacher_dashboard_private.active_teacher() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.teacher_profiles where user_id=auth.uid() and active)
 and exists(select 1 from public.staff_profiles where user_id=auth.uid() and active)
$$;
create function teacher_dashboard_private.business_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select teacher_dashboard_private.active_teacher() and exists(select 1 from public.teacher_dashboard_access where teacher_id=auth.uid() and entrepreneur)
$$;
create function teacher_dashboard_private.principal() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.staff_profiles where user_id=auth.uid() and active and hierarchy='Principal')
$$;
create function teacher_dashboard_private.owns_student(p_student uuid,p_teacher uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.staff_student_assignments where staff_id=p_teacher and student_id=p_student and active)
 or exists(select 1 from public.notion_student_registry where assigned_teacher_id=p_teacher and linked_student_id=p_student)
$$;

create index teacher_access_granted_by on public.teacher_dashboard_access(granted_by);
create index teacher_trials_student on public.teacher_trial_lessons(student_id);
create index teacher_trials_course on public.teacher_trial_lessons(course_id);
create index teacher_authorship_episode on public.teacher_lesson_authorship(episode_id);
create index teacher_authorship_registered_by on public.teacher_lesson_authorship(registered_by);
create index teacher_settlements_settled_by on public.teacher_class_settlements(settled_by);
create index teacher_credits_student on public.teacher_student_credit_packs(student_id);
create index teacher_credits_registered_by on public.teacher_student_credit_packs(registered_by);
create index teacher_outcomes_meeting on public.teacher_meeting_outcomes(meeting_id);
create index teacher_outcomes_recorded_by on public.teacher_meeting_outcomes(recorded_by);

-- Every new table denies direct mutations. All RPCs enforce ownership independently of RLS.
do $$declare t text;begin
 foreach t in array array['teacher_dashboard_access','teacher_review_sessions','teacher_trial_lessons','teacher_lesson_authorship','teacher_class_settlements','teacher_student_credit_packs','teacher_meeting_outcomes','teacher_inbox_messages','teacher_business_settings','teacher_business_entries'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy teacher_own_read on public.%I for select to authenticated using(teacher_id=(select auth.uid()) and (select teacher_dashboard_private.%I()))',t,case when t like 'teacher_business_%' then 'business_enabled' else 'active_teacher' end);
 end loop;
end$$;

create function teacher_dashboard_private.payload() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();result jsonb;begin
 if not teacher_dashboard_private.active_teacher() then raise exception 'Active teacher required' using errcode='42501';end if;
 select jsonb_build_object('teacher',jsonb_build_object('id',me,'name',p.full_name,'hierarchy',s.hierarchy,
  'entrepreneur',coalesce(x.entrepreneur,false),'settlementsFrom',x.settlements_from),
 'students',coalesce((select jsonb_agg(z order by z->>'name') from (
  select jsonb_build_object('id',p2.id,'name',p2.full_name,'linkedId',p2.id,'since',a.created_at,'imported',false,'courses',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title)) from public.enrollments en join public.courses c on c.id=en.course_id where en.student_id=p2.id),'[]'::jsonb)) z
  from public.staff_student_assignments a join public.profiles p2 on p2.id=a.student_id where a.staff_id=me and a.active
  union all select jsonb_build_object('id',coalesce(r.linked_student_id,r.id),'name',r.full_name,'linkedId',r.linked_student_id,'since',null,'imported',true,'courses',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title)) from public.enrollments en join public.courses c on c.id=en.course_id where en.student_id=r.linked_student_id),'[]'::jsonb))
  from public.notion_student_registry r where r.assigned_teacher_id=me and not exists(select 1 from public.staff_student_assignments a where a.staff_id=me and a.active and a.student_id=r.linked_student_id)
 ) q),'[]'::jsonb),
 'meetings',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'studentId',m.student_id,'studentName',p2.full_name,'startsAt',m.starts_at,'minutes',m.minutes,'status',m.status)) from public.stark02_meetings m join public.profiles p2 on p2.id=m.student_id where m.teacher_id=me),'[]'::jsonb),
 'reviews',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'attemptId',a.id,'studentId',a.student_id,'episodeId',e.id,'title',e.title,'minutes',e.minutes,'outcome',r.outcome,'at',r.created_at)) from public.lesson_reviews r join public.lesson_attempts a on a.id=r.attempt_id join public.episodes e on e.id=a.episode_id where r.teacher_id=me),'[]'::jsonb),
 'reviewSessions',coalesce((select jsonb_agg(jsonb_build_object('id',id,'attemptId',attempt_id,'seconds',seconds,'at',created_at)) from public.teacher_review_sessions where teacher_id=me),'[]'::jsonb),
 'reviewQueue',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'studentId',a.student_id,'studentName',p2.full_name,'title',e.title,'submittedAt',a.submitted_at,'status',a.status)) from public.lesson_attempts a join public.profiles p2 on p2.id=a.student_id join public.episodes e on e.id=a.episode_id where a.status in ('submitted','claimed') and (a.claimed_by is null or a.claimed_by=me) and app_private.can_review_attempt(a.id,me)),'[]'::jsonb),
 'assignments',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'studentId',a.student_id,'studentName',p2.full_name,'title',e.title,'dueAt',a.due_at,'status',coalesce(l.status,'assigned'))) from public.lesson_assignments a join public.profiles p2 on p2.id=a.student_id join public.episodes e on e.id=a.episode_id left join lateral(select status from public.lesson_attempts where assignment_id=a.id order by created_at desc limit 1) l on true where a.teacher_id=me or teacher_dashboard_private.owns_student(a.student_id,me)),'[]'::jsonb),
 'messages',coalesce((select jsonb_agg(jsonb_build_object('id',id,'subject',subject,'body',body,'at',created_at,'readAt',read_at)) from public.teacher_inbox_messages where teacher_id=me),'[]'::jsonb),
 'trials',coalesce((select jsonb_agg(jsonb_build_object('id',id,'leadKey',lead_key,'label',label,'studentId',student_id,'courseId',course_id,'status',status,'heldAt',held_at,'convertedAt',converted_at,'scheduledAt',scheduled_at)) from public.teacher_trial_lessons where teacher_id=me),'[]'::jsonb),
 'authorship',coalesce((select jsonb_agg(jsonb_build_object('episodeId',a.episode_id,'title',e.title,'at',a.authored_at)) from public.teacher_lesson_authorship a join public.episodes e on e.id=a.episode_id where a.teacher_id=me),'[]'::jsonb),
 'settlements',coalesce((select jsonb_agg(jsonb_build_object('meetingId',meeting_id,'at',settled_at)) from public.teacher_class_settlements where teacher_id=me),'[]'::jsonb),
 'credits',coalesce((select jsonb_agg(jsonb_build_object('id',id,'studentId',student_id,'lessons',lessons,'minutesPerLesson',minutes_per_lesson,'startsOn',starts_on,'endsOn',ends_on)) from public.teacher_student_credit_packs where teacher_id=me),'[]'::jsonb),
 'outcomes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'meetingId',meeting_id,'initiator',initiator,'status',status,'at',created_at) order by created_at,id) from public.teacher_meeting_outcomes where teacher_id=me),'[]'::jsonb),
 'unavailable','[]'::jsonb,'business',null) into result
 from public.profiles p join public.staff_profiles s on s.user_id=p.id left join public.teacher_dashboard_access x on x.teacher_id=p.id where p.id=me;
 return result;
end$$;
create function teacher_dashboard_private.business_payload() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();begin
 if not teacher_dashboard_private.business_enabled() then raise exception 'Own business capability required' using errcode='42501';end if;
 return jsonb_build_object('settings',coalesce((select jsonb_build_object('openingCashCents',opening_cash_cents,'openingOn',opening_on,'assetsCents',assets_cents,'liabilitiesCents',liabilities_cents,'reservePct',reserve_pct,'weeklyCapacity',weekly_capacity) from public.teacher_business_settings where teacher_id=me),jsonb_build_object('openingCashCents',null,'openingOn',null,'assetsCents',null,'liabilitiesCents',null,'reservePct',null,'weeklyCapacity',null)),
 'entries',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'label',label,'clientKey',client_key,'amountCents',amount_cents,'competence',competence,'dueOn',due_on,'paidOn',paid_on,'status',status)) from public.teacher_business_entries where teacher_id=me),'[]'::jsonb));
end$$;

create function teacher_dashboard_private.action(p_action text,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();rid uuid;owner uuid;oldrow public.teacher_business_entries;ses public.teacher_review_sessions;target public.stark02_meetings;today date:=(now() at time zone 'America/Sao_Paulo')::date;begin
 if auth.uid() is null or jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Authenticated object required' using errcode='42501';end if;
 if p_action in ('access','authorship') then
  if not teacher_dashboard_private.principal() then raise exception 'Principal required' using errcode='42501';end if;
  owner:=(p_data->>'teacherId')::uuid;
  if not exists(select 1 from public.teacher_profiles where user_id=owner and active) then raise exception 'Active teacher required';end if;
  if p_action='access' then
   insert into public.teacher_dashboard_access(teacher_id,entrepreneur,settlements_from,granted_by) values(owner,(p_data->>'entrepreneur')::boolean,(p_data->>'settlementsFrom')::date,me)
   on conflict(teacher_id) do update set entrepreneur=excluded.entrepreneur,settlements_from=excluded.settlements_from,granted_by=me,updated_at=now();
  else
   if (p_data->>'at')::timestamptz>now() then raise exception 'Future authorship not allowed';end if;
   insert into public.teacher_lesson_authorship values(owner,(p_data->>'episodeId')::uuid,(p_data->>'at')::timestamptz,me) on conflict do nothing;
  end if;return owner;
 end if;
 if not teacher_dashboard_private.active_teacher() and not (p_action='meeting' and exists(select 1 from public.staff_profiles where user_id=me and active)) then raise exception 'Active teacher required' using errcode='42501';end if;
 rid:=coalesce((p_data->>'id')::uuid,gen_random_uuid());
 if p_action='read_message' then
  update public.teacher_inbox_messages set read_at=coalesce(read_at,now()) where id=rid and teacher_id=me;
  if not found then raise exception 'Message unavailable' using errcode='42501';end if;
 elsif p_action='meeting' then
  select * into target from public.stark02_meetings where id=rid for update;
  if not found or (target.teacher_id<>me and not app_private.can_supervise_student(target.student_id,3)) then raise exception 'Own or supervised meeting required' using errcode='42501';end if;
  perform public.stark02_set_meeting_status(rid,p_data->>'status');
  insert into public.teacher_meeting_outcomes(teacher_id,meeting_id,status,initiator,reason,recorded_by)
   values(target.teacher_id,rid,p_data->>'status',p_data->>'initiator',p_data->>'reason',me);
 elsif p_action='review_time' then
  if not exists(select 1 from public.lesson_attempts where id=(p_data->>'attemptId')::uuid and claimed_by=me and status='claimed')
  and not exists(select 1 from public.lesson_reviews where attempt_id=(p_data->>'attemptId')::uuid and teacher_id=me) then raise exception 'Own claimed review required' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text,9361));
  select * into ses from public.teacher_review_sessions where id=rid for update;
  if found then
   if ses.teacher_id<>me or ses.attempt_id<>(p_data->>'attemptId')::uuid then raise exception 'Session owner mismatch' using errcode='42501';end if;
   if (p_data->>'seconds')::integer<ses.seconds or (p_data->>'seconds')::integer>extract(epoch from now()-ses.created_at)+5 then raise exception 'Invalid elapsed time';end if;
   update public.teacher_review_sessions set seconds=(p_data->>'seconds')::integer,updated_at=now() where id=rid;
  else
   if (p_data->>'seconds')::integer<>0 or exists(select 1 from public.teacher_review_sessions where teacher_id=me and updated_at>now()-interval '15 seconds') then raise exception 'Start one timer with zero seconds';end if;
   insert into public.teacher_review_sessions(id,teacher_id,attempt_id,seconds) values(rid,me,(p_data->>'attemptId')::uuid,0);
  end if;
 elsif p_action='trial' then
  if exists(select 1 from public.teacher_trial_lessons where id=rid and teacher_id<>me) then raise exception 'Own trial required' using errcode='42501';end if;
  if (p_data->>'heldAt')::timestamptz>now() or (p_data->>'convertedAt')::timestamptz>now() then raise exception 'Future outcome not allowed';end if;
  if p_data->>'status'='converted' and (not teacher_dashboard_private.owns_student((p_data->>'studentId')::uuid,me) or not exists(select 1 from public.enrollments where student_id=(p_data->>'studentId')::uuid and course_id=(p_data->>'courseId')::uuid)) then raise exception 'Own enrolled student required' using errcode='42501';end if;
  insert into public.teacher_trial_lessons values(rid,me,lower(btrim(p_data->>'leadKey')),p_data->>'label',(p_data->>'studentId')::uuid,(p_data->>'courseId')::uuid,p_data->>'status',(p_data->>'scheduledAt')::timestamptz,(p_data->>'heldAt')::timestamptz,(p_data->>'convertedAt')::timestamptz)
  on conflict(id) do update set lead_key=excluded.lead_key,label=excluded.label,student_id=excluded.student_id,course_id=excluded.course_id,status=excluded.status,scheduled_at=excluded.scheduled_at,held_at=excluded.held_at,converted_at=excluded.converted_at where teacher_trial_lessons.teacher_id=me;
  if not found then raise exception 'Own trial required' using errcode='42501';end if;
 elsif p_action in ('business_settings','business_entry','credit','settle') then
  if not teacher_dashboard_private.business_enabled() then raise exception 'Own business capability required' using errcode='42501';end if;
  if p_action='business_settings' then
   if (p_data->>'openingOn')::date>today then raise exception 'Opening balance cannot be future';end if;
   insert into public.teacher_business_settings values(me,(p_data->>'openingCashCents')::bigint,(p_data->>'openingOn')::date,(p_data->>'assetsCents')::bigint,(p_data->>'liabilitiesCents')::bigint,(p_data->>'reservePct')::numeric,(p_data->>'weeklyCapacity')::numeric)
   on conflict(teacher_id) do update set opening_cash_cents=excluded.opening_cash_cents,opening_on=excluded.opening_on,assets_cents=excluded.assets_cents,liabilities_cents=excluded.liabilities_cents,reserve_pct=excluded.reserve_pct,weekly_capacity=excluded.weekly_capacity;
  elsif p_action='business_entry' then
   select * into oldrow from public.teacher_business_entries where id=rid for update;
   if found and (oldrow.teacher_id<>me or oldrow.status='paid') then raise exception 'Own unpaid entry required; settled entries are immutable' using errcode='42501';end if;
   if (p_data->>'paidOn')::date>today then raise exception 'Future payment not allowed';end if;
   insert into public.teacher_business_entries(id,teacher_id,kind,label,client_key,amount_cents,competence,due_on,paid_on,status)
   values(rid,me,p_data->>'kind',p_data->>'label',p_data->>'clientKey',(p_data->>'amountCents')::bigint,(p_data->>'competence')::date,(p_data->>'dueOn')::date,(p_data->>'paidOn')::date,p_data->>'status')
   on conflict(id) do update set kind=excluded.kind,label=excluded.label,client_key=excluded.client_key,amount_cents=excluded.amount_cents,competence=excluded.competence,due_on=excluded.due_on,paid_on=excluded.paid_on,status=excluded.status where teacher_business_entries.teacher_id=me and teacher_business_entries.status<>'paid';
   if not found then raise exception 'Own unpaid entry required' using errcode='42501';end if;
  elsif p_action='credit' then
   if not teacher_dashboard_private.owns_student((p_data->>'studentId')::uuid,me) then raise exception 'Own student required' using errcode='42501';end if;
   insert into public.teacher_student_credit_packs values(rid,me,(p_data->>'studentId')::uuid,(p_data->>'lessons')::integer,(p_data->>'minutes')::integer,(p_data->>'startsOn')::date,(p_data->>'endsOn')::date,me);
  else
   select * into target from public.stark02_meetings where id=(p_data->>'meetingId')::uuid and teacher_id=me and status='held';
   if not found then raise exception 'Own held meeting required' using errcode='42501';end if;
   insert into public.teacher_class_settlements values(me,target.id,now(),me) on conflict do nothing;
  end if;
 else raise exception 'Unknown action';end if;
 return rid;
end$$;

create function teacher_dashboard_private.admin_payload() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not teacher_dashboard_private.principal() then raise exception 'Principal required' using errcode='42501';end if;
 return jsonb_build_object('teachers',coalesce((select jsonb_agg(jsonb_build_object('id',t.user_id,'name',p.full_name,'entrepreneur',coalesce(a.entrepreneur,false),'settlementsFrom',a.settlements_from)) from public.teacher_profiles t join public.profiles p on p.id=t.user_id left join public.teacher_dashboard_access a on a.teacher_id=t.user_id where t.active),'[]'::jsonb),
 'episodes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title)) from public.episodes),'[]'::jsonb));
end$$;
create function public.teacher_dashboard_admin_payload() returns jsonb language sql security invoker set search_path='' as $$select teacher_dashboard_private.admin_payload()$$;
-- Public API consists only of invoker wrappers. Helpers use fixed search paths and fresh DB capability checks.
create function public.teacher_dashboard_payload() returns jsonb language sql security invoker set search_path='' as $$select teacher_dashboard_private.payload()$$;
create function public.teacher_business_payload() returns jsonb language sql security invoker set search_path='' as $$select teacher_dashboard_private.business_payload()$$;
create function public.teacher_dashboard_action(p_action text,p_data jsonb) returns uuid language sql security invoker set search_path='' as $$select teacher_dashboard_private.action(p_action,p_data)$$;
revoke all on all functions in schema teacher_dashboard_private from public,anon,authenticated;
grant execute on function teacher_dashboard_private.active_teacher(),teacher_dashboard_private.business_enabled(),teacher_dashboard_private.payload(),teacher_dashboard_private.business_payload(),teacher_dashboard_private.admin_payload(),teacher_dashboard_private.action(text,jsonb) to authenticated;
revoke all on function public.teacher_dashboard_payload(),public.teacher_business_payload(),public.teacher_dashboard_admin_payload(),public.teacher_dashboard_action(text,jsonb) from public,anon;
grant execute on function public.teacher_dashboard_payload(),public.teacher_business_payload(),public.teacher_dashboard_admin_payload(),public.teacher_dashboard_action(text,jsonb) to authenticated;
commit;
