-- Catalog browsing is separate from full course content. Only released LMS
-- enrollments count; requests, payments awaiting confirmation and demo state do not.
begin;

create or replace function app_private.learning_staff() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
  select 1 from public.staff_profiles s where s.user_id=auth.uid() and s.active
 )
$$;
create or replace function app_private.learning_can_browse() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (app_private.learning_staff() or exists(
  select 1 from public.enrollments e where e.student_id=auth.uid()
 ))
$$;
create or replace function app_private.learning_can_read_course(p_course uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (app_private.learning_staff() or exists(
  select 1 from public.enrollments e where e.student_id=auth.uid() and e.course_id=p_course
 ))
$$;
create or replace function app_private.learning_can_read_episode(p_episode uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.episodes e join public.series s on s.id=e.series_id
 where e.id=p_episode and app_private.learning_can_read_course(s.course_id)
 and (app_private.learning_staff() or e.status='published'))
$$;
revoke all on function app_private.learning_staff(),app_private.learning_can_browse(),
 app_private.learning_can_read_course(uuid),app_private.learning_can_read_episode(uuid) from public,anon;
grant usage on schema app_private to authenticated;
grant execute on function app_private.learning_staff(),app_private.learning_can_browse(),
 app_private.learning_can_read_course(uuid),app_private.learning_can_read_episode(uuid) to authenticated;

create or replace function public.learning_access_context() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('signedIn',auth.uid() is not null,
 'staff',app_private.learning_staff(),'enrolled',coalesce((
  select jsonb_agg(distinct c.slug) from public.enrollments e join public.courses c on c.id=e.course_id
  where e.student_id=auth.uid()
 ),'[]'::jsonb))
$$;
revoke all on function public.learning_access_context() from public,anon;
grant execute on function public.learning_access_context() to authenticated;

-- Restrictive policies also constrain older role-only permissive policies.
-- Inactive legacy teachers and assignments without a released course cannot bypass access.
create policy learning_courses_boundary on public.courses as restrictive for select to authenticated
 using (app_private.learning_can_read_course(id));
create policy learning_series_boundary on public.series as restrictive for select to authenticated
 using (app_private.learning_can_read_course(course_id));
create policy learning_episodes_boundary on public.episodes as restrictive for select to authenticated
 using (app_private.learning_can_read_episode(id));
create policy learning_activities_boundary on public.lesson_activity_definitions as restrictive for select to authenticated
 using (app_private.learning_can_read_episode(episode_id));
create policy learning_staff_courses on public.courses for select to authenticated using ((select app_private.learning_staff()));
create policy learning_staff_series on public.series for select to authenticated using ((select app_private.learning_staff()));
create policy learning_staff_episodes on public.episodes for select to authenticated using ((select app_private.learning_staff()));
create policy learning_course_activities on public.lesson_activity_definitions for select to authenticated
 using (app_private.learning_can_read_episode(episode_id));

-- Media manifests include lesson audio/source URLs, not storefront images.
drop policy if exists agro_media_public_read on public.agro_course_media;
create policy learning_agro_media on public.agro_course_media for select to authenticated using (
 exists(select 1 from public.courses c where c.slug='agroenglish' and app_private.learning_can_read_course(c.id))
);
revoke select on public.agro_course_media from anon;

CREATE OR REPLACE FUNCTION public.course_catalog(p_course_slug text)
 RETURNS TABLE(course_id uuid, course_title text, series_id uuid, series_name text, episode_id uuid, episode_code text, episode_title text, episode_level text, episode_status text, episode_minutes integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select c.id,c.title,s.id,s.name,e.id,e.code,e.title,e.level,e.status,e.minutes
from public.courses c join public.series s on s.course_id=c.id
join public.episodes e on e.series_id=s.id
where c.slug=p_course_slug
and app_private.learning_can_browse()
order by e.code
$function$
;
CREATE OR REPLACE FUNCTION public.stark_english_catalog()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce(jsonb_agg(jsonb_build_object(
 'slug',t.slug,'title',t.title,'kind',t.kind,'cefr',t.cefr,
 'description',t.description,'expectedLessons',t.expected_lessons,
 'expectedReviews',t.expected_reviews,'sourceRecords',t.source_record_count,
 'status',t.status,'seriesId',t.series_id
) order by t.kind,t.sort_order),'[]'::jsonb)
from public.stark_catalog_collections t
join public.courses c on c.id=t.course_id where c.slug='stark-english' and app_private.learning_can_browse();
$function$
;
CREATE OR REPLACE FUNCTION public.stark_english_collection(p_slug text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce((
 select jsonb_build_object(
 'slug',t.slug,'title',t.title,'kind',t.kind,'cefr',t.cefr,
 'description',t.description,'expectedLessons',t.expected_lessons,
 'expectedReviews',t.expected_reviews,'sourceRecords',t.source_record_count,
 'status',t.status,
 'units',coalesce((
 select jsonb_agg(jsonb_build_object('code',u.code,'order',u.sequence_no,'block',u.block_number,
  'kind',u.kind,'cefr',u.cefr,'stage',u.stage,'workingTitle',u.working_title,
  'titleVerified',u.title_verified,'outcome',u.proposed_outcome,'status',u.status)
 order by u.sequence_no)
 from public.stark_catalog_units u where u.collection_id=t.id
 ),'[]'::jsonb)
 ) from public.stark_catalog_collections t
 join public.courses c on c.id=t.course_id where c.slug='stark-english' and t.slug=p_slug and app_private.learning_can_browse()
),'null'::jsonb);
$function$
;
CREATE OR REPLACE FUNCTION public.stark_english_collection_sources(p_slug text)
 RETURNS TABLE(code text, source_url text, source_instructions text, source_deliverable text, source_completion text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not exists(select 1 from public.courses c where c.slug='stark-english' and app_private.learning_can_read_course(c.id))
 then raise exception 'Course access required';end if;
 return query
 select u.code,u.source_url,u.source_instructions,u.source_deliverable,u.source_completion
 from public.stark_catalog_units u join public.stark_catalog_collections t on t.id=u.collection_id
 join public.courses c on c.id=t.course_id
 where c.slug='stark-english' and t.slug=p_slug order by u.sequence_no;
end $function$
;
CREATE OR REPLACE FUNCTION public.course_preview_catalog()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce(jsonb_agg(jsonb_build_object(
 'id',c.id,'slug',c.slug,'title',c.title,'description',coalesce(c.description,''),
 'seriesCount',(select count(*) from public.series s where s.course_id=c.id),
 'episodeCount',(select count(*) from public.episodes e join public.series s on s.id=e.series_id where s.course_id=c.id),
 'publishedCount',(select count(*) from public.episodes e join public.series s on s.id=e.series_id where s.course_id=c.id and e.status='published'),
 'series',case when app_private.learning_can_browse() then coalesce((
   select jsonb_agg(jsonb_build_object(
      'name',ss.name,'count',(select count(*) from public.episodes e where e.series_id=ss.id),
      'published',(select count(*) from public.episodes e where e.series_id=ss.id and e.status='published'),
      'levels',coalesce((select jsonb_agg(distinct e.level) from public.episodes e where e.series_id=ss.id),'[]'::jsonb)
   ) order by ss.name)
   from public.series ss where ss.course_id=c.id
 ),'[]'::jsonb) else '[]'::jsonb end,
 'publishedEpisodes',case when app_private.learning_can_browse() then coalesce((
   select jsonb_agg(jsonb_build_object('title',t.title,'code',t.code,'level',t.level,'minutes',t.minutes)
      order by t.code)
   from (select e.title,e.code,e.level,e.minutes
    from public.episodes e join public.series s on s.id=e.series_id
    where s.course_id=c.id and e.status='published'
    order by e.code limit 12) t
 ),'[]'::jsonb) else '[]'::jsonb end
) order by c.title),'[]'::jsonb)
from public.courses c
$function$
;

-- Redacted metadata supports discovery across programs without granting SELECT on lesson bodies.
create or replace function public.internal_series_catalog(p_series uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('id',s.id,'name',s.name,'courseSlug',c.slug,
 'episodes',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'code',e.code,'title',e.title,
 'level',e.level,'status',e.status,'minutes',e.minutes) order by e.code)
 from public.episodes e where e.series_id=s.id),'[]'::jsonb))
 from public.series s join public.courses c on c.id=s.course_id
 where s.id=p_series and app_private.learning_can_browse()),'null'::jsonb)
$$;
revoke all on function public.internal_series_catalog(uuid) from public,anon;
grant execute on function public.internal_series_catalog(uuid) to authenticated;
commit;
