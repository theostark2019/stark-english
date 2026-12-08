import assert from 'node:assert/strict';
import {loadProjectModule} from './load-project-module.mjs';
const {buildStudentDashboard, emptyDashboardRecords, safeLearningHref} = loadProjectModule('src/lib/student-dashboard.ts');
const {getStudentDashboard} = loadProjectModule('src/lib/student-dashboard-data.ts', {'server-only': {}});
const {getPreviewStudentDashboard} = loadProjectModule('src/lib/student-dashboard-preview.ts');
const {publicLibraryItems, libraryView, previewLibraryLinks} = loadProjectModule('src/lib/course-library.ts');
const {previewLibraryItems} = loadProjectModule('src/lib/course-library-preview.ts');
const {initialWorkspace, applyCommand} = loadProjectModule('src/lib/management-preview.ts');
const now = new Date('2026-12-07T15:00:00Z');
const records = emptyDashboardRecords();
records.name = 'Aluno Teste';
records.courses = [{id: 'c1', slug: 'stark-english', title: 'Stark English', description: ''}, {id: 'c2', slug: 'agroenglish', title: 'AgroEnglish', description: ''}];
records.series = [{id: 's1', course_id: 'c1', name: 'SVO'}, {id: 's2', course_id: 'c2', name: 'Agro'}, {id: 's3', course_id: 'not-enrolled', name: 'Other'}];
records.episodes = [1,2,3,4,5,6].map(n => ({id: `e${n}`, series_id: n <= 2 ? 's1' : n === 6 ? 's3' : 's2', code: `CODE-${n}`, title: `Lesson ${n}`, level: 'A1', minutes: 60}));
records.assignments = [
  {id: 'a1', episode_id: 'e1', due_at: '2026-12-05T15:00:00Z'},
  {id: 'a2', episode_id: 'e2', due_at: '2026-12-06T15:00:00Z'},
  {id: 'a3', episode_id: 'e3', due_at: '2026-12-08T15:00:00Z'},
  {id: 'a4', episode_id: 'e4', due_at: '2026-12-02T15:00:00Z'},
  {id: 'a5', episode_id: 'e5', due_at: '2026-12-09T15:00:00Z'},
  {id: 'a6', episode_id: 'e6', due_at: null},
];
records.attempts = [
  {id: 't1', assignment_id: 'a1', episode_id: 'e1', status: 'finalized', submitted_at: '2026-12-04T10:00:00Z', finalized_at: '2026-12-04T15:00:00Z', created_at: '2026-12-01T15:00:00Z'},
  {id: 't2-old', assignment_id: 'a2', episode_id: 'e2', status: 'submitted', submitted_at: '2026-11-29T10:00:00Z', finalized_at: null, created_at: '2026-11-28T15:00:00Z'},
  {id: 't2', assignment_id: 'a2', episode_id: 'e2', status: 'revision_requested', submitted_at: null, finalized_at: null, created_at: '2026-12-06T18:00:00Z'},
  {id: 't3', assignment_id: 'a3', episode_id: 'e3', status: 'draft', submitted_at: null, finalized_at: null, created_at: '2026-12-06T15:00:00Z'},
  {id: 't4', assignment_id: 'a4', episode_id: 'e4', status: 'submitted', submitted_at: '2026-12-03T15:00:00Z', finalized_at: null, created_at: '2026-12-01T15:00:00Z'},
];
records.credits = [{episode_id: 'e1', minutes: 60, at: '2026-11-10T15:00:00Z', source: 'legacy'}, {episode_id: 'e1', minutes: 60, at: '2026-12-04T15:00:00Z', source: 'lms'}, {episode_id: 'e6', minutes: 600, at: '2026-12-01T15:00:00Z', source: 'lms'}];
records.sessions = [{id: 'work1', assignment_id: 'a1', seconds: 3600, created_at: '2026-12-01T15:00:00Z'}, {id: 'work2', assignment_id: 'a2', seconds: 1800, created_at: '2026-12-02T15:00:00Z'}, {id: 'work3', assignment_id: 'a3', seconds: 1800, created_at: '2026-12-03T15:00:00Z'}];
records.reviews = [{id: 'r1', attempt_id: 't1', rubric_scores: {task: 3, communication: 3, language: 3}, outcome: 'finalized', created_at: '2026-12-04T15:00:00Z'}, {id: 'r1-old', attempt_id: 't1', rubric_scores: {task: 4}, outcome: 'finalized', created_at: '2026-12-03T15:00:00Z'}, {id: 'not-final', attempt_id: 't4', rubric_scores: {task: 4}, outcome: 'revision_requested', created_at: '2026-12-04T15:00:00Z'}];
records.days = ['2026-12-07','2026-12-06','2026-12-05','2026-12-03','2026-12-08'].map(activity_day => ({activity_day}));
records.contracts = [{id: 'contract1', course_id: 'c1'}];
records.meetings = [{id: 'm1', contract_id: 'contract1', starts_at: '2026-12-08T18:00:00Z', minutes: 60, status: 'scheduled'}, {id: 'cancelled', contract_id: 'contract1', starts_at: '2026-12-08T19:00:00Z', minutes: 60, status: 'cancelled'}];
records.homework = [{id: 'h1', assignment_id: 'a2', due_meeting: 'm1', label: 'Revise e envie', amount: 1, unit: 'lesson'}, {id: 'h2', assignment_id: null, due_meeting: 'm1', label: 'Preparar apresentação', amount: 1, unit: 'activity'}];
const dashboard = buildStudentDashboard(records, now);
assert.equal(dashboard.courses.length, 2, 'All enrolled courses must remain on the dashboard');
assert.equal(dashboard.courses[0].progress, 50);
assert.equal(dashboard.courses[1].progress, 0);
assert.equal(dashboard.metrics.assigned, 5, 'Uncontracted courses must not contribute activities');
assert.equal(dashboard.metrics.completed, 1);
assert.equal(dashboard.metrics.acquiredHours, 1, 'Both ledgers must credit an episode only once');
assert.equal(dashboard.metrics.investedHours, 2);
assert.equal(dashboard.metrics.efficiency, 50);
assert.equal(dashboard.metrics.efficiency21, 0, 'A later duplicate credit must not inflate recent progress');
assert.equal(dashboard.metrics.efficiency42, 50);
assert.equal(dashboard.metrics.efficacy, 75, 'Only the latest final review per attempt contributes');
assert.equal(dashboard.metrics.streak, 3);
assert.equal(dashboard.metrics.activeDays30, 4, 'Future activity days must not count');
assert.equal(dashboard.metrics.homeworkDue, 3);
assert.equal(dashboard.metrics.homeworkOnTime, 2, 'Earlier on-time submission remains valid after a requested revision');
assert.equal(dashboard.metrics.homework, 67);
assert.equal(dashboard.activities[0].id, 'a2', 'A requested revision must become a next action');
assert.equal(dashboard.activities.filter(a => a.id === 'a2').length, 1, 'Linked homework must not duplicate an assigned lesson');
assert.equal(dashboard.awaitingReview.length, 1);
assert.ok(!dashboard.activities.some(a => a.id === 'a4'), 'Submitted work belongs in the review queue, not the to-do list');
assert.ok(dashboard.activities.some(a => a.kind === 'meeting'));
assert.ok(!dashboard.activities.some(a => a.id === 'meeting-cancelled'));
assert.ok(dashboard.activities.some(a => a.id === 'homework-h2'));
assert.equal(dashboard.activities.find(a => a.id === 'a3').href, '/lessons/a3', 'Assigned work must use the existing persistent player');
const migratedCredit = buildStudentDashboard({...records, attempts: records.attempts.filter(a=>a.assignment_id!=='a1')}, now);
assert.ok(!migratedCredit.activities.some(a=>a.id==='a1'), 'An already credited legacy lesson must not be reintroduced as an unstarted task');
const localBoundary = buildStudentDashboard(records, new Date('2026-12-08T01:00:00Z'));
assert.equal(localBoundary.metrics.streak, 3, 'Dates must use Sao Paulo, before local midnight');
const noToday = buildStudentDashboard({...records, days: [{activity_day: '2026-12-06'}, {activity_day: '2026-12-05'}]}, now);
assert.equal(noToday.metrics.streak, 2, 'Yesterday may continue the current streak');
const zero = buildStudentDashboard(emptyDashboardRecords(), now);
assert.equal(zero.courses.length, 0);
assert.equal(zero.metrics.investedHours, 0);
assert.equal(zero.metrics.efficiency, null);
assert.equal(zero.metrics.efficacy, null);
assert.equal(zero.metrics.homework, null);
const unavailable = buildStudentDashboard({...records, unavailable: ['Tempo de estudo', 'Créditos', 'Tentativas']}, now);
for (const key of ['investedHours','acquiredHours','efficiency','efficacy','homework','waiting']) assert.equal(unavailable.metrics[key], null, `${key} must not turn a query failure into zero`);
assert.equal(unavailable.courses[0].progress, null);
assert.ok(!unavailable.activities.some(a => a.kind === 'lesson'), 'Unknown attempt states must not be presented as not started');
assert.equal(safeLearningHref('/episodes/original-episode'), '/episodes/original-episode');
assert.equal(safeLearningHref('javascript:alert(1)'), null);
assert.equal(safeLearningHref('//external.example/courses'), null);
assert.equal(safeLearningHref('/courses/\\external.example'), null);
assert.equal(safeLearningHref('/courses/stark-english/svo/lesson-1'), '/courses/stark-english/svo/lesson-1');

