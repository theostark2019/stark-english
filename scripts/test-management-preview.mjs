import assert from 'node:assert/strict';
import {loadProjectModule} from './load-project-module.mjs';
const {initialWorkspace, applyCommand, activeCourses, canSeeFinance} = loadProjectModule('src/lib/management-preview.ts');
let state = initialWorkspace();
let sequence = 0;
let checks = 0;
const at = '2026-12-07T14:00:00Z';
const act = (command, role = 'Principal') => {
  state = applyCommand(state, role, command, at, `test-${++sequence}`);
  for (const e of state.enrollments) {
    assert.ok(state.people.some(p => p.id === e.personId));
    assert.ok(state.offers.some(o => o.id === e.offerId));
  }
  assert.equal(new Set(state.people.map(p => p.id)).size, state.people.length);
  assert.equal(new Set(state.events.map(e => e.id)).size, state.events.length);
  checks++;
};
const reject = (command, role, message) => {
  const before = JSON.stringify(state);
  assert.throws(() => applyCommand(state, role, command, at, `test-${++sequence}`), message);
  assert.equal(JSON.stringify(state), before, 'Rejected commands must leave the input unchanged');
  checks++;
};

assert.equal(state.people.filter(p => p.isStudent).length, 6);
assert.ok(state.courses.length > 4);
assert.equal(activeCourses(state, 'pedro').length, 0, 'A receipt awaiting review must not grant access');

act({type: 'student.create', person: {name: 'Pessoa de Teste', email: 'test@example.com', phone: '', level: 'A2', program: 'AgroEnglish', goal: 'Teste de cadastro'}, offerId: 'o-agro'});
const student = state.people.find(p => p.email === 'test@example.com');
assert.ok(student?.isStudent);
assert.equal(activeCourses(state, student.id).length, 0);
reject({type: 'student.create', person: {...student, email: 'TEST@example.com'}, offerId: ''}, 'Principal', /já tem cadastro/);

act({type: 'course.create', course: {title: 'Curso de Teste', program: 'AgroEnglish', level: 'B1', description: 'Uma sequência criada no teste.', status: 'Rascunho'}});
const courseId = state.courses[0].id;
const courseFields = {title: 'Curso de Teste', program: 'AgroEnglish', level: 'B1', description: 'Uma sequência criada no teste.', status: 'Publicado'};
reject({type: 'course.update', courseId, course: courseFields}, 'Principal', /pelo menos uma aula/);
act({type: 'module.create', courseId, title: 'Módulo de Teste'});
const moduleId = state.courses[0].modules[0].id;
reject({type: 'lesson.create', courseId, moduleId, lesson: {title: 'Vídeo inseguro', minutes: 10, kind: 'Vídeo', content: '', videoUrl: 'javascript:alert(1)'}}, 'Principal', /HTTPS/);
act({type: 'lesson.create', courseId, moduleId, lesson: {title: 'Aula de Teste', minutes: 25, kind: 'Texto', content: 'Uma atividade de exemplo.', videoUrl: ''}}, 'Professor');
const draftId = state.courses[0].modules[0].lessons[0].id;
const draftFields = {title: 'Aula de Teste', minutes: 25, kind: 'Texto', content: 'Instruções revisadas.', videoUrl: ''};
act({type: 'lesson.update', courseId, moduleId, lessonId: draftId, lesson: draftFields}, 'Professor');
assert.equal(state.courses[0].modules[0].lessons.length, 1, 'Editing a draft must not duplicate the lesson');
assert.equal(state.courses[0].modules[0].lessons[0].content, 'Instruções revisadas.');
reject({type: 'lesson.update', courseId, moduleId, lessonId: draftId, lesson: {...draftFields, kind: 'Vídeo', videoUrl: 'javascript:alert(1)'}}, 'Professor', /HTTPS/);
const originalCourse = state.courses.find(c => c.id === 'c-stark');
reject({type: 'lesson.update', courseId: originalCourse.id, moduleId: originalCourse.modules[0].id, lessonId: originalCourse.modules[0].lessons[0].id, lesson: draftFields}, 'Principal', /plataforma original/);
reject({type: 'lesson.create', courseId, moduleId, lesson: {...draftFields, source: originalCourse.modules[0].lessons[0].source}}, 'Principal', /sem criar uma cópia/);
act({type: 'course.update', courseId, course: courseFields});
assert.equal(state.courses[0].status, 'Publicado');
assert.equal(state.courses[0].modules[0].lessons[0].title, 'Aula de Teste');
reject({type: 'course.create', course: {...courseFields, status: 'Rascunho'}}, 'Comercial', /cadastro de cursos/);

