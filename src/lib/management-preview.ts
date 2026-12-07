/** Browser-local test people and payments, crossed with the existing learning catalog. */
import type {CatalogCourseSource, CatalogLessonSource} from './catalog-types';
import {integrateExistingCatalog} from './existing-learning-catalog';
export const PROGRAMS = ['Stark English', 'AgroEnglish', 'Business English', 'Med-English'] as const;
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const SALES_STAGES = ['Novo lead', 'Contato feito', 'Qualificado', 'Diagnóstico / aula teste', 'Proposta enviada', 'Negociação', 'Matrícula pendente', 'Ganho', 'Perdido', 'Nutrição'] as const;
export const VISIBILITIES = ['Pública', 'Por link privado', 'Só a equipe', 'Só para alunos matriculados'] as const;
export const OFFER_TYPES = ['Curso', 'Atendimento mensal', 'Pacote de horas', 'Aulão', 'Material', 'Atendimento assíncrono', 'Pacote'] as const;
export const DEMO_ROLES = ['Principal', 'Administrativo', 'Comercial', 'Professor'] as const;
export type DemoRole = typeof DEMO_ROLES[number];
export type SalesStage = typeof SALES_STAGES[number];
export type Visibility = typeof VISIBILITIES[number];
export type Person = { id: string; name: string; email: string; phone: string; level: string; program: string; goal: string; isStudent: boolean };
export type CourseLesson = { id: string; title: string; minutes: number; kind: 'Texto' | 'Vídeo' | 'Atividade' | 'Encontro ao vivo'; content: string; videoUrl: string; source?: CatalogLessonSource };
export type CourseModule = { id: string; title: string; lessons: CourseLesson[]; sourceKey?: string };
export type ManagedCourse = { id: string; title: string; program: string; level: string; description: string; status: 'Rascunho' | 'Publicado'; modules: CourseModule[]; source?: CatalogCourseSource; locallyEdited?: boolean };
export type Offer = { id: string; title: string; type: typeof OFFER_TYPES[number]; courseIds: string[]; priceCents: number; accessDays: number; graceDays: number; hours: number; visibilities: Visibility[] };
export type Lead = { id: string; personId: string; stage: SalesStage; offerId: string; source: string; owner: string; nextAction: string; nextDate: string; lossReason: string; enrollmentId?: string };
export type Enrollment = { id: string; personId: string; offerId: string; status: 'Pendente' | 'Ativa' | 'Em regularização' | 'Suspensa'; paymentStatus: 'Pendente' | 'Em análise' | 'Confirmado' | 'Rejeitado'; grantedBy: 'Pagamento' | 'Principal' | ''; receipt: boolean; createdAt: string };
export type AuditEvent = { id: string; at: string; actor: DemoRole; text: string };
export type WaitingGroup = { id: string; title: string; program: string; level: string; schedule: string; minimum: number; personIds: string[] };
export type Workspace = { version: 1; people: Person[]; courses: ManagedCourse[]; offers: Offer[]; leads: Lead[]; enrollments: Enrollment[]; events: AuditEvent[]; waitingGroups: WaitingGroup[]; catalogRevision?: string };

export const canConfirmPayment = (role: DemoRole) => role === 'Principal' || role === 'Administrativo';
export const canEditCourses = (role: DemoRole) => role === 'Principal' || role === 'Professor';
export const canSeeFinance = (role: DemoRole) => role === 'Principal';
export const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
export const initials = (name: string) => name.trim().split(/\s+/).map(p => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
export const dateLabel = (date: string) => date ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(date.length === 10 ? `${date}T12:00:00-03:00` : date)) : 'Sem data';
export function activeCourses(state: Workspace, personId: string) {
  const ids = new Set(state.enrollments.filter(e => e.personId === personId && e.status === 'Ativa').flatMap(e => state.offers.find(o => o.id === e.offerId)?.courseIds || []));
  return state.courses.filter(c => ids.has(c.id));
}
export function personStatus(state: Workspace, id: string) {
  const rows = state.enrollments.filter(e => e.personId === id);
  return rows.some(e => e.status === 'Ativa') ? 'Ativo' : rows.length ? 'Matrícula pendente' : 'Sem matrícula';
}

