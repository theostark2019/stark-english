import {activeCourses, type Person, type Workspace} from './management-preview';
import {buildStudentDashboard, emptyDashboardRecords, safeLearningHref} from './student-dashboard';
import {localDay, offsetDay} from './supervision';

/** Fictional activity examples for the existing fictional students; never written to the LMS. */
export function getPreviewStudentDashboard(state: Workspace, person: Person, now = new Date()) {
  const records = emptyDashboardRecords();
  records.name = person.name;
  records.goal = person.goal || null;
  const courseHrefs: Record<string, string | null> = {}, assignmentHrefs: Record<string, string> = {};
  const sample = ['ana', 'lucas', 'marina', 'pedro', 'beatriz', 'rafael'].includes(person.id);
  const ago = (days: number) => new Date(now.getTime() - days * 86400000).toISOString();
  for (const course of activeCourses(state, person.id)) {
    const slug = ({'Stark English': 'stark-english', AgroEnglish: 'agroenglish', 'Business English': 'business-english', 'Med-English': 'med-english'} as Record<string, string>)[course.program] || 'stark-english';
    records.courses.push({id: course.id, slug, title: course.title, description: course.description});
    const seriesId = `preview-series-${course.id}`;
    records.series.push({id: seriesId, course_id: course.id, name: course.title});
    courseHrefs[course.id] = safeLearningHref(course.source?.route);
    if (!sample) continue;
    const units = course.modules.flatMap(m => m.lessons).filter(l => l.source?.status === 'published' && safeLearningHref(l.source.route)).slice(0, 4);
    for (const [index, lesson] of units.entries()) {
      const id = `preview-${person.id}-${lesson.id}`;
      const minutes = lesson.minutes || 30;
      const dueAt = ago(index === 0 ? 3 : index === 1 ? -1 : index === 2 ? -3 : -2);
      const status = ['finalized', 'draft', 'not_started', 'submitted'][index];
      records.episodes.push({id: lesson.id, series_id: seriesId, title: lesson.title, code: lesson.source!.code, level: lesson.source!.level, minutes});
      records.assignments.push({id, episode_id: lesson.id, due_at: dueAt});
      assignmentHrefs[id] = lesson.source!.route!;
      if (status !== 'not_started') records.attempts.push({id: `attempt-${id}`, assignment_id: id, episode_id: lesson.id, status, created_at: ago(index === 0 ? 7 : 2), submitted_at: ['finalized', 'submitted'].includes(status) ? ago(index === 0 ? 5 : 1) : null, finalized_at: status === 'finalized' ? ago(4) : null});
      if (status === 'finalized') {
        records.credits.push({episode_id: lesson.id, minutes, at: ago(4), source: 'lms'});
        records.reviews.push({id: `review-${id}`, attempt_id: `attempt-${id}`, rubric_scores: {task: 3, communication: 3, language: 2}, outcome: 'finalized', created_at: ago(4)});
      }
      if (status !== 'not_started') records.sessions.push({id: `session-${id}`, assignment_id: id, seconds: Math.round(minutes * 60 * (index === 0 ? 1.2 : .35)), created_at: ago(index === 0 ? 6 : 1)});
    }
  }
  if (sample && records.assignments.length) records.days = [0, 1, 2, 4, 6, 9, 12, 18, 25, 35].map(n => ({activity_day: offsetDay(localDay(now), -n)}));
  return buildStudentDashboard(records, now, {preview: true, courseHrefs, assignmentHrefs});
}
