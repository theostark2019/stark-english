import {PORTAL_ORDER, type PortalSlug} from './course-portals';
import {localDay, offsetDay} from './supervision';

export type DashboardCourseRow = {id: string; slug: string; title: string; description: string};
export type DashboardEpisode = {id: string; series_id: string; code: string; title: string; level: string; minutes: number};
export type DashboardAssignment = {id: string; episode_id: string; due_at: string | null};
export type DashboardAttempt = {id: string; assignment_id: string; episode_id: string; status: string; submitted_at: string | null; finalized_at: string | null; created_at: string};
export type DashboardReview = {id: string; attempt_id: string; rubric_scores: Record<string, unknown> | null; outcome: string; created_at: string};
export type DashboardCredit = {episode_id: string; minutes: number; at: string; source: 'legacy' | 'lms'};
export type DashboardRecords = {
  name: string; goal: string | null;
  courses: DashboardCourseRow[]; series: {id: string; course_id: string; name: string}[];
  episodes: DashboardEpisode[]; assignments: DashboardAssignment[]; attempts: DashboardAttempt[];
  reviews: DashboardReview[]; credits: DashboardCredit[];
  sessions: {id: string; assignment_id: string; seconds: number; created_at: string}[];
  days: {activity_day: string}[];
  contracts: {id: string; course_id: string}[];
  meetings: {id: string; contract_id: string; starts_at: string; minutes: number; status: string}[];
  homework: {id: string; assignment_id: string | null; due_meeting: string; label: string; amount: number; unit: string}[];
  unavailable: string[];
};
export type DashboardCourse = {
  id: string; title: string; description: string; portal: PortalSlug; href: string | null;
  assigned: number; completed: number; progress: number | null; level: string;
};
export type DashboardActivity = {
  id: string; courseId: string; courseTitle: string; title: string; code: string;
  kind: 'lesson' | 'meeting' | 'homework'; status: string; dueAt: string | null;
  href: string; minutes: number; detail?: string;
};
export type DashboardMetrics = {
  investedHours: number | null; acquiredHours: number | null; completed: number | null;
  assigned: number | null; efficiency: number | null; efficacy: number | null;
  efficiency21: number | null; efficiency42: number | null; efficacy21: number | null; efficacy42: number | null;
  streak: number | null; activeDays30: number | null; homework: number | null;
  homeworkDue: number; homeworkOnTime: number; waiting: number | null;
};
export type StudentDashboardData = {
  name: string; goal: string | null; asOf: string; preview: boolean;
  courses: DashboardCourse[]; activities: DashboardActivity[]; awaitingReview: DashboardActivity[];
  metrics: DashboardMetrics; unavailable: string[];
};
export const emptyDashboardRecords = (): DashboardRecords => ({name: 'Aluno', goal: null, courses: [], series: [], episodes: [], assignments: [], attempts: [], reviews: [], credits: [], sessions: [], days: [], contracts: [], meetings: [], homework: [], unavailable: []});
export function safeLearningHref(value: string | undefined | null): string | null {
  return value && /^\/(courses|series|episodes|lessons|learning)(\/[^\\\s]*)?$/.test(value) && !value.includes('//') ? value : null;
}
const numeric = (n: number) => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0;
const ratio = (a: number, b: number) => b > 0 ? Math.round(a / b * 100) : null;
const validTime = (value: string | null) => value && Number.isFinite(Date.parse(value)) ? Date.parse(value) : null;
const mean = (values: number[]) => values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
const unique = <T extends {id: string}>(rows: T[]) => [...new Map(rows.map(r => [r.id, r])).values()];