function lesson(id: string, title: string, minutes: number, content: string): CourseLesson {
  return { id, title, minutes, kind: 'Texto', content, videoUrl: '' };
}
export function initialWorkspace(): Workspace {
  const people: Person[] = [
    { id: 'ana', name: 'Ana Clara Ribeiro', email: 'ana@example.com', phone: '(35) 99900-0101', level: 'A2', program: 'AgroEnglish', goal: 'Apresentar seu trabalho com cafeicultura em inglês.', isStudent: true },
    { id: 'lucas', name: 'Lucas Almeida', email: 'lucas@example.com', phone: '(35) 99900-0102', level: 'B1', program: 'Business English', goal: 'Participar de reuniões e entrevistas internacionais.', isStudent: true },
    { id: 'marina', name: 'Marina Costa', email: 'marina@example.com', phone: '(35) 99900-0103', level: 'A1', program: 'Stark English', goal: 'Conversar com mais autonomia em viagens.', isStudent: true },
    { id: 'pedro', name: 'Pedro Oliveira', email: 'pedro@example.com', phone: '(35) 99900-0104', level: 'B2', program: 'Med-English', goal: 'Discutir casos clínicos e artigos em inglês.', isStudent: true },
    { id: 'beatriz', name: 'Beatriz Santos', email: 'beatriz@example.com', phone: '(35) 99900-0105', level: 'A2', program: 'Stark English', goal: 'Melhorar a conversação para uma experiência no exterior.', isStudent: true },
    { id: 'rafael', name: 'Rafael Lima', email: 'rafael@example.com', phone: '(35) 99900-0106', level: 'B1', program: 'AgroEnglish', goal: 'Receber visitantes estrangeiros na fazenda.', isStudent: true },
    { id: 'juliana', name: 'Juliana Ferreira', email: 'juliana@example.com', phone: '(35) 99900-0107', level: 'A2', program: 'AgroEnglish', goal: 'Falar sobre a produção da propriedade.', isStudent: false },
    { id: 'thiago', name: 'Thiago Martins', email: 'thiago@example.com', phone: '(35) 99900-0108', level: 'B1', program: 'Business English', goal: 'Preparar uma apresentação profissional.', isStudent: false },
    { id: 'camila', name: 'Camila Nunes', email: 'camila@example.com', phone: '(35) 99900-0109', level: 'A1', program: 'Stark English', goal: 'Começar uma rotina de estudos de inglês.', isStudent: false },
    { id: 'andre', name: 'André Rocha', email: 'andre@example.com', phone: '(35) 99900-0110', level: 'B2', program: 'Med-English', goal: 'Preparar-se para um congresso.', isStudent: false },
    { id: 'laura', name: 'Laura Dias', email: 'laura@example.com', phone: '(35) 99900-0111', level: 'A2', program: 'Stark English', goal: 'Encontrar uma turma no período noturno.', isStudent: false },
    { id: 'gabriel', name: 'Gabriel Melo', email: 'gabriel@example.com', phone: '(35) 99900-0112', level: 'A2', program: 'AgroEnglish', goal: 'Ampliar seu vocabulário profissional.', isStudent: false },
  ];
  const courses: ManagedCourse[] = [
    { id: 'c-agro', title: 'Agriculture 101', program: 'AgroEnglish', level: 'A2', description: 'Use o inglês para apresentar uma propriedade, descrever culturas e conversar sobre o trabalho no campo.', status: 'Publicado', modules: [
      { id: 'm-agro-1', title: 'Meet the farm', lessons: [lesson('l-agro-1', 'Apresentando a propriedade', 25, 'Exemplo de aula: My name is Ana. I work on a coffee farm in Minas Gerais. We grow coffee and welcome visitors.\n\nSua tarefa: escreva uma apresentação curta da sua propriedade ou de um lugar que você conhece.'), lesson('l-agro-2', 'Pessoas e atividades no campo', 30, 'Exemplo de atividade: descreva três pessoas e o que elas fazem na propriedade. Use work, grow, help e take care of.')] },
      { id: 'm-agro-2', title: 'Describe your work', lessons: [lesson('l-agro-3', 'Uma rotina de trabalho', 35, 'Organize sua rotina: First, we check the plants. Then, we prepare the equipment. Finally, we record the results.')] },
    ] },
    { id: 'c-stark', title: 'SVO · Primeiras conversas', program: 'Stark English', level: 'A1', description: 'Construa suas primeiras frases e leve o vocabulário para situações do dia a dia.', status: 'Publicado', modules: [
      { id: 'm-stark-1', title: 'Você e o seu mundo', lessons: [lesson('l-stark-1', 'Tell me about yourself', 25, 'My name is Marina. I live in Lavras. I study English because I want to travel.\n\nComplete a apresentação com suas próprias informações.'), lesson('l-stark-2', 'O que você faz todos os dias?', 30, 'Combine um sujeito, uma ação e um complemento: I study English. She works at a school. We drink coffee in the morning.')] },
    ] },
    { id: 'c-business', title: 'English for real meetings', program: 'Business English', level: 'B1', description: 'Apresente ideias, alinhe tarefas e participe de reuniões com mais clareza.', status: 'Publicado', modules: [
      { id: 'm-business-1', title: 'Converse com a sua equipe', lessons: [lesson('l-business-1', 'Apresente seu trabalho', 35, 'I help the team improve our processes. My main responsibility is to organize information and communicate the next steps.\n\nDescreva sua função e um resultado do seu trabalho.'), lesson('l-business-2', 'Uma reunião com propósito', 40, 'Defina o objetivo, apresente duas ideias e combine os próximos passos de uma reunião de trabalho.')] },
    ] },
    { id: 'c-med', title: 'Clinical conversations', program: 'Med-English', level: 'B2', description: 'Pratique comunicação em saúde com situações fictícias e linguagem profissional.', status: 'Rascunho', modules: [
      { id: 'm-med-1', title: 'Professional introductions', lessons: [lesson('l-med-1', 'Seu trabalho em um congresso', 35, 'Prepare uma apresentação profissional sobre sua área, suas responsabilidades e um tema que você gostaria de discutir. Use somente casos fictícios nesta demonstração.')] },
    ] },
  ];
  const offers: Offer[] = [
    { id: 'o-agro', title: 'AgroEnglish · acompanhamento mensal', type: 'Atendimento mensal', courseIds: ['c-agro'], priceCents: 32000, accessDays: 30, graceDays: 5, hours: 4, visibilities: ['Pública'] },
    { id: 'o-stark', title: 'Stark English · grupo essencial', type: 'Curso', courseIds: ['c-stark'], priceCents: 20000, accessDays: 30, graceDays: 5, hours: 0, visibilities: ['Pública'] },
    { id: 'o-business', title: 'Business · plano individual', type: 'Atendimento mensal', courseIds: ['c-business'], priceCents: 48000, accessDays: 30, graceDays: 3, hours: 4, visibilities: ['Por link privado'] },
    { id: 'o-med', title: 'Med-English · piloto', type: 'Curso', courseIds: ['c-med'], priceCents: 24000, accessDays: 60, graceDays: 5, hours: 0, visibilities: ['Só a equipe'] },
    { id: 'o-upgrade', title: 'Conversação · pacote de 5 horas', type: 'Pacote de horas', courseIds: [], priceCents: 50000, accessDays: 90, graceDays: 0, hours: 5, visibilities: ['Só para alunos matriculados'] },
  ];
  const enrollments: Enrollment[] = [
    { id: 'en-ana', personId: 'ana', offerId: 'o-agro', status: 'Ativa', paymentStatus: 'Confirmado', grantedBy: 'Pagamento', receipt: true, createdAt: '2026-12-01T12:00:00Z' },
    { id: 'en-lucas', personId: 'lucas', offerId: 'o-business', status: 'Ativa', paymentStatus: 'Confirmado', grantedBy: 'Pagamento', receipt: true, createdAt: '2026-12-01T12:00:00Z' },
    { id: 'en-marina', personId: 'marina', offerId: 'o-stark', status: 'Ativa', paymentStatus: 'Confirmado', grantedBy: 'Pagamento', receipt: true, createdAt: '2026-12-02T12:00:00Z' },
    { id: 'en-pedro', personId: 'pedro', offerId: 'o-med', status: 'Pendente', paymentStatus: 'Em análise', grantedBy: '', receipt: true, createdAt: '2026-12-05T12:00:00Z' },
    { id: 'en-beatriz', personId: 'beatriz', offerId: 'o-stark', status: 'Pendente', paymentStatus: 'Pendente', grantedBy: '', receipt: false, createdAt: '2026-12-06T12:00:00Z' },
    { id: 'en-rafael', personId: 'rafael', offerId: 'o-agro', status: 'Ativa', paymentStatus: 'Pendente', grantedBy: 'Principal', receipt: false, createdAt: '2026-12-06T12:00:00Z' },
  ];
  const leads: Lead[] = [
    { id: 'lead-juliana', personId: 'juliana', stage: 'Proposta enviada', offerId: 'o-agro', source: 'Indicação', owner: 'Theo', nextAction: 'Conversar sobre a proposta e o horário', nextDate: '2026-12-08', lossReason: '' },
    { id: 'lead-thiago', personId: 'thiago', stage: 'Qualificado', offerId: 'o-business', source: 'Instagram', owner: 'Theo', nextAction: 'Agendar diagnóstico de inglês', nextDate: '2026-12-08', lossReason: '' },
    { id: 'lead-camila', personId: 'camila', stage: 'Novo lead', offerId: 'o-stark', source: 'Site', owner: 'Equipe comercial', nextAction: 'Fazer o primeiro contato', nextDate: '2026-12-08', lossReason: '' },
    { id: 'lead-andre', personId: 'andre', stage: 'Negociação', offerId: 'o-med', source: 'Indicação', owner: 'Theo', nextAction: 'Definir o início do piloto', nextDate: '2026-12-09', lossReason: '' },
    { id: 'lead-laura', personId: 'laura', stage: 'Contato feito', offerId: 'o-stark', source: 'WhatsApp', owner: 'Equipe comercial', nextAction: 'Confirmar disponibilidade à noite', nextDate: '2026-12-09', lossReason: '' },
    { id: 'lead-gabriel', personId: 'gabriel', stage: 'Diagnóstico / aula teste', offerId: 'o-agro', source: 'Evento', owner: 'Theo', nextAction: 'Devolver o diagnóstico', nextDate: '2026-12-10', lossReason: '' },
  ];
  return integrateExistingCatalog({ version: 1, people, courses, offers, enrollments, leads,
    events: [{ id: 'event-demo', at: '2026-12-06T14:00:00Z', actor: 'Principal', text: 'Acesso de exemplo de Rafael liberado pelo Principal. Motivo: demonstração de liberação antes da confirmação.' }],
    waitingGroups: [
      { id: 'wg-stark', title: 'Conversação · noite', program: 'Stark English', level: 'A2', schedule: 'Terças e quintas · 19h', minimum: 3, personIds: ['laura', 'beatriz', 'marina'] },
      { id: 'wg-agro', title: 'AgroEnglish · novas conexões', program: 'AgroEnglish', level: 'A2', schedule: 'Quartas · 18h30', minimum: 4, personIds: ['juliana', 'gabriel'] },
    ],
  });
}

