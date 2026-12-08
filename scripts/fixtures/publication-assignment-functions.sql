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
 if not exists(select 1 from public.enrollments where student_id=p_student and course_id=v_course) then raise exception 'Student is not enrolled in the course'; end if;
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
 where en.student_id=p_student and en.course_id=course)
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
 from public.enrollments en
 join public.courses c on c.id=en.course_id
 join public.series s on s.course_id=c.id
 join public.episodes e on e.series_id=s.id and e.status='published'
 left join public.lesson_assignments a on a.episode_id=e.id and a.student_id=p_student
 where en.student_id=p_student
 order by c.title,s.name,e.code
 limit 1000;
end $function$
;