act({type: 'offer.create', offer: {title: 'Oferta de Teste', type: 'Curso', courseIds: [courseId], priceCents: 25000, accessDays: 30, graceDays: 5, hours: 0, visibilities: ['Pública', 'Por link privado', 'Só a equipe', 'Só para alunos matriculados']}});
const offerId = state.offers[0].id;
assert.equal(state.offers[0].visibilities.length, 4);
reject({type: 'offer.create', offer: {...state.offers[0], priceCents: -1}}, 'Principal', /preço válido/);

const peopleBefore = state.people.length;
act({type: 'lead.create', person: {...student, isStudent: undefined}, lead: {offerId, source: 'Site', owner: 'Equipe comercial', nextAction: 'Conversar sobre a oferta', nextDate: '2026-12-08'}}, 'Comercial');
const leadId = state.leads[0].id;
assert.equal(state.people.length, peopleBefore, 'CRM must reuse the existing person');
reject({type: 'lead.move', leadId, stage: 'Perdido'}, 'Comercial', /motivo da perda/);
act({type: 'lead.move', leadId, stage: 'Ganho'}, 'Comercial');
const enrollmentId = state.leads[0].enrollmentId;
const numberAfterWin = state.enrollments.length;
const enrollment = () => state.enrollments.find(e => e.id === enrollmentId);
assert.equal(enrollment().status, 'Pendente');
assert.equal(enrollment().paymentStatus, 'Pendente');
assert.equal(activeCourses(state, student.id).some(c => c.id === courseId), false);
act({type: 'lead.move', leadId, stage: 'Ganho'}, 'Comercial');
assert.equal(state.enrollments.length, numberAfterWin, 'Repeated conversion must not create another enrollment');
act({type: 'receipt.send', enrollmentId}, 'Administrativo');
assert.equal(enrollment().paymentStatus, 'Em análise');
assert.equal(enrollment().status, 'Pendente', 'Receipt alone must not activate access');
reject({type: 'payment.confirm', enrollmentId}, 'Comercial', /Somente Principal ou Administrativo/);
reject({type: 'access.grant', enrollmentId, reason: 'Teste de exceção'}, 'Administrativo', /Somente o Principal/);
act({type: 'payment.confirm', enrollmentId}, 'Administrativo');
assert.equal(enrollment().status, 'Ativa');
assert.equal(activeCourses(state, student.id).some(c => c.id === courseId), true);
const eventsAfterPayment = state.events.length;
act({type: 'payment.confirm', enrollmentId}, 'Administrativo');
assert.equal(state.events.length, eventsAfterPayment, 'Repeat confirmation must be idempotent');
assert.equal(canSeeFinance('Administrativo'), false);
assert.equal(canSeeFinance('Comercial'), false);
assert.equal(canSeeFinance('Principal'), true);

reject({type: 'access.grant', enrollmentId: 'en-beatriz', reason: ''}, 'Principal', /motivo/);
act({type: 'access.grant', enrollmentId: 'en-beatriz', reason: 'Teste de liberação excepcional'});
assert.equal(state.enrollments.find(e => e.id === 'en-beatriz').paymentStatus, 'Pendente');
assert.equal(state.enrollments.find(e => e.id === 'en-beatriz').status, 'Ativa');
assert.ok(state.events.some(e => e.actor === 'Principal' && e.at === at && e.text.includes('Teste de liberação excepcional')));
console.log(`PASS: ${checks} domain operations and rejection scenarios; course authoring, linked CRM/person/enrollment flow, payment gating, role simulation, audit and duplicate protection.`);