export type Command =
  | { type: 'student.create'; person: Omit<Person, 'id' | 'isStudent'>; offerId: string }
  | { type: 'student.update'; personId: string; person: Omit<Person, 'id' | 'isStudent'> }
  | { type: 'lead.create'; person: Omit<Person, 'id' | 'isStudent'>; lead: Omit<Lead, 'id' | 'personId' | 'stage' | 'lossReason'> }
  | { type: 'lead.move'; leadId: string; stage: SalesStage; offerId?: string; reason?: string; nextAction?: string; nextDate?: string }
  | { type: 'course.create'; course: Omit<ManagedCourse, 'id' | 'modules'> }
  | { type: 'course.update'; courseId: string; course: Omit<ManagedCourse, 'id' | 'modules'> }
  | { type: 'module.create'; courseId: string; title: string }
  | { type: 'lesson.create'; courseId: string; moduleId: string; lesson: Omit<CourseLesson, 'id'> }
  | { type: 'offer.create'; offer: Omit<Offer, 'id'> }
  | { type: 'enrollment.create'; personId: string; offerId: string }
  | { type: 'receipt.send'; enrollmentId: string }
  | { type: 'payment.confirm'; enrollmentId: string }
  | { type: 'receipt.reject'; enrollmentId: string; reason: string }
  | { type: 'access.grant'; enrollmentId: string; reason: string };