function fakeDatabase(tables, failures = new Set(), authored = {programIds:[],courses:[]}) {
  const reads = [];
  class Query {
    constructor(table) {this.table = table; this.filters = []; this.columns = '';}
    select(columns) {this.columns = columns; return this;}
    eq(field, value) {this.filters.push({op: 'eq', field, value}); return this;}
    in(field, values) {this.filters.push({op: 'in', field, value: values}); return this;}
    order() {return this;}
    limit() {return this;}
    response(start, end, single = false) {
      reads.push({table: this.table, columns: this.columns, filters: this.filters, start, end});
      if (failures.has(this.table)) return {data: null, error: {message: 'private database details must not escape'}};
      const rows = (tables[this.table] || []).filter(row => this.filters.every(f => f.op === 'eq' ? row[f.field] === f.value : f.value.includes(row[f.field]))).slice(start, end + 1);
      return {data: single ? rows[0] || null : rows, error: null};
    }
    async range(start, end) {return this.response(start, end);}
    async maybeSingle() {return this.response(0, 0, true);}
  }
  return {client: {from: table => new Query(table), rpc:async(name,payload)=>{assert.equal(name,'authoring_learning');assert.deepEqual(JSON.parse(JSON.stringify(payload)),{p_action:'dashboard',p_data:{}});return failures.has(name)?{data:null,error:{message:'unavailable'}}:{data:authored,error:null};}}, reads};
}
const sid = 'authenticated-student';
const own = rows => rows.map(row => ({...row, student_id: sid}));
const dbRows = {
  enrollments: [...own([{course_id:'c1'}, {course_id:'c2'}]), {student_id: 'someone-else', course_id: 'private-course'}],
  profiles: [{id: sid, full_name: 'Aluno Autenticado'}],
  courses: [...records.courses, {id:'private-course', slug:'private', title:'PRIVATE COURSE', description:''}],
  series: records.series, episodes: records.episodes,
  lesson_assignments: [...own(records.assignments), {id:'other-assignment',student_id:'someone-else',episode_id:'e1'}],
  lesson_attempts: own(records.attempts),
  credit_ledger: own([{id:'cl1', episode_id:'e1', minutes:60, awarded_at:'2026-11-10T15:00:00Z'}]),
  lesson_completion_credits: own([{id:'cl2', episode_id:'e1', minutes:60, credited_at:'2026-12-04T15:00:00Z'}]),
  stark02_work_sessions: own(Array.from({length:1001}, (_,i)=>({id:`session-${i}`,assignment_id:'a1',seconds:60,created_at:'2026-12-01T15:00:00Z'}))),
  student_learning_days: own(records.days), lesson_reviews: records.reviews,
  stark02_contracts: own(records.contracts), stark02_meetings: own(records.meetings), stark02_homework: own(records.homework),
};
const db = fakeDatabase(dbRows);
const loaded = await getStudentDashboard(db.client, sid, now);
const authoredDb=fakeDatabase({...dbRows,enrollments:[]},new Set(),{programIds:['c1'],courses:[{id:'new-course',title:'A new contracted course',description:'Course',programSlug:'agroenglish',level:'A1',revision:1,lessons:[{id:'e1'},{id:'e2'}]}]});
const authoredDashboard=await getStudentDashboard(authoredDb.client,sid,now);
assert.equal(authoredDashboard.courses.length,1,'An authored enrollment appears as its actual course, not a whole program');
assert.equal(authoredDashboard.courses[0].id,'new-course');
assert.equal(authoredDashboard.courses[0].href,'/learning/courses/new-course');
assert.ok([...authoredDashboard.activities,...authoredDashboard.awaitingReview].filter(a=>a.kind==='lesson').every(a=>a.courseId==='new-course'),'Activities are grouped under the contracted course');
await assert.rejects(()=>getStudentDashboard(fakeDatabase(dbRows,new Set(['authoring_learning'])).client,sid,now),/cursos publicados/);
assert.equal(loaded.name, 'Aluno Autenticado');
assert.equal(loaded.courses.length, 2);
assert.ok(!JSON.stringify(loaded).includes('PRIVATE COURSE'));
assert.equal(Math.round(loaded.metrics.investedHours * 60), 1001, 'Pagination must retain records beyond the first 1000');
assert.equal(db.reads.filter(q => q.table === 'stark02_work_sessions').length, 2);
const ownerTables = ['enrollments','lesson_assignments','lesson_attempts','credit_ledger','lesson_completion_credits','stark02_work_sessions','student_learning_days','stark02_contracts','stark02_meetings','stark02_homework','student_learning_goals'];
for (const query of db.reads.filter(q => ownerTables.includes(q.table))) assert.ok(query.filters.some(f => f.field === 'student_id' && f.value === sid), `${query.table} must use the authenticated student`);
assert.ok(db.reads.every(q => !q.columns.includes('*') && !q.columns.includes('price_cents') && !q.columns.includes('lesson_body') && !q.columns.includes('feedback')), 'The dashboard must not fetch financial values or copy lesson bodies');
const partialDb = fakeDatabase(dbRows, new Set(['stark02_work_sessions']));
const partial = await getStudentDashboard(partialDb.client, sid, now);
assert.equal(partial.courses.length, 2);
assert.equal(partial.metrics.investedHours, null);
assert.equal(partial.metrics.efficiency, null);
assert.ok(partial.unavailable.includes('Tempo de estudo'));
const failedCore = fakeDatabase(dbRows, new Set(['enrollments']));
await assert.rejects(() => getStudentDashboard(failedCore.client, sid, now), /seus cursos/);
assert.ok(!JSON.stringify(partial).includes('private database details'));
await assert.rejects(() => getStudentDashboard(db.client, '', now), /Entre/);
const state = initialWorkspace();
const agroPreview = getPreviewStudentDashboard(state, state.people.find(p=>p.id==='ana'), now);
assert.ok(agroPreview.activities.some(a=>a.code==='AGRO-A1-02' && a.href.startsWith('/episodes/')), 'Existing Agribiology must retain its original episode route in the shared preview');
const pendingPreview = getPreviewStudentDashboard(state, state.people.find(p=>p.id==='pedro'), now);
assert.equal(pendingPreview.courses.length, 0, 'A sent receipt alone must not expose a course on the dashboard');
const twoCourses = applyCommand(state, 'Principal', {type:'enrollment.create',personId:'ana',offerId:'o-stark'}, now.toISOString(), 'multi-course');
const newEnrollment = twoCourses.enrollments.find(e=>e.personId==='ana'&&e.offerId==='o-stark');
const confirmed = applyCommand(twoCourses, 'Administrativo', {type:'payment.confirm',enrollmentId:newEnrollment.id}, now.toISOString(), 'confirm-multi');
const preview = getPreviewStudentDashboard(confirmed, confirmed.people.find(p=>p.id==='ana'), now);
assert.equal(preview.courses.length, 2, 'The same preview dashboard must show every released course');
assert.equal(preview.preview, true);
assert.ok(preview.activities.every(a => a.href.startsWith('/courses/') || a.href.startsWith('/episodes/')), 'Preview examples must link to original lessons, never fabricated persistent assignments');
const publicCatalog = [
  {id:'stark',slug:'stark-english',title:'Stark English',description:'Conversação',episodeCount:60,publishedCount:20,seriesCount:2,series:[{name:'SVO',levels:['A1','A2']}],publishedEpisodes:[]},
  {id:'agro',slug:'agroenglish',title:'AgroEnglish',description:'Campo',episodeCount:144,publishedCount:12,seriesCount:8,series:[{name:'Foundations',levels:['A1']}],publishedEpisodes:[]},
  {id:'business',slug:'business-english',title:'Business English',description:'Trabalho',episodeCount:0,publishedCount:0,seriesCount:0,series:[],publishedEpisodes:[]},
];
const library = publicLibraryItems(publicCatalog, {signedIn:true,enrolled:['stark-english','agroenglish'],pending:{slug:'business-english',courseId:'business',title:'Business English'}});
assert.equal(library.length, 3, 'Browsing must show only programmes returned by the public catalogue, not invent missing ones');
assert.equal(library.filter(c=>c.owned).length, 2, 'My library must retain every contracted programme');
assert.ok(library.find(c=>c.slug==='business-english').pending);
assert.equal(library.find(c=>c.slug==='business-english').owned, false, 'A pending request must not appear as paid access');
assert.equal(library.find(c=>c.slug==='agroenglish').href, '/courses/agroenglish', 'Library entry must open the existing streaming course route');
assert.ok(publicLibraryItems(publicCatalog,{signedIn:false,enrolled:['stark-english'],pending:null}).every(c=>!c.owned), 'Anonymous browsing must not claim an enrollment');
assert.equal(libraryView('mine'), 'mine');
assert.equal(libraryView('https://external.example'), 'explore');
assert.equal(libraryView(['mine','explore']), 'explore');
const previewLinks = previewLibraryLinks('ana');
assert.equal(previewLinks.mine, '/gestao/portal/ana?library=mine');
assert.equal(previewLinks.explore, '/gestao/portal/ana?library=explore');
assert.equal(previewLinks.dashboard, '/gestao/portal/ana');
assert.equal(previewLibraryItems(state, state.people.find(p=>p.id==='pedro')).mine.length, 0, 'A receipt alone must not add a preview library item');
const libraryPreview = previewLibraryItems(confirmed, confirmed.people.find(p=>p.id==='ana'));
assert.equal(libraryPreview.mine.length, 2);
assert.equal(libraryPreview.mine.find(c=>c.id==='c-stark').href, '/courses/stark-english/catalog/svo');
assert.equal(libraryPreview.explore.length, 4, 'The four public programmes stay available for discovery');
assert.ok(!JSON.stringify(libraryPreview).includes('priceCents'), 'The discovery view must not serialize private offer prices');
console.log('PASS: multi-course dashboard, actionable work/review separation, calendar KPIs, credit deduplication, partial failures, authenticated ownership, pagination, payment-gated shared preview and library/discovery navigation.');