/** Same model for the signed-in student and the explicitly fictional management preview. */
export function buildStudentDashboard(records: DashboardRecords, now = new Date(), options: {
  preview?: boolean; courseHrefs?: Record<string, string | null>; assignmentHrefs?: Record<string, string>;
} = {}): StudentDashboardData {
  const asOf = now.toISOString(), today = localDay(now), nowMs = now.getTime();
  const missing = new Set(records.unavailable);
  const courseRows = unique(records.courses);
  const courseIds = new Set(courseRows.map(c => c.id));
  const series = new Map(records.series.filter(s => courseIds.has(s.course_id)).map(s => [s.id, s]));
  const episodes = new Map(records.episodes.filter(e => series.has(e.series_id)).map(e => [e.id, e]));
  const assignments = unique(records.assignments).filter(a => episodes.has(a.episode_id));
  const assignmentIds = new Set(assignments.map(a => a.id));
  const assignmentById = new Map(assignments.map(a => [a.id, a]));
  const assignmentOkay = !missing.has('Atividades') && !missing.has('Tentativas');
  const attempts = unique(records.attempts).filter(a => assignmentById.get(a.assignment_id)?.episode_id === a.episode_id && (validTime(a.created_at) ?? Infinity) <= nowMs);
  const latest = new Map<string, DashboardAttempt>();
  for (const a of [...attempts].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))) {
    if (!latest.has(a.assignment_id)) latest.set(a.assignment_id, a);
  }
  // Permanent teacher-awarded credit is one per episode across both credit systems.
  const credits = new Map<string, DashboardCredit>();
  for (const credit of [...records.credits].sort((a, b) => a.at.localeCompare(b.at) || a.source.localeCompare(b.source))) {
    if (episodes.has(credit.episode_id) && !credits.has(credit.episode_id) && (validTime(credit.at) ?? Infinity) <= nowMs) credits.set(credit.episode_id, credit);
  }
  const sessions = unique(records.sessions).filter(s => assignmentIds.has(s.assignment_id) && (validTime(s.created_at) ?? Infinity) <= nowMs);
  const attemptIds = new Set(attempts.map(a => a.id));
  const reviews = new Map<string, DashboardReview>();
  for (const r of [...records.reviews].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    if (r.outcome === 'finalized' && attemptIds.has(r.attempt_id) && (validTime(r.created_at) ?? Infinity) <= nowMs && !reviews.has(r.attempt_id)) reviews.set(r.attempt_id, r);
  }
  const reviewScore = (r: DashboardReview) => {
    const scores = Object.values(r.rubric_scores || {}).filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 4);
    return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length / 4 * 100 : null;
  };
  const isRecent = (date: string, days: number) => localDay(new Date(date)) >= offsetDay(today, 1 - days) && Date.parse(date) <= nowMs;
  const totalMinutes = (days?: number) => [...credits.values()].filter(c => !days || isRecent(c.at, days)).reduce((n, c) => n + numeric(c.minutes), 0);
  const totalSeconds = (days?: number) => sessions.filter(s => !days || isRecent(s.created_at, days)).reduce((n, s) => n + numeric(s.seconds), 0);
  const efficacy = (days?: number) => mean([...reviews.values()].filter(r => !days || isRecent(r.created_at, days)).map(reviewScore).filter((v): v is number => v !== null));
  const completedEpisodes = new Set([...credits.keys(), ...attempts.filter(a => a.status === 'finalized').map(a => a.episode_id)]);
  const activities: DashboardActivity[] = [], awaitingReview: DashboardActivity[] = [];
  const courses = courseRows.map(c => {
    const courseSeries = [...series.values()].filter(s => s.course_id === c.id);
    const courseEpisodes = new Set([...episodes.values()].filter(e => series.get(e.series_id)?.course_id === c.id).map(e => e.id));
    const assignedEpisodes = new Set(assignments.filter(a => courseEpisodes.has(a.episode_id)).map(a => a.episode_id));
    const completed = [...assignedEpisodes].filter(id => completedEpisodes.has(id)).length;
    const levels = [...new Set([...episodes.values()].filter(e => courseEpisodes.has(e.id)).map(e => e.level))];
    const portal = PORTAL_ORDER.find(slug => slug === c.slug) || 'stark-english';
    const href = options.courseHrefs && c.id in options.courseHrefs ? safeLearningHref(options.courseHrefs[c.id])
      : PORTAL_ORDER.some(slug => slug === c.slug) ? `/courses/${c.slug}` : courseSeries[0] ? `/series/${courseSeries[0].id}` : '/courses';
    return {id: c.id, title: c.title, description: c.description, portal, href, assigned: assignedEpisodes.size, completed,
      progress: missing.has('Atividades') || missing.has('Tentativas') ? null : ratio(completed, assignedEpisodes.size), level: levels.join(' · ')};
  });
  const courseById = new Map(courses.map(c => [c.id, c]));
  for (const a of assignmentOkay ? assignments : []) {
    const e = episodes.get(a.episode_id)!;
    const c = courseById.get(series.get(e.series_id)!.course_id)!;
    const status = latest.get(a.id)?.status || 'not_started';
    if (status === 'finalized' || (status === 'not_started' && credits.has(a.episode_id))) continue;
    const linkedHomework = records.homework.find(h => h.assignment_id === a.id);
    const homeworkMeeting = linkedHomework ? records.meetings.find(m => m.id === linkedHomework.due_meeting && m.status !== 'cancelled') : undefined;
    const activity: DashboardActivity = {id: a.id, courseId: c.id, courseTitle: c.title, title: e.title, code: e.code, kind: 'lesson', status,
      dueAt: a.due_at || homeworkMeeting?.starts_at || null, minutes: e.minutes, href: safeLearningHref(options.assignmentHrefs?.[a.id]) || `/lessons/${a.id}`,
      ...(linkedHomework ? {detail: linkedHomework.label} : {})};
    (status === 'submitted' || status === 'claimed' ? awaitingReview : activities).push(activity);
  }
  const contractCourse = new Map(records.contracts.filter(c => courseIds.has(c.course_id)).map(c => [c.id, c.course_id]));
  for (const m of unique(records.meetings)) {
    const c = courseById.get(contractCourse.get(m.contract_id) || '');
    if (!c || m.status !== 'scheduled' || (validTime(m.starts_at) ?? 0) < nowMs) continue;
    activities.push({id: `meeting-${m.id}`, courseId: c.id, courseTitle: c.title, title: 'Encontro com o professor', code: '', kind: 'meeting', status: 'scheduled', dueAt: m.starts_at, minutes: m.minutes, href: '/learning'});
  }
  for (const h of unique(records.homework).filter(h => !h.assignment_id)) {
    const m = records.meetings.find(m => m.id === h.due_meeting && m.status === 'scheduled');
    const c = m ? courseById.get(contractCourse.get(m.contract_id) || '') : undefined;
    if (!m || !c || (validTime(m.starts_at) ?? 0) < nowMs) continue;
    activities.push({id: `homework-${h.id}`, courseId: c.id, courseTitle: c.title, title: h.label, code: '', kind: 'homework', status: 'not_started', dueAt: m.starts_at, minutes: 0, href: '/learning'});
  }
  const priority = (a: DashboardActivity) => a.status === 'revision_requested' ? 0 : a.dueAt && Date.parse(a.dueAt) < nowMs ? 1 : a.status === 'draft' ? 2 : 3;
  activities.sort((a, b) => priority(a) - priority(b) || (validTime(a.dueAt) ?? Infinity) - (validTime(b.dueAt) ?? Infinity) || a.title.localeCompare(b.title));
  awaitingReview.sort((a, b) => (validTime(a.dueAt) ?? Infinity) - (validTime(b.dueAt) ?? Infinity));
  const days = new Set(records.days.map(d => d.activity_day).filter(d => d <= today));
  let streak = 0, day = days.has(today) ? today : offsetDay(today, -1);
  while (days.has(day)) {streak++; day = offsetDay(day, -1);}
  const due = assignments.filter(a => a.due_at && Date.parse(a.due_at) <= nowMs && isRecent(a.due_at, 30));
  const onTime = due.filter(a => attempts.some(t => t.assignment_id === a.id && t.submitted_at && Date.parse(t.submitted_at) <= Date.parse(a.due_at!))).length;
  const creditOkay = !missing.has('Créditos'), workOkay = !missing.has('Tempo de estudo') && !missing.has('Atividades'), reviewOkay = !missing.has('Avaliações') && !missing.has('Tentativas');
  return {name: records.name || 'Aluno', goal: records.goal, asOf, preview: Boolean(options.preview), courses, activities, awaitingReview, unavailable: [...missing], metrics: {
    investedHours: workOkay ? totalSeconds() / 3600 : null, acquiredHours: creditOkay ? totalMinutes() / 60 : null,
    completed: creditOkay && assignmentOkay ? completedEpisodes.size : null, assigned: assignmentOkay ? new Set(assignments.map(a => a.episode_id)).size : null,
    efficiency: creditOkay && workOkay ? ratio(totalMinutes(), totalSeconds() / 60) : null, efficacy: reviewOkay ? efficacy() : null,
    efficiency21: creditOkay && workOkay ? ratio(totalMinutes(21), totalSeconds(21) / 60) : null,
    efficiency42: creditOkay && workOkay ? ratio(totalMinutes(42), totalSeconds(42) / 60) : null,
    efficacy21: reviewOkay ? efficacy(21) : null, efficacy42: reviewOkay ? efficacy(42) : null,
    streak: missing.has('Dias de estudo') ? null : streak, activeDays30: missing.has('Dias de estudo') ? null : [...days].filter(d => d >= offsetDay(today, -29)).length,
    homework: assignmentOkay ? ratio(onTime, due.length) : null, homeworkDue: due.length, homeworkOnTime: onTime,
    waiting: assignmentOkay ? awaitingReview.length : null
  }};
}
