import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {PublishedCourse} from './authoring-publication';
import {isPortalSlug} from './course-portals';
import {
  buildStudentDashboard, emptyDashboardRecords,
  type DashboardRecords, type DashboardCourseRow, type DashboardAssignment, type DashboardAttempt,
  type DashboardEpisode, type DashboardReview, type DashboardCredit,
} from './student-dashboard';

type PageQuery = {range: (from: number, to: number) => PromiseLike<{data: unknown; error: unknown}>};
const PAGE_SIZE = 1000;

/** Read-only, session-authenticated loader. Never accepts a student ID from the request. */
export async function getStudentDashboard(sb: SupabaseClient, authenticatedUserId: string, now = new Date()) {
  if (!authenticatedUserId) throw new Error('Entre para acessar o dashboard.');
  const records = emptyDashboardRecords();
  const unavailable = new Set<string>();
  async function readAll<T>(query: PageQuery, label: string, required = false): Promise<T[]> {
    const result: T[] = [];
    try {
      for (let start = 0; ; start += PAGE_SIZE) {
        const {data, error} = await query.range(start, start + PAGE_SIZE - 1);
        if (error || !Array.isArray(data)) throw new Error('Unavailable');
        result.push(...data as T[]);
        if (data.length < PAGE_SIZE) return result;
      }
    } catch {
      if (required) throw new Error('Não foi possível carregar seus cursos. Tente novamente.');
      unavailable.add(label);
      return [];
    }
  }
  const own = (table: string, columns: string) => sb.from(table).select(columns).eq('student_id', authenticatedUserId).order('id');
  const [enrollments, assignments, attempts, legacyCredits, lmsCredits, sessions, days, contracts, meetings, homework, profile, goal] = await Promise.all([
    readAll<{course_id: string}>(sb.from('enrollments').select('course_id').eq('student_id', authenticatedUserId).order('course_id'), 'Matrículas', true),
    readAll<DashboardAssignment>(own('lesson_assignments', 'id,episode_id,due_at'), 'Atividades'),
    readAll<DashboardAttempt>(own('lesson_attempts', 'id,assignment_id,episode_id,status,submitted_at,finalized_at,created_at'), 'Tentativas'),
    readAll<{episode_id: string; minutes: number; awarded_at: string}>(own('credit_ledger', 'id,episode_id,minutes,awarded_at'), 'Créditos'),
    readAll<{episode_id: string; minutes: number; credited_at: string}>(own('lesson_completion_credits', 'id,episode_id,minutes,credited_at'), 'Créditos'),
    readAll<DashboardRecords['sessions'][number]>(own('stark02_work_sessions', 'id,assignment_id,seconds,created_at'), 'Tempo de estudo'),
    readAll<{activity_day: string}>(sb.from('student_learning_days').select('activity_day').eq('student_id', authenticatedUserId).order('activity_day'), 'Dias de estudo'),
    readAll<DashboardRecords['contracts'][number]>(own('stark02_contracts', 'id,course_id'), 'Agenda'),
    readAll<DashboardRecords['meetings'][number]>(own('stark02_meetings', 'id,contract_id,starts_at,minutes,status'), 'Agenda'),
    readAll<DashboardRecords['homework'][number]>(own('stark02_homework', 'id,assignment_id,due_meeting,label,amount,unit'), 'Tarefas adicionais'),
    sb.from('profiles').select('full_name').eq('id', authenticatedUserId).maybeSingle(),
    sb.from('student_learning_goals').select('title').eq('student_id', authenticatedUserId).eq('status', 'active').order('created_at', {ascending: false}).limit(1).maybeSingle(),
  ]);
  if (profile.error) unavailable.add('Perfil');
  if (goal.error) unavailable.add('Meta de aprendizagem');
  const authored=await sb.rpc('authoring_learning',{p_action:'dashboard',p_data:{}});
  if(authored.error||!authored.data||!Array.isArray(authored.data.programIds)||!Array.isArray(authored.data.courses))throw new Error('Não foi possível conferir seus cursos publicados.');
  const authoredCourses=authored.data.courses as PublishedCourse[];
  const courseIds = [...new Set([...enrollments.map(e => e.course_id),...authored.data.programIds as string[]])];
  const courses = courseIds.length ? await readAll<DashboardCourseRow>(sb.from('courses').select('id,slug,title,description').in('id', courseIds).order('id'), 'Cursos', true) : [];
  if (courses.length !== courseIds.length) throw new Error('Não foi possível carregar todos os seus cursos. Tente novamente.');
  const series = courseIds.length ? await readAll<DashboardRecords['series'][number]>(sb.from('series').select('id,course_id,name').in('course_id', courseIds).order('id'), 'Currículo', true) : [];
  const credits: DashboardCredit[] = [...legacyCredits.map(c => ({...c, at: c.awarded_at, source: 'legacy' as const})), ...lmsCredits.map(c => ({...c, at: c.credited_at, source: 'lms' as const}))];
  const episodeIds = [...new Set([...assignments.map(a => a.episode_id), ...credits.map(c => c.episode_id)])];
  const episodes: DashboardEpisode[] = [];
  for (let i = 0; i < episodeIds.length; i += 200) episodes.push(...await readAll<DashboardEpisode>(sb.from('episodes')
    .select('id,series_id,code,title,level,minutes').in('id', episodeIds.slice(i, i + 200)).order('id'), 'Currículo', true));
  const attemptIds = attempts.map(a => a.id);
  const reviews: DashboardReview[] = [];
  for (let i = 0; i < attemptIds.length; i += 200) reviews.push(...await readAll<DashboardReview>(sb.from('lesson_reviews')
    .select('id,attempt_id,rubric_scores,outcome,created_at').in('attempt_id', attemptIds.slice(i, i + 200)).order('id'), 'Avaliações'));
  records.name = profile.data?.full_name || 'Aluno';
  records.goal = goal.data?.title || null;
  Object.assign(records, {courses, series, episodes, assignments, attempts, reviews, credits, sessions, days, contracts, meetings, homework, unavailable: [...unavailable]});
  const dashboard=buildStudentDashboard(records, now),legacyPrograms=new Set(enrollments.map(e=>e.course_id));
  dashboard.courses=dashboard.courses.filter(c=>legacyPrograms.has(c.id));
  for(const c of authoredCourses){
    const ids=new Set(c.lessons?.map(l=>l.id)||[]),assigned=assignments.filter(a=>ids.has(a.episode_id)),done=new Set([...credits.map(x=>x.episode_id),...attempts.filter(a=>a.status==='finalized').map(a=>a.episode_id)]),completed=assigned.filter(a=>done.has(a.episode_id)).length;
    dashboard.courses.push({id:c.id,title:c.title,description:c.description,portal:isPortalSlug(c.programSlug)?c.programSlug:'stark-english',href:'/learning/courses/'+c.id,assigned:assigned.length,completed,progress:assigned.length?Math.round(100*completed/assigned.length):null,level:c.level});
  }
  for(const a of [...dashboard.activities,...dashboard.awaitingReview]){const episode=assignments.find(x=>x.id===a.id)?.episode_id,c=authoredCourses.find(c=>c.lessons?.some(l=>l.id===episode));if(c){a.courseId=c.id;a.courseTitle=c.title;}}
  return dashboard;
}