function ensure(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
function validatePerson(person: Omit<Person, 'id' | 'isStudent'>) {
  ensure(person.name.trim().length >= 3, 'Informe o nome completo.');
  ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email.trim()), 'Informe um e-mail válido.');
  ensure(PROGRAMS.some(p => p === person.program) && LEVELS.some(l => l === person.level), 'Escolha o programa e o nível.');
}

/** Pure domain actions: tested independently from the demo interface. */
export function applyCommand(input: Workspace, role: DemoRole, command: Command, at: string, id: string): Workspace {
  const state: Workspace = JSON.parse(JSON.stringify(input));
  const personById = (personId: string) => {
    const p = state.people.find(p => p.id === personId); ensure(p, 'Pessoa não encontrada.'); return p;
  };
  const courseById = (courseId: string) => { const c = state.courses.find(c => c.id === courseId); ensure(c, 'Curso não encontrado.'); return c; };
  const offerById = (offerId: string) => { const o = state.offers.find(o => o.id === offerId); ensure(o, 'Escolha uma oferta válida.'); return o; };
  const enrollmentById = (enrollmentId: string) => { const e = state.enrollments.find(e => e.id === enrollmentId); ensure(e, 'Matrícula não encontrada.'); return e; };
  const event = (text: string) => state.events.unshift({ id: `event-${id}-${state.events.length}`, at, actor: role, text });
  const createEnrollment = (personId: string, offerId: string, enrollmentId: string) => {
    const person = personById(personId); const offer = offerById(offerId);
    const existing = state.enrollments.find(e => e.personId === personId && e.offerId === offerId);
    if (existing) return existing.id;
    state.enrollments.unshift({ id: enrollmentId, personId, offerId, status: 'Pendente', paymentStatus: 'Pendente', grantedBy: '', receipt: false, createdAt: at });
    person.isStudent = true;
    event(`Matrícula de ${person.name} criada em ${offer.title}. Acesso aguarda confirmação.`);
    return enrollmentId;
  };
  const personMatches = (email: string) => state.people.find(p => p.email.trim().toLowerCase() === email.trim().toLowerCase());
  const courseAction = command.type.startsWith('course.') || command.type.startsWith('module.') || command.type.startsWith('lesson.');
  if (courseAction) ensure(canEditCourses(role), 'O cadastro de cursos está disponível ao Principal e ao perfil pedagógico nesta demonstração.');

  switch (command.type) {
    case 'student.create': {
      ensure(role !== 'Professor', 'Use Principal, Administrativo ou Comercial para cadastrar alunos.');
      validatePerson(command.person);
      ensure(!personMatches(command.person.email), 'Este e-mail já tem cadastro. Localize a pessoa existente para matricular.');
      state.people.unshift({ ...command.person, name: command.person.name.trim(), email: command.person.email.trim().toLowerCase(), id, isStudent: true });
      event(`Ficha de ${command.person.name.trim()} cadastrada.`);
      if (command.offerId) createEnrollment(id, command.offerId, `en-${id}`);
      break;
    }
    case 'student.update': {
      ensure(role !== 'Professor', 'Use um perfil de gestão para alterar o cadastro.'); validatePerson(command.person);
      const person = personById(command.personId); const duplicate = personMatches(command.person.email);
      ensure(!duplicate || duplicate.id === person.id, 'Este e-mail já pertence a outra pessoa.');
      Object.assign(person, command.person, { name: command.person.name.trim(), email: command.person.email.trim().toLowerCase() });
      event(`Cadastro de ${person.name} atualizado.`); break;
    }
    case 'lead.create': {
      ensure(role === 'Principal' || role === 'Comercial', 'Use Principal ou Comercial para cadastrar oportunidades.'); validatePerson(command.person);
      let person = personMatches(command.person.email);
      if (!person) { person = { ...command.person, email: command.person.email.trim().toLowerCase(), id: `p-${id}`, isStudent: false }; state.people.unshift(person); }
      if (command.lead.offerId) offerById(command.lead.offerId);
      ensure(command.lead.nextAction.trim() && command.lead.nextDate, 'Defina a próxima ação e a data.');
      state.leads.unshift({ ...command.lead, id, personId: person.id, stage: 'Novo lead', lossReason: '' });
      event(`Oportunidade de ${person.name} criada no CRM.`); break;
    }
    case 'lead.move': {
      ensure(role === 'Principal' || role === 'Comercial', 'Use Principal ou Comercial para movimentar o funil.');
      const lead = state.leads.find(l => l.id === command.leadId); ensure(lead, 'Oportunidade não encontrada.');
      ensure(SALES_STAGES.includes(command.stage), 'Etapa inválida.');
      if (command.stage === 'Perdido') ensure(command.reason?.trim(), 'Informe o motivo da perda.');
      if (command.offerId) { offerById(command.offerId); lead.offerId = command.offerId; }
      if (command.stage === 'Ganho') {
        ensure(lead.offerId, 'Escolha a oferta antes de concluir a venda.');
        lead.enrollmentId = createEnrollment(lead.personId, lead.offerId, `en-${lead.id}`);
      }
      if (command.nextAction !== undefined) {ensure(command.nextAction.trim(), 'Defina a próxima ação.'); lead.nextAction = command.nextAction.trim();}
      if (command.nextDate !== undefined) {ensure(command.nextDate, 'Defina a data da próxima ação.'); lead.nextDate = command.nextDate;}
      if (lead.stage === command.stage && command.nextAction === undefined && command.nextDate === undefined) break;
      lead.stage = command.stage; lead.lossReason = command.stage === 'Perdido' ? command.reason!.trim() : '';
      event(`CRM: ${personById(lead.personId).name} em ${command.stage}${lead.lossReason ? `. Motivo: ${lead.lossReason}` : ''}.`); break;
    }
    case 'course.create':
    case 'course.update': {
      ensure(command.course.title.trim().length >= 3, 'Dê um nome ao curso.');
      ensure(PROGRAMS.some(p => p === command.course.program) && /^[ABC][12](?:\+|[–-][ABC][12])?$/.test(command.course.level), 'Escolha o programa e o nível.');
      ensure(['Rascunho', 'Publicado'].includes(command.course.status), 'Status inválido.');
      if (command.course.status === 'Publicado') ensure(command.type === 'course.update' && courseById(command.courseId).modules.some(m => m.lessons.length), 'Adicione pelo menos uma aula antes de publicar.');
      if (command.type === 'course.create') state.courses.unshift({ ...command.course, id, modules: [] });
      else {const target = courseById(command.courseId); Object.assign(target, command.course); if(target.source)target.locallyEdited = true;}
      event(`Curso ${command.course.title} ${command.type === 'course.create' ? 'cadastrado' : 'atualizado'}.`); break;
    }
    case 'module.create': {
      ensure(command.title.trim(), 'Dê um nome ao módulo.'); courseById(command.courseId).modules.push({ id, title: command.title.trim(), lessons: [] });
      event(`Módulo ${command.title.trim()} adicionado ao curso.`); break;
    }
    case 'lesson.create': {
      const moduleRow = courseById(command.courseId).modules.find(m => m.id === command.moduleId); ensure(moduleRow, 'Módulo não encontrado.');
      ensure(command.lesson.title.trim(), 'Dê um nome à aula.');
      ensure(Number.isFinite(command.lesson.minutes) && command.lesson.minutes > 0 && command.lesson.minutes <= 600, 'Informe uma duração entre 1 e 600 minutos.');
      ensure(['Texto', 'Vídeo', 'Atividade', 'Encontro ao vivo'].includes(command.lesson.kind), 'Tipo de aula inválido.');
      if (command.lesson.videoUrl) { let valid = false; try { valid = new URL(command.lesson.videoUrl).protocol === 'https:'; } catch {} ensure(valid, 'Use um endereço de vídeo HTTPS válido.'); }
      if (command.lesson.kind === 'Vídeo') ensure(command.lesson.videoUrl, 'Informe o endereço HTTPS do vídeo.');
      else ensure(command.lesson.content.trim(), 'Adicione o conteúdo ou as instruções da aula.');
      moduleRow.lessons.push({ ...command.lesson, id }); event(`Aula ${command.lesson.title} adicionada ao módulo ${moduleRow.title}.`); break;
    }
    case 'offer.create': {
      ensure(role === 'Principal', 'O Principal configura ofertas e preços nesta demonstração.'); const offer = command.offer;
      ensure(offer.title.trim().length >= 3, 'Dê um nome à oferta.'); ensure(OFFER_TYPES.includes(offer.type), 'Tipo de oferta inválido.');
      ensure(Number.isSafeInteger(offer.priceCents) && offer.priceCents >= 0, 'Informe um preço válido.');
      ensure(Number.isInteger(offer.accessDays) && offer.accessDays >= 1 && offer.accessDays <= 3650, 'Informe um prazo de acesso entre 1 e 3650 dias.');
      ensure(Number.isInteger(offer.graceDays) && offer.graceDays >= 0 && offer.graceDays <= 365, 'Informe uma carência entre 0 e 365 dias.');
      ensure(Number.isFinite(offer.hours) && offer.hours >= 0 && offer.hours <= 1000, 'Informe uma quantidade de horas válida.');
      ensure(offer.visibilities.length && offer.visibilities.every(v => VISIBILITIES.includes(v)), 'Selecione pelo menos uma visibilidade válida.');
      if (offer.type === 'Curso') ensure(offer.courseIds.length, 'Selecione o curso incluído nesta oferta.');
      if (offer.type === 'Pacote de horas') ensure(offer.hours > 0, 'Informe as horas incluídas.');
      offer.courseIds.forEach(courseById); state.offers.unshift({ ...offer, id }); event(`Oferta ${offer.title} cadastrada.`); break;
    }
    case 'enrollment.create':
      ensure(role !== 'Professor', 'Use um perfil de gestão para matricular.'); createEnrollment(command.personId, command.offerId, id); break;
    case 'receipt.send': {
      ensure(role !== 'Professor', 'Use um perfil de gestão para simular o envio.'); const enrollment = enrollmentById(command.enrollmentId);
      ensure(enrollment.paymentStatus !== 'Confirmado', 'Este pagamento já foi confirmado.');
      enrollment.receipt = true; enrollment.paymentStatus = 'Em análise';
      event(`Comprovante de exemplo de ${personById(enrollment.personId).name} enviado para conferência. O envio não libera acesso.`); break;
    }
    case 'payment.confirm': {
      ensure(canConfirmPayment(role), 'Somente Principal ou Administrativo confirma pagamentos.'); const enrollment = enrollmentById(command.enrollmentId);
      if (enrollment.paymentStatus === 'Confirmado') break;
      enrollment.paymentStatus = 'Confirmado'; enrollment.status = 'Ativa'; enrollment.grantedBy = 'Pagamento';
      event(`Pagamento de ${personById(enrollment.personId).name} confirmado manualmente; acesso liberado.`); break;
    }
    case 'receipt.reject': {
      ensure(canConfirmPayment(role), 'Somente Principal ou Administrativo confere comprovantes.');
      ensure(command.reason.trim(), 'Registre o motivo da rejeição.'); const enrollment = enrollmentById(command.enrollmentId);
      ensure(enrollment.paymentStatus === 'Em análise', 'O comprovante precisa estar em análise.');
      enrollment.paymentStatus = 'Rejeitado';
      event(`Comprovante de ${personById(enrollment.personId).name} rejeitado. Motivo: ${command.reason.trim()}`); break;
    }
    case 'access.grant': {
      ensure(role === 'Principal', 'Somente o Principal pode liberar acesso sem confirmação.');
      ensure(command.reason.trim().length >= 5, 'Registre um motivo com pelo menos cinco caracteres.'); const enrollment = enrollmentById(command.enrollmentId);
      ensure(enrollment.status !== 'Ativa', 'O acesso já está ativo.');
      enrollment.status = 'Ativa'; enrollment.grantedBy = 'Principal';
      event(`Acesso de ${personById(enrollment.personId).name} liberado pelo Principal. Motivo: ${command.reason.trim()}`); break;
    }
  }
  // Keep a bounded, inspectable activity history in the local demonstration.
  state.events = state.events.slice(0, 100);
  return state;
}
