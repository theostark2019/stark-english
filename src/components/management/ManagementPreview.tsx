'use client';

import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {createContext, useCallback, useContext, useEffect, useRef, useState,type ReactNode} from 'react';
import {NotionBoard} from './NotionBoard';
import {applyBoardMove,managementWorkspace,type ManagementSnapshot,type BoardMove,type BoardView,type BoardField} from '@/lib/management-notion';
import {browserClient} from '@/lib/supabase/browser';
import {connectedManagementGateway} from '@/lib/management-browser';
import {betaError} from '@/lib/beta';
import {
  activeCourses, applyCommand, canConfirmPayment, canEditCourses, canSeeFinance, dateLabel,
  DEMO_ROLES, initialWorkspace, initials, LEVELS, money, OFFER_TYPES, personStatus,
  PROGRAMS, SALES_STAGES, VISIBILITIES,
  type Command, type CourseLesson, type DemoRole, type Enrollment, type Lead, type ManagedCourse,
  type Offer, type Person, type SalesStage, type Visibility, type Workspace,
} from '@/lib/management-preview';
import {Badge, Dialog, Empty, Field, Icon, type IconName} from './Widgets';
import {catalogMetrics, CATALOG_CAPTURED_AT, integrateExistingCatalog} from '@/lib/existing-learning-catalog';
import {catalogKindLabel, catalogStageLabel} from '@/lib/catalog-types';
import {CourseArtwork} from '@/components/CourseArtwork';
import type {PortalSlug} from '@/lib/course-portals';
import {StudentDashboard} from '@/components/StudentDashboard';
import {getPreviewStudentDashboard} from '@/lib/student-dashboard-preview';
import {StreamingLibrary} from '@/components/StreamingLibrary';
import {previewLibraryLinks, type LibraryView} from '@/lib/course-library';
import {previewLibraryItems} from '@/lib/course-library-preview';

const STORAGE_KEY = 'stark-management-preview-v1';
type Modal =
  | {kind: 'student'; personId?: string}
  | {kind: 'lead'; leadId?: string; stage?:SalesStage}
  | {kind: 'course'; courseId?: string}
  | {kind: 'module'; courseId: string}
  | {kind: 'lesson'; courseId: string; moduleId: string; lessonId?: string}
  | {kind: 'offer'; courseId?: string}
  | {kind: 'enrollment'; personId?: string; offerId?: string}
  | {kind: 'payment'; enrollmentId: string}
  | {kind: 'grant'; enrollmentId: string}
  | {kind: 'reject'; enrollmentId: string}
  | {kind: 'reset'};
type ContextValue = {
  data: Workspace; crmOffers:{id:string;title:string}[]; connected:boolean;busy:boolean;moveCard:(move:BoardMove)=>void; role: DemoRole; section: string; entityId?: string;
  open: (modal: Modal) => void; close: () => void;
  run: (command: Command, success?: string) => Workspace | undefined;
};
const PreviewContext = createContext<ContextValue | null>(null);
function usePreview() {const value = useContext(PreviewContext); if (!value) throw new Error('Preview provider missing'); return value;}
const pageNames: Record<string, string> = {inicio: 'Visão geral', alunos: 'Alunos', crm: 'CRM', cursos: 'Cursos', ofertas: 'Ofertas', matriculas: 'Matrículas', financeiro: 'Financeiro', convites:'Convites e vínculos', equipe:'Equipe e permissões', revisao:'Conferência da base', portal: 'Visão do aluno'};
const today = () => new Date().toLocaleDateString('en-CA', {timeZone: 'America/Sao_Paulo'});
const text = (form: FormData, key: string) => String(form.get(key) || '').trim();
const numeric = (form: FormData, key: string) => Number(text(form, key).replace(',', '.'));
const personFields = (form: FormData): Omit<Person, 'id' | 'isStudent'> => ({name: text(form, 'name'), email: text(form, 'email'), phone: text(form, 'phone'), level: text(form, 'level'), program: text(form, 'program'), goal: text(form, 'goal'),...(form.has('group')?{notion: {status:'',levels:[],group:text(form,'group'),interests:[],education:[],occupation:[],teacher:'',registryId:null,linkedId:null,revision:0}}:{})});
const enrollmentTone = (status: string) => status === 'Ativa' || status === 'Ativo' ? 'green' : status === 'Suspensa' ? 'red' : 'amber';

function validWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false;
  const v = value as Workspace;
  return v.version === 1 && ['people', 'courses', 'offers', 'leads', 'enrollments', 'events', 'waitingGroups'].every(k => Array.isArray(v[k as keyof Workspace]))
    && v.people.every(p => p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.email === 'string')
    && v.courses.every(c => c && typeof c.id === 'string' && Array.isArray(c.modules) && c.modules.every(m => Array.isArray(m.lessons)))
    && v.offers.every(o => o && Array.isArray(o.courseIds) && Array.isArray(o.visibilities))
    && v.leads.every(l => v.people.some(p => p.id === l.personId))
    && v.enrollments.every(e => v.people.some(p => p.id === e.personId) && v.offers.some(o => o.id === e.offerId));
}

export function ManagementPreview({section, entityId, libraryMode,connectedSnapshot,content}: {section: string; entityId?: string; libraryMode?: LibraryView;connectedSnapshot?:ManagementSnapshot;content?:ReactNode}) {
  const router=useRouter();const connected=Boolean(connectedSnapshot);const snapshot=useRef(connectedSnapshot);const [busy,setBusy]=useState(false);const requestBusy=useRef(false);
  const [data, setData] = useState<Workspace>(()=>connectedSnapshot?managementWorkspace(connectedSnapshot):initialWorkspace());
  const [role, setRole] = useState<DemoRole>('Principal');
  const [ready, setReady] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const [toast, setToast] = useState<{text: string; error: boolean} | null>(null);
  const [storageWarning, setStorageWarning] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const close = useCallback(() => setModal(null), []);
  useEffect(() => {
    if(connectedSnapshot){snapshot.current=connectedSnapshot;setData(managementWorkspace(connectedSnapshot));setReady(true);return;}
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (!validWorkspace(parsed)) throw new Error('Formato antigo ou incompleto');
        const integrated = integrateExistingCatalog(parsed);
        setData(integrated);
        if (integrated !== parsed) {
          try {localStorage.setItem(STORAGE_KEY, JSON.stringify(integrated));}
          catch {setStorageWarning('O catálogo foi atualizado nesta sessão. O navegador não permitiu salvar a atualização.');}
        }
      }
    } catch {setStorageWarning('Não foi possível recuperar os dados locais. Os exemplos foram carregados.');}
    setReady(true);
    const receive = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {const next: unknown = JSON.parse(event.newValue); if (validWorkspace(next)) setData(integrateExistingCatalog(next));} catch { /* Keep this tab's valid state. */ }
    };
    window.addEventListener('storage', receive);
    return () => window.removeEventListener('storage', receive);
  }, [connectedSnapshot]);
  useEffect(() => {setSearch(''); setMenuOpen(false); close();}, [section, entityId, close]);
  useEffect(() => {if (!toast) return; const timer = window.setTimeout(() => setToast(null), 6500); return () => window.clearTimeout(timer);}, [toast]);
  const persist = useCallback((next: Workspace) => {
    if(connected)return;
    setData(next);
    try {localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); setStorageWarning('');}
    catch {setStorageWarning('O navegador não permitiu salvar. Suas alterações valem somente nesta sessão.');}
  }, [connected]);
  async function remote(work:(gateway:ReturnType<typeof connectedManagementGateway>)=>Promise<ManagementSnapshot>,message:string){if(requestBusy.current||!snapshot.current)return;requestBusy.current=true;setBusy(true);try{const next=await work(connectedManagementGateway(snapshot.current));snapshot.current=next;setData(managementWorkspace(next));close();setToast({text:message,error:false});}catch(e){setToast({text:e instanceof Error?e.message:betaError(e as {code?:string;message?:string}),error:true});}finally{requestBusy.current=false;setBusy(false);}}
  const moveCard=(move:BoardMove)=>{if(connected){void remote(g=>g.move(move),'Cartão atualizado no CRM.');return;}try{persist(applyBoardMove(data,move));setToast({text:'Cartão movido na demonstração.',error:false});}catch(e){setToast({text:(e as Error).message,error:true});}};
  const run = useCallback((command: Command, success = 'Alteração salva na demonstração.') => {
    if(connected){void remote(g=>g.command(command),success);return undefined;}
    try {
      const next = applyCommand(data, role, command, new Date().toISOString(), crypto.randomUUID());
      persist(next); setToast({text: success, error: false}); return next;
    } catch (error) {setToast({text: error instanceof Error ? error.message : 'Não foi possível concluir.', error: true}); return undefined;}
  }, [data, role, persist,connected]);
  const normalizedSearch = search.toLocaleLowerCase('pt-BR');
  const foundPeople = search.trim() ? data.people.filter(p => `${p.name} ${p.email}`.toLocaleLowerCase('pt-BR').includes(normalizedSearch)).slice(0, 4) : [];
  const foundCourses = search.trim() ? data.courses.filter(c => `${c.title} ${c.program}`.toLocaleLowerCase('pt-BR').includes(normalizedSearch) || c.modules.some(m => m.lessons.some(l => `${l.title} ${l.source?.code || ''}`.toLocaleLowerCase('pt-BR').includes(normalizedSearch)))).slice(0, 3) : [];
  const studentCount = data.people.filter(p => p.isStudent).length;
  const pending = data.enrollments.filter(e => e.paymentStatus === 'Em análise').length;
  const activeLeads = data.leads.filter(l => !['Ganho', 'Perdido', 'Nutrição'].includes(l.stage)).length;
  const links: {section: string; icon: IconName; count?: number}[] = [{section: 'inicio', icon: 'home'}, {section: 'alunos', icon: 'users', count: studentCount}, {section: 'crm', icon: 'crm', count: activeLeads}, {section: 'cursos', icon: 'book'}, {section: 'ofertas', icon: 'offer'}, {section: 'matriculas', icon: 'enrollment', count: pending}, {section: 'financeiro', icon: 'finance'}];
  if (section === 'portal'&&!connected) return <PreviewContext.Provider value={{data,crmOffers:connected?snapshot.current?.offers||[]:data.offers,connected,busy,moveCard, role, section, entityId, open: setModal, close, run}}><div className="sd-preview-shell" lang="pt-BR"><header className="learning-appbar"><Link className="brand" href="/gestao">STARK <span>LEARNING</span></Link><nav aria-label="Navegação da demonstração"><Link href="/gestao">← Voltar à gestão</Link><Link href="/dashboard">Dashboard com login</Link></nav></header><div className={libraryMode ? "cl-preview-page" : "sd-page"} role="main">{storageWarning && <div className="sd-notice" role="status">{storageWarning}</div>}{ready ? <StudentPortal id={entityId} libraryMode={libraryMode}/> : <div className="sd-dashboard"><p role="status">Preparando o dashboard do aluno...</p></div>}</div></div></PreviewContext.Provider>;
  return <PreviewContext.Provider value={{data,crmOffers:connected?snapshot.current?.offers||[]:data.offers,connected,busy,moveCard, role, section, entityId, open: setModal, close, run}}>
    <div className="mg-workspace" lang="pt-BR" aria-busy={busy}>
      <a className="mg-skip" href="#mg-content">Ir para o conteúdo</a>
      {menuOpen && <button className="mg-menu-backdrop" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}/>}
      <aside className={`mg-sidebar${menuOpen ? ' mg-sidebar-open' : ''}`}>
        <Link href="/gestao" className="mg-brand"><span className="mg-brand-symbol">S<span>•</span></span><span>STARK<small>LEARNING</small></span></Link>
        <div className="mg-workspace-label">STARK ENGLISH<span>{connected?'Gestão da escola':'Workspace de demonstração'}</span></div>
        <nav aria-label="Menu de gestão">
          {links.map(link => <Link key={link.section} href={link.section === 'inicio' ? '/gestao' : `/gestao/${link.section}`} className={`mg-nav-link${section === link.section ? ' mg-nav-active' : ''}`} aria-current={section === link.section ? 'page' : undefined}><Icon name={link.icon}/><span>{link.section === 'financeiro' && role === 'Administrativo' ? 'Conferência' : pageNames[link.section]}</span>{link.count !== undefined && <small>{link.count}</small>}</Link>)}
        <Link href="/gestao/convites" className={`mg-nav-link${section==='convites'?' mg-nav-active':''}`}><Icon name="users"/><span>Convites e vínculos</span></Link>{connected&&<Link href="/gestao/equipe" className={`mg-nav-link${section==='equipe'?' mg-nav-active':''}`}><Icon name="users"/><span>Equipe e permissões</span></Link>}</nav>
        <div className="mg-sidebar-bottom"><span className="mg-sidebar-caption">OUTRAS VISÕES</span><Link href="/gestao/portal/ana" className={`mg-nav-link${section === 'portal' ? ' mg-nav-active' : ''}`}><Icon name="play"/><span>Visão do aluno</span></Link><Link href="/gestao/professor" className="mg-nav-link"><Icon name="users"/><span>Visão do professor</span></Link><Link href="/courses" className="mg-nav-link"><Icon name="book"/><span>Catálogo do aluno</span></Link>{!connected&&<div className="mg-test-card"><Icon name="shield" size={20}/><strong>Explore à vontade</strong><p>Pessoas e pagamentos de exemplo. Cursos e aulas do acervo existente.</p><button className="mg-text-button" onClick={() => setModal({kind: 'reset'})}><Icon name="reset" size={15}/>Recomeçar demonstração</button></div>}<div className="mg-school"><span className="mg-avatar mg-avatar-small">SE</span><span>Stark English<small>Lavras · Minas Gerais</small></span></div></div>
      </aside>
      <div className="mg-main">
        <header className="mg-topbar"><div className="mg-topbar-left"><button className="mg-icon-button mg-mobile-menu" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}><Icon name="menu"/></button><span>Workspace</span><span className="mg-topbar-divider">/</span><strong>{pageNames[section]}</strong></div>
          <div className="mg-topbar-right"><Badge tone={connected?'green':'amber'}>{connected?'Base real · Notion':'Ambiente de teste'}</Badge>{!connected&&<label className="mg-role"><span>Perfil de teste</span><select aria-label="Perfil de teste" value={role} onChange={e => setRole(e.target.value as DemoRole)}>{DEMO_ROLES.map(r => <option key={r}>{r}</option>)}</select></label>}{connected&&<><span className="mg-role">Principal</span><button className="mg-text-button" disabled={busy} onClick={async()=>{try{const {error}=await browserClient().auth.signOut();if(error)throw error;router.replace('/login');router.refresh();}catch{setToast({text:'Não foi possível sair. Tente novamente.',error:true});}}}>Sair</button></>}<span className="mg-avatar mg-profile-avatar">{role === 'Principal' ? 'TR' : initials(role)}</span></div>
        </header>
        <main className="mg-content" id="mg-content">
          <div className={"mg-demo-note"+(connected?" mg-connected-note":"")}><span><Icon name="shield" size={16}/>{connected?"Dados reais · cadastro People do Notion":"Demonstração · dados fictícios"}</span><small>{connected?"Alterações salvas no sistema; a origem no Notion é preservada.":<>Exemplos neste navegador. <Link href="/login?next=/gestao/crm">Entrar para consultar seus alunos reais →</Link></>}</small></div>{busy&&<p className="mg-notice" role="status">Salvando alteração no CRM…</p>}
          {storageWarning && <div className="mg-notice" role="status">{storageWarning}</div>}
          <div className="mg-searchbar"><Icon name="search" size={18}/><input aria-label="Buscar no sistema" placeholder="Buscar uma pessoa ou um curso..." value={search} onChange={e => setSearch(e.target.value)}/><kbd>BUSCA</kbd>
            {search && <div className="mg-search-results">{!foundPeople.length && !foundCourses.length ? <p>Nenhum cadastro encontrado.</p> : <>{foundPeople.map(p => <Link key={p.id} href={`/gestao/alunos/${p.id}`}><Icon name="users" size={17}/><span>{p.name}<small>{p.isStudent ? 'Aluno' : 'Contato do CRM'} · {p.email}</small></span></Link>)}{foundCourses.map(c => <Link key={c.id} href={`/gestao/cursos/${c.id}`}><Icon name="book" size={17}/><span>{c.title}<small>{c.program}</small></span></Link>)}</>}</div>}
          </div>
          {content||(!ready ? <div className="mg-loading" role="status">Preparando seu ambiente de teste...</div> : <>
            {section === 'inicio' && <Overview/>}
            {section === 'alunos' && (entityId ? <StudentDetail id={entityId}/> : <Students/>)}
            {section === 'crm' && <Crm/>}
            {section === 'cursos' && (entityId ? <CourseEditor id={entityId}/> : <Courses/>)}
            {section === 'ofertas' && <Offers/>}
            {section === 'matriculas' && <Enrollments/>}
            {section === 'financeiro' && <Finance/>}
          </>)}
          <div className="mg-page-footer"><span>Stark Learning · Aprender para fazer acontecer.</span><span>{connected?'Gestão beta · 2026':'Protótipo de gestão · 2026'}</span></div>
        </main>
      </div>
      {modal && <Dialogs modal={modal} onReset={() => {persist(initialWorkspace()); close(); setToast({text: 'Os dados de exemplo foram restaurados.', error: false});}}/>}
      {toast && <div className={`mg-toast${toast.error ? ' mg-toast-error' : ''}`} role={toast.error ? 'alert' : 'status'}><Icon name={toast.error ? 'close' : 'check'}/><span>{toast.text}</span><button className="mg-icon-button" onClick={() => setToast(null)} aria-label="Fechar aviso"><Icon name="close" size={16}/></button></div>}
    </div>
  </PreviewContext.Provider>;
}

function PageHeading({eyebrow, title, description, children}: {eyebrow?: string; title: string; description: string; children?: React.ReactNode}) {return <div className="mg-page-heading"><div>{eyebrow && <p className="mg-eyebrow">{eyebrow}</p>}<h1>{title}</h1><p>{description}</p></div>{children && <div className="mg-heading-actions">{children}</div>}</div>;}
function PersonName({person, secondary}: {person: Person; secondary?: string}) {return <span className="mg-person"><span className={`mg-avatar mg-avatar-${person.id.length % 4}`}>{initials(person.name)}</span><span><strong>{person.name}</strong><small>{secondary || person.email}</small></span></span>;}
function Overview() {
  const {data, role, open,connected} = usePreview();
  const students = data.people.filter(p => p.isStudent);
  const leads = data.leads.filter(l => !['Ganho', 'Perdido', 'Nutrição'].includes(l.stage));
  const toReview = data.enrollments.filter(e => e.paymentStatus === 'Em análise');
  const revenue = data.enrollments.filter(e => e.paymentStatus === 'Confirmado').reduce((sum, e) => sum + (data.offers.find(o => o.id === e.offerId)?.priceCents || 0), 0);
  return <>
    <PageHeading eyebrow="SEU DIA NA STARK" title="Visão geral" description="Alunos, oportunidades e conteúdo. Tudo começa por aqui."><button className="mg-btn mg-primary" disabled={role === 'Professor'} onClick={() => open({kind: 'student'})}><Icon name="plus" size={18}/>Novo aluno</button></PageHeading>
    <div className="mg-stat-grid">{[{label: 'Alunos cadastrados', value: students.length, help: `${data.enrollments.filter(e => e.status === 'Ativa').length} matrículas ativas`, icon: 'users' as const, href: '/gestao/alunos'}, {label: 'Oportunidades abertas', value: leads.length, help: 'Pessoas no funil comercial', icon: 'crm' as const, href: '/gestao/crm'}, {label: 'Cursos e coleções', value: data.courses.filter(c => c.source?.kind !== 'program').length, help: `${catalogMetrics(data.courses).units} unidades do acervo`, icon: 'book' as const, href: '/gestao/cursos'}, {label: 'Aguardando conferência', value: toReview.length, help: connected?'Conferência manual de pagamento':'Comprovantes de exemplo', icon: 'enrollment' as const, href: '/gestao/matriculas'}].map(s => <Link className="mg-stat" href={s.href} key={s.label}><div><span>{s.label}</span><Icon name={s.icon}/></div><strong>{s.value}</strong><small>{s.help}</small></Link>)}</div>
    <section className="mg-start"><div><span className="mg-eyebrow">CONHEÇA O SEU SISTEMA</span><h2>Da primeira conversa à primeira aula.</h2><p>Abra uma ficha, acompanhe uma oportunidade ou monte o próximo curso da Stark.</p></div><div className="mg-start-links"><Link href="/gestao/alunos"><Icon name="users"/><span>Conhecer os alunos<small>Fichas, metas e matrículas</small></span><Icon name="chevron" size={17}/></Link><Link href="/gestao/crm"><Icon name="crm"/><span>Acompanhar o CRM<small>Do interesse à matrícula</small></span><Icon name="chevron" size={17}/></Link><Link href="/gestao/cursos"><Icon name="book"/><span>Cadastrar cursos<small>Módulos, aulas e conteúdo</small></span><Icon name="chevron" size={17}/></Link></div></section>
    <div className="mg-overview-columns"><section className="mg-panel"><div className="mg-panel-head"><div><h2>Seus alunos</h2><p>Uma ficha para acompanhar cada jornada.</p></div><Link href="/gestao/alunos" className="mg-text-link">Ver todos</Link></div><div className="mg-table-wrap"><table className="mg-table"><thead><tr><th>Aluno</th><th>Programa</th><th>Situação</th><th/></tr></thead><tbody>{students.slice(0, 5).map(p => <tr key={p.id}><td><Link className="mg-person-link" href={`/gestao/alunos/${p.id}`}><PersonName person={p}/></Link></td><td><span className="mg-program-label">{p.program}</span></td><td><Badge tone={enrollmentTone(personStatus(data, p.id))}>{personStatus(data, p.id)}</Badge></td><td><Link href={`/gestao/alunos/${p.id}`} className="mg-icon-link" aria-label={`Abrir ficha de ${p.name}`}><Icon name="chevron" size={18}/></Link></td></tr>)}</tbody></table></div></section>
      <section className="mg-panel"><div className="mg-panel-head"><div><h2>Próximas conversas</h2><p>Um próximo passo para cada oportunidade.</p></div><Icon name="clock"/></div><div className="mg-action-list">{leads.slice(0, 4).map(l => <button key={l.id} onClick={() => open({kind: 'lead', leadId: l.id})}><span className="mg-date-box">{dateLabel(l.nextDate)}</span><span><strong>{data.people.find(p => p.id === l.personId)?.name}</strong><small>{l.nextAction}</small></span><Icon name="chevron" size={16}/></button>)}</div>{!connected&&canSeeFinance(role) && <div className="mg-revenue-note"><Icon name="finance"/><div><small>Recebimentos confirmados · exemplos</small><strong>{money(revenue)}</strong></div><Badge tone="blue">Principal</Badge></div>}</section>
    </div>
  </>;
}

function Students() {
  const {data, role, open,moveCard,busy} = usePreview();const router=useRouter();const [view,setView]=useState('kanban'),[field,setField]=useState<BoardField>('cefr');
  const [query, setQuery] = useState(''); const [program, setProgram] = useState(''); const [status, setStatus] = useState('');
  const students = data.people.filter(p => p.isStudent).filter(p => `${p.name} ${p.email}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')) && (!program || p.program === program) && (!status || personStatus(data, p.id) === status));
  return <><PageHeading eyebrow="PESSOAS E JORNADAS" title="Alunos" description="Veja quem estuda com a Stark e abra a ficha completa de cada pessoa."><button className="mg-btn mg-primary" disabled={role === 'Professor'} onClick={() => open({kind: 'student'})}><Icon name="plus" size={18}/>Novo aluno</button></PageHeading><div className="mg-tabs mg-section-tabs" role="group" aria-label="Visualização dos alunos"><button className={view==='kanban'?'mg-tab-active':''} onClick={()=>setView('kanban')}>Kanban</button><button className={view==='table'?'mg-tab-active':''} onClick={()=>setView('table')}>Tabela</button></div>{view==='kanban'?<NotionBoard data={data} view="students" field={field} onField={setField} onOpen={p=>router.push(`/gestao/alunos/${p.id}`)} onMove={moveCard} disabled={role==='Professor'||busy} subgroups/>:<section className="mg-panel"><div className="mg-filters"><div className="mg-filter-search"><Icon name="search" size={18}/><input aria-label="Buscar alunos" placeholder="Buscar por nome ou e-mail" value={query} onChange={e => setQuery(e.target.value)}/></div><select aria-label="Filtrar programa" value={program} onChange={e => setProgram(e.target.value)}><option value="">Todos os programas</option>{PROGRAMS.map(p => <option key={p}>{p}</option>)}</select><select aria-label="Filtrar situação do aluno" value={status} onChange={e => setStatus(e.target.value)}><option value="">Todas as situações</option>{['Ativo', 'Matrícula pendente', 'Sem matrícula'].map(s => <option key={s}>{s}</option>)}</select><span className="mg-result-count">{students.length} alunos</span></div>
    {students.length ? <div className="mg-table-wrap"><table className="mg-table"><thead><tr><th>Aluno</th><th>Programa</th><th>Nível</th><th>Acessos ativos</th><th>Situação</th><th/></tr></thead><tbody>{students.map(p => <tr key={p.id}><td><Link href={`/gestao/alunos/${p.id}`} className="mg-person-link"><PersonName person={p}/></Link></td><td>{p.program}</td><td><Badge>{p.level}</Badge></td><td>{activeCourses(data, p.id).length} curso(s)</td><td><Badge tone={enrollmentTone(personStatus(data, p.id))}>{personStatus(data, p.id)}</Badge></td><td><Link href={`/gestao/alunos/${p.id}`} className="mg-text-link">Abrir ficha</Link></td></tr>)}</tbody></table></div> : <Empty title="Nenhum aluno encontrado" text="Altere os filtros ou cadastre uma nova pessoa."/>}</section>}</>;
}

function StudentDetail({id}: {id: string}) {
  const {data, role, open,connected} = usePreview(); const person = data.people.find(p => p.id === id);
  if (!person) return <Empty title="Pessoa não encontrada" text="Volte à lista e escolha um cadastro."><Link className="mg-btn mg-primary" href="/gestao/alunos">Ver alunos</Link></Empty>;
  const enrollments = data.enrollments.filter(e => e.personId === id); const courses = activeCourses(data, id);
  return <><Link className="mg-back-link" href="/gestao/alunos">Todos os alunos</Link><div className="mg-student-hero"><PersonName person={person} secondary={`${person.program} · ${person.level}`}/><div className="mg-heading-actions"><button className="mg-btn mg-outline" disabled={role === 'Professor'} onClick={() => open({kind: 'student', personId: id})}>Editar cadastro</button>{!connected&&<Link href={`/gestao/portal/${id}`} className="mg-btn mg-primary"><Icon name="play" size={17}/>Ver como aluno</Link>}</div></div>
    <div className="mg-detail-columns"><aside className="mg-panel mg-student-info"><p className="mg-eyebrow">FICHA DO ALUNO</p><h2>Uma pessoa, uma jornada.</h2><dl><div><dt>E-mail</dt><dd>{person.email}</dd></div><div><dt>Telefone</dt><dd>{person.phone || 'Não informado'}</dd></div><div><dt>Nível estimado</dt><dd>{person.level}</dd></div><div><dt>Professor de referência</dt><dd>{person.notion?.teacher||'Theo · exemplo'}</dd></div><div><dt>Turma / grupo</dt><dd>{person.notion?.group||'Não informado'}</dd></div>{person.notion&&<><div><dt>Relacionamento</dt><dd>{person.notion.status}</dd></div><div><dt>Formação</dt><dd>{person.notion.education.join(', ')||'Não informada'}</dd></div><div><dt>Ocupação</dt><dd>{person.notion.occupation.join(', ')||'Não informada'}</dd></div></>}<div><dt>Situação</dt><dd><Badge tone={enrollmentTone(personStatus(data, id))}>{personStatus(data, id)}</Badge></dd></div></dl><div className="mg-goal"><Icon name="check"/><strong>Objetivo de aprendizagem</strong><p>{person.goal || 'O objetivo ainda será combinado.'}</p></div></aside>
      <div className="mg-detail-stack"><section className="mg-panel"><div className="mg-panel-head"><div><h2>Matrículas e acessos</h2><p>O vínculo com a oferta define o que esta pessoa pode acessar.</p></div>{connected?<Link className="mg-btn mg-outline" href="/gestao/matriculas">Gerenciar matrículas</Link>:<button className="mg-btn mg-outline" disabled={role === 'Professor'} onClick={() => open({kind: 'enrollment', personId: id})}><Icon name="plus" size={16}/>Nova matrícula</button>}</div>{enrollments.length ? enrollments.map(e => <EnrollmentCard key={e.id} enrollment={e}/>) : <Empty title="Ainda sem matrícula" text="Escolha uma oferta para criar o vínculo e acompanhar a liberação de acesso."/>}</section>
      <section className="mg-panel"><div className="mg-panel-head"><div><h2>Cursos disponíveis para o aluno</h2><p>Somente acessos já liberados aparecem aqui.</p></div><Icon name="book"/></div>{courses.length ? <div className="mg-access-list">{courses.map(c => <Link key={c.id} href={`/gestao/portal/${id}`}><span className={`mg-course-mini mg-program-${PROGRAMS.indexOf(c.program as typeof PROGRAMS[number])}`}><Icon name="book"/></span><span><strong>{c.title}</strong><small>{c.modules.length} módulos · {c.modules.reduce((n, m) => n + m.lessons.length, 0)} aulas</small></span><Badge tone="green">Liberado</Badge></Link>)}</div> : <p className="mg-inset-text">A confirmação do pagamento ou a liberação pelo Principal fará os cursos aparecerem aqui.</p>}</section></div>
    </div></>;
}

function Crm(){
 const {data,role,open,moveCard,busy}=usePreview();const [view,setView]=useState<BoardView>('students'),[field,setField]=useState<BoardField>('cefr');const canManage=role==='Principal'||role==='Comercial';
 function choose(next:BoardView){setView(next);setField(next==='sales'?'stage':next==='students'?'cefr':'status');}
 function show(person:Person){const lead=data.leads.find(l=>l.personId===person.id);open(view==='sales'&&lead?{kind:'lead',leadId:lead.id}:{kind:'student',personId:person.id});}
 function moved(move:BoardMove){if(move.field==='stage'&&['Ganho','Perdido'].includes(move.to)){const lead=data.leads.find(l=>l.personId===move.personId);if(lead)open({kind:'lead',leadId:lead.id,stage:move.to as SalesStage});return;}moveCard(move);}
 return <><PageHeading eyebrow="PESSOAS, RELACIONAMENTO E CONVERSÃO" title="CRM" description="O mesmo cadastro acompanha o relacionamento, a formação das turmas e a jornada do aluno."><button className="mg-btn mg-primary" disabled={!canManage||busy} onClick={()=>open({kind:'lead'})}><Icon name="plus" size={18}/>Novo lead</button></PageHeading><div className="mg-crm-toolbar"><div className="mg-tabs" role="group" aria-label="Visão do CRM"><button className={view==='students'?'mg-tab-active':''} onClick={()=>choose('students')}>Alunos atuais <small>{data.people.filter(p=>p.isStudent).length}</small></button><button className={view==='people'?'mg-tab-active':''} onClick={()=>choose('people')}>Relacionamentos <small>{data.people.length}</small></button><button className={view==='sales'?'mg-tab-active':''} onClick={()=>choose('sales')}>Funil de vendas <small>{data.leads.length}</small></button><button onClick={()=>{choose('students');setField('group');}}>Turmas e grupos</button></div></div><NotionBoard data={data} view={view} field={field} onField={setField} onOpen={show} onMove={moved} disabled={!canManage||busy} subgroups={view==='students'}/></>;
}

function courseStage(course: ManagedCourse) {
  if (!course.source) return course.status;
  const count = course.modules.flatMap(m => m.lessons).filter(l => l.source).length;
  if (course.source.published > 0 && course.source.published < count) return 'Publicação parcial';
  return catalogStageLabel(course.source.status);
}
function unitDuration(lesson: CourseLesson) {return lesson.minutes > 0 ? `${lesson.minutes} min` : 'Duração a definir';}
function SourceBadge({lesson}: {lesson: CourseLesson}) {
  if (!lesson.source) return null;
  return <span className="mg-unit-badges">{lesson.source.kind === 'review' && <Badge tone="blue">Revisão</Badge>}<Badge tone={lesson.source.status === 'published' ? 'green' : 'amber'}>{catalogStageLabel(lesson.source.status)}</Badge></span>;
}
function LessonRow({lesson, courseId, moduleId, studentView = false}: {lesson: CourseLesson; courseId: string; moduleId: string; studentView?: boolean}) {
  const {open, role} = usePreview();
  const content = <><span className="mg-lesson-kind"><Icon name={lesson.source ? 'play' : 'book'} size={17}/></span><span><strong>{lesson.title}</strong><small>{lesson.source ? `${lesson.source.code} · ${unitDuration(lesson)} · Abrir aula` : `${lesson.kind} · ${unitDuration(lesson)} · ${studentView ? "Rascunho em preparação" : "Editar rascunho"}`}</small></span><SourceBadge lesson={lesson}/><Icon name="chevron" size={16}/></>;
  // Existing lessons always use their original player; they never enter a management dialog.
  if (lesson.source) return lesson.source.route
    ? <Link className="mg-lesson-row" href={lesson.source.route} aria-label={`Abrir aula ${lesson.title}`}>{content}</Link>
    : <div className="mg-lesson-row mg-lesson-unavailable" aria-disabled="true">{content}</div>;
  return <button className="mg-lesson-row" disabled={studentView || !canEditCourses(role)} onClick={() => open({kind: 'lesson', courseId, moduleId, lessonId: lesson.id})}>{content}</button>;
}
const portalForProgram = (program: string): PortalSlug => ({'Stark English': 'stark-english', AgroEnglish: 'agroenglish', 'Business English': 'business-english', 'Med-English': 'med-english'}[program] || 'stark-english') as PortalSlug;

function CatalogSourceInfo({course}: {course: ManagedCourse}) {
  if (!course.source) return null;
  return <div className="mg-catalog-origin mg-catalog-origin-detail"><Icon name="book"/><div><strong>{catalogKindLabel(course.source.kind)} do acervo existente</strong><p>{course.source.published} unidades publicadas · conferido em {dateLabel(course.source.snapshotAt)}. Ao selecionar uma aula, você abre a versão existente com suas atividades e mídia.</p></div><Link href={course.source.route} className="mg-btn mg-outline">Ver no catálogo do aluno</Link></div>;
}
function Courses() {
  const {data, role, open} = usePreview();
  const [program, setProgram] = useState('');
  const [query, setQuery] = useState('');
  const [readiness, setReadiness] = useState('');
  const metrics = catalogMetrics(data.courses);
  const normalized = query.toLocaleLowerCase('pt-BR');
  const courses = data.courses.filter(c => {
    const units = c.modules.flatMap(m => m.lessons);
    return (!program || c.program === program)
      && (!normalized || `${c.title} ${c.program}`.toLocaleLowerCase('pt-BR').includes(normalized) || units.some(l => `${l.title} ${l.source?.code || ''}`.toLocaleLowerCase('pt-BR').includes(normalized)))
      && (!readiness || (readiness === 'units' ? units.length > 0 : readiness === 'published' ? (c.source?.published || 0) > 0 : units.length === 0));
  });
  return <>
    <PageHeading eyebrow="ACERVO E AUTORIA" title="Cursos e aulas" description="O que já construímos, no mesmo catálogo. Abra as séries, encontre uma aula ou comece um novo curso.">
      <button className="mg-btn mg-primary" disabled={!canEditCourses(role)} onClick={() => open({kind: 'course'})}><Icon name="plus" size={18}/>Novo curso</button>
    </PageHeading>
    <section className="mg-catalog-feature" aria-label="Catálogo Stark Learning"><div className="mg-catalog-feature-copy"><p className="mg-eyebrow">STARK LEARNING · SEU UNIVERSO DE APRENDIZAGEM</p><h2>Uma jornada.<br/>Todas as possibilidades.</h2><p>Séries, cursos curtos e aulas no mesmo lugar. Organize os percursos aqui e abra as aulas na experiência que já construímos.</p><div className="mg-feature-actions"><Link href={program ? `/courses/${portalForProgram(program)}` : '/courses/stark-english'} className="mg-btn mg-primary"><Icon name="play" size={18}/>Explorar catálogo do aluno</Link><a href="#mg-catalog" className="mg-btn mg-outline">Gerenciar cursos<Icon name="chevron" size={16}/></a></div></div><div className="mg-catalog-feature-art" aria-hidden="true"><CourseArtwork slug={portalForProgram(program || 'Stark English')}/><span>STARK<br/><strong>ORIGINALS</strong></span></div></section>
    <div className="mg-stat-grid mg-catalog-stats">
      <div className="mg-stat"><div><span>Programas</span><Icon name="book"/></div><strong>4</strong><small>Stark · Agro · Business · Med</small></div>
      <div className="mg-stat"><div><span>Coleções e séries</span><Icon name="crm"/></div><strong>{metrics.courses}</strong><small>Acervo existente organizado</small></div>
      <div className="mg-stat"><div><span>Aulas e revisões</span><Icon name="book"/></div><strong>{metrics.units}</strong><small>Sem duplicar os registros</small></div>
      <div className="mg-stat"><div><span>Unidades publicadas</span><Icon name="check"/></div><strong>{metrics.published}</strong><small>Estado conferido no acervo</small></div>
    </div>
    <div className="mg-catalog-origin"><Icon name="shield" size={18}/><p>Catálogo conferido em <strong>{dateLabel(CATALOG_CAPTURED_AT)}</strong>. Aulas existentes mantêm seus códigos e estágios. Edições feitas aqui são rascunhos de teste.</p></div>
    <div className="mg-course-toolbar" id="mg-catalog"><div className="mg-tabs" role="group" aria-label="Programas dos cursos">
      <button className={!program ? 'mg-tab-active' : ''} onClick={() => setProgram('')}>Todos<small>{data.courses.length}</small></button>
      {PROGRAMS.map(p => <button key={p} className={program === p ? 'mg-tab-active' : ''} onClick={() => setProgram(p)}>{p}<small>{data.courses.filter(c => c.program === p && c.source?.kind !== 'program').length}</small></button>)}
    </div></div>
    <div className="mg-catalog-filters"><div className="mg-filter-search"><Icon name="search" size={18}/><input aria-label="Buscar cursos ou aulas" placeholder="Buscar curso, aula ou código. Ex.: SVO, Agribiology..." value={query} onChange={e => setQuery(e.target.value)}/></div><select aria-label="Filtrar etapa do acervo" value={readiness} onChange={e => setReadiness(e.target.value)}><option value="">Todas as etapas</option><option value="units">Com aulas cadastradas</option><option value="published">Com unidades publicadas</option><option value="planned">Planejados / sem aulas</option></select></div>
    {courses.length ? <div className="mg-catalog-shelves">{[...new Set(courses.map(c => c.program))].map(programName => <CatalogShelf key={programName} program={programName} courses={courses.filter(c => c.program === programName)}/> )}</div> : <Empty title="Nenhum curso neste filtro" text="Ajuste a busca ou crie um novo percurso de aprendizagem."><button className="mg-btn mg-primary" disabled={!canEditCourses(role)} onClick={() => open({kind: 'course'})}>Cadastrar curso</button></Empty>}
    <div className="mg-explainer"><Icon name="offer"/><div><strong>Programas, cursos e ofertas têm papéis diferentes.</strong><p>Stark English, AgroEnglish, Business English e Med-English organizam o acervo. SVO, DVC e as séries contêm as aulas. Em <Link href="/gestao/ofertas">Ofertas</Link>, você combina esses percursos com acesso, preço e atendimento.</p></div></div>
  </>;
}

function CatalogShelf({program, courses}: {program: string; courses: ManagedCourse[]}) {
  const shelfId = `mg-shelf-${portalForProgram(program)}`;
  const [position, setPosition] = useState({start: true, end: false});
  const shelf = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = shelf.current;
    if (!row) return;
    const update = () => setPosition({start: row.scrollLeft < 2, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 2});
    update();
    const observer = new ResizeObserver(update);
    observer.observe(row);
    return () => observer.disconnect();
  }, [courses.length]);
  const move = (direction: number) => {const row = shelf.current; if (row) row.scrollBy({left: direction * row.clientWidth * 0.85, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});};
  return <section className="mg-catalog-shelf" aria-label={program}><div className="mg-shelf-heading"><div><h2>{program}</h2><p>{courses.length} percursos · cursos e coleções</p></div><div className="mg-shelf-actions"><Link href={`/courses/${portalForProgram(program)}`}>Ver catálogo do aluno<Icon name="chevron" size={14}/></Link><button className="mg-icon-button" disabled={position.start} aria-label={`Voltar nos cursos de ${program}`} aria-controls={shelfId} onClick={() => move(-1)}><span className="mg-chevron-back"><Icon name="chevron" size={18}/></span></button><button className="mg-icon-button" disabled={position.end || courses.length < 2} aria-label={`Avançar nos cursos de ${program}`} aria-controls={shelfId} onClick={() => move(1)}><Icon name="chevron" size={18}/></button></div></div><div className="mg-course-shelf" id={shelfId} ref={shelf} tabIndex={0} onScroll={e => {const row = e.currentTarget; setPosition({start: row.scrollLeft < 2, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 2});}}>{courses.map((c, index) => {
    const lessons = c.modules.flatMap(m => m.lessons);
    return <article className="mg-course-card" key={c.id}><Link href={`/gestao/cursos/${c.id}`} className={`mg-course-cover mg-program-${PROGRAMS.indexOf(c.program as typeof PROGRAMS[number])}`}><CourseArtwork slug={portalForProgram(c.program)} variant={index}/><div className="mg-course-cover-top"><span>{c.source ? catalogKindLabel(c.source.kind) : 'Curso local'}</span><span className="mg-course-stage">{courseStage(c)}</span></div><div className="mg-course-cover-title"><h3>{c.title}</h3><span className="mg-course-level">{c.source?.kind === 'program' ? 'Nível a definir' : c.level}</span></div><span className="mg-cover-play" aria-hidden="true"><Icon name="play" size={32}/></span></Link><div className="mg-course-card-body"><div className="mg-course-meta"><span>{lessons.length ? `${lessons.length} aulas e revisões` : c.source?.expectedLessons ? `${c.source.expectedLessons} aulas previstas` : 'Planejamento'}</span><span>{c.source?.published || 0} publicadas</span></div><Link href={`/gestao/cursos/${c.id}`} className="mg-course-open"><span>Gerenciar curso</span><Icon name="chevron" size={16}/></Link></div></article>;
  })}</div></section>;
}

function CourseEditor({id}: {id: string}) {
  const {data, role, open, run} = usePreview(); const course = data.courses.find(c => c.id === id); const [tab, setTab] = useState<'content' | 'offers'>('content');
  if (!course) return <Empty title="Curso não encontrado" text="Escolha um curso no catálogo."><Link href="/gestao/cursos" className="mg-btn mg-primary">Ver cursos</Link></Empty>;
  const offers = data.offers.filter(o => o.courseIds.includes(id)); const lessons = course.modules.flatMap(m => m.lessons); const editable = canEditCourses(role);
  return <><Link className="mg-back-link" href="/gestao/cursos">Todos os cursos</Link><PageHeading eyebrow={course.program.toUpperCase()} title={course.title} description={course.description || 'Adicione uma descrição e organize o conteúdo deste curso.'}><button className="mg-btn mg-outline" disabled={!editable} onClick={() => open({kind: 'course', courseId: id})}>Editar informações</button><button className="mg-btn mg-primary" disabled={!editable} onClick={() => run({type: 'course.update', courseId: id, course: {title: course.title, program: course.program, level: course.level, description: course.description, status: course.status === 'Publicado' ? 'Rascunho' : 'Publicado'}}, course.status === 'Publicado' ? 'Curso movido para rascunho.' : 'Curso publicado no catálogo de demonstração.')}>{course.status === 'Publicado' ? 'Voltar a rascunho' : 'Publicar curso'}</button></PageHeading>
    <div className="mg-course-summary"><Badge tone={course.source?.published ? 'green' : 'neutral'}>{courseStage(course)}</Badge><span>Nível {course.level}</span><span>{course.modules.length} módulos</span><span>{lessons.length} aulas e revisões</span><span>{lessons.reduce((n, l) => n + l.minutes, 0)} minutos de conteúdo</span></div>
    <CatalogSourceInfo course={course}/>
    <div className="mg-tabs mg-section-tabs" role="group" aria-label="Seções do curso"><button className={tab === 'content' ? 'mg-tab-active' : ''} onClick={() => setTab('content')}>Conteúdo do curso</button><button className={tab === 'offers' ? 'mg-tab-active' : ''} onClick={() => setTab('offers')}>Ofertas vinculadas<small>{offers.length}</small></button></div>
    {tab === 'content' ? <div className="mg-editor-columns"><div><section className="mg-panel"><div className="mg-panel-head"><div><h2>Módulos e aulas</h2><p>Organize a sequência de aprendizagem.</p></div><button className="mg-btn mg-outline" disabled={!editable} onClick={() => open({kind: 'module', courseId: id})}><Icon name="plus" size={16}/>Adicionar módulo</button></div>{!course.modules.length ? <Empty title="Vamos montar este curso?" text="Comece pelo primeiro módulo. Depois adicione textos, vídeos e atividades."><button className="mg-btn mg-primary" disabled={!editable} onClick={() => open({kind: 'module', courseId: id})}>Criar primeiro módulo</button></Empty> : <div className="mg-module-list">{course.modules.map((m, index) => <section className="mg-module" key={m.id}><div className="mg-module-header"><span className="mg-module-number">{String(index + 1).padStart(2, '0')}</span><div><h3>{m.title}</h3><small>{m.lessons.length} aulas · {m.lessons.reduce((n, l) => n + l.minutes, 0)} min</small></div><button className="mg-text-button" disabled={!editable} onClick={() => open({kind: 'lesson', courseId: id, moduleId: m.id})}><Icon name="plus" size={15}/>Adicionar aula</button></div>{m.lessons.map(l => <LessonRow key={l.id} lesson={l} courseId={course.id} moduleId={m.id}/>)}{!m.lessons.length && <p className="mg-inset-text">Seu módulo está pronto para receber a primeira aula.</p>}</section>)}</div>}</section></div><aside className="mg-panel mg-editor-guide"><span className="mg-guide-icon"><Icon name="book" size={26}/></span><h2>Seu curso, passo a passo.</h2><ol><li><strong>Informações do curso</strong><span>Nome, programa, nível e descrição.</span></li><li><strong>Módulos</strong><span>Os temas que organizam a jornada.</span></li><li><strong>Aulas e atividades</strong><span>Textos, links de vídeo e instruções.</span></li><li><strong>Oferta e matrícula</strong><span>Quem pode acessar e em quais condições.</span></li></ol><button className="mg-btn mg-outline" disabled={role !== 'Principal'} onClick={() => open({kind: 'offer', courseId: id})}>Criar uma oferta</button></aside></div> : <section className="mg-panel"><div className="mg-panel-head"><div><h2>Como este curso é oferecido</h2><p>As ofertas definem preço, prazo de acesso e visibilidade.</p></div><button className="mg-btn mg-primary" disabled={role !== 'Principal'} onClick={() => open({kind: 'offer', courseId: id})}>Nova oferta</button></div>{offers.length ? offers.map(o => <div className="mg-offer-line" key={o.id}><Icon name="offer"/><span><strong>{o.title}</strong><small>{o.type} · {o.accessDays} dias de acesso</small></span>{canSeeFinance(role) && <strong>{money(o.priceCents)}</strong>}<Link className="mg-text-link" href="/gestao/ofertas">Ver oferta</Link></div>) : <Empty title="Ainda sem oferta" text="Crie uma oferta e selecione este curso para permitir matrículas."/>}</section>}
  </>;
}

function Offers() {
  const {data, role, open} = usePreview(); const [visibility, setVisibility] = useState(''); const offers = data.offers.filter(o => !visibility || o.visibilities.includes(visibility as Visibility));
  return <><PageHeading eyebrow="PRODUTOS E CONDIÇÕES" title="Ofertas" description="Defina como cursos, horas e materiais chegam ao aluno, com regras de acesso por oferta."><button className="mg-btn mg-primary" disabled={role !== 'Principal'} onClick={() => open({kind: 'offer'})}><Icon name="plus" size={18}/>Nova oferta</button></PageHeading><div className="mg-flow-note"><span>Curso ou atendimento</span><Icon name="chevron" size={16}/><strong>Oferta</strong><Icon name="chevron" size={16}/><span>Matrícula</span><Icon name="chevron" size={16}/><span>Acesso liberado</span></div><section className="mg-panel"><div className="mg-filters"><strong>{offers.length} ofertas</strong><select aria-label="Filtrar visibilidade" value={visibility} onChange={e => setVisibility(e.target.value)}><option value="">Todas as visibilidades</option>{VISIBILITIES.map(v => <option key={v}>{v}</option>)}</select></div><div className="mg-table-wrap"><table className="mg-table"><thead><tr><th>Oferta</th><th>Inclui</th><th>Visibilidade</th><th>Acesso</th>{canSeeFinance(role) && <th>Preço</th>}<th/></tr></thead><tbody>{offers.map(o => <tr key={o.id}><td><strong>{o.title}</strong><small className="mg-cell-subtitle">{o.type}</small></td><td>{o.courseIds.length} curso(s){o.hours > 0 && <small className="mg-cell-subtitle">+ {o.hours}h de atendimento</small>}</td><td><div className="mg-badge-list">{o.visibilities.map(v => <Badge key={v} tone={v === 'Pública' ? 'green' : 'blue'}>{v}</Badge>)}</div></td><td>{o.accessDays} dias<small className="mg-cell-subtitle">Carência: {o.graceDays} dias</small></td>{canSeeFinance(role) && <td><strong>{money(o.priceCents)}</strong></td>}<td><button className="mg-text-button" disabled={role === 'Professor'} onClick={() => open({kind: 'enrollment', offerId: o.id})}>Matricular</button></td></tr>)}</tbody></table></div></section><div className="mg-explainer"><Icon name="shield"/><div><strong>Visibilidade e acesso têm funções diferentes.</strong><p>Encontrar uma oferta permite iniciar a matrícula. O conteúdo é liberado depois da confirmação manual do pagamento ou por decisão do Principal.</p></div></div></>;
}

function EnrollmentCard({enrollment: e, showPerson = false}: {enrollment: Enrollment; showPerson?: boolean}) {
  const {data, role, open, run} = usePreview(); const offer = data.offers.find(o => o.id === e.offerId)!; const person = data.people.find(p => p.id === e.personId)!;
  return <article className="mg-enrollment-card"><div className="mg-enrollment-top"><div>{showPerson && <Link className="mg-text-link" href={`/gestao/alunos/${person.id}`}>{person.name}</Link>}<h3>{offer.title}</h3><p>{offer.type} · {dateLabel(e.createdAt)}{canSeeFinance(role) ? ` · ${money(offer.priceCents)}` : ''}</p></div><Badge tone={enrollmentTone(e.status)}>{e.status}</Badge></div><div className="mg-enrollment-states"><span><Icon name="finance" size={16}/>Pagamento: <strong>{e.paymentStatus}</strong></span><span><Icon name="shield" size={16}/>Acesso: <strong>{e.status === 'Ativa' ? `Liberado · ${e.grantedBy}` : 'Aguardando liberação'}</strong></span></div><div className="mg-enrollment-actions">{e.paymentStatus !== 'Confirmado' && <>
    {!e.receipt && <button className="mg-btn mg-outline" disabled={role === 'Professor'} onClick={() => run({type: 'receipt.send', enrollmentId: e.id}, 'Comprovante de exemplo enviado. O acesso continua aguardando confirmação.')}>Simular comprovante</button>}
    {e.paymentStatus === 'Rejeitado' && <button className="mg-btn mg-outline" disabled={role === 'Professor'} onClick={() => run({type: 'receipt.send', enrollmentId: e.id})}>Reenviar exemplo</button>}
    {canConfirmPayment(role) && <button className="mg-btn mg-primary" onClick={() => open({kind: 'payment', enrollmentId: e.id})}><Icon name="check" size={16}/>Confirmar pagamento</button>}
    {canConfirmPayment(role) && e.paymentStatus === 'Em análise' && <button className="mg-text-button" onClick={() => open({kind: 'reject', enrollmentId: e.id})}>Rejeitar comprovante</button>}
    {role === 'Principal' && e.status !== 'Ativa' && <button className="mg-text-button" onClick={() => open({kind: 'grant', enrollmentId: e.id})}>Liberar como Principal</button>}
  </>}{e.status === 'Ativa' && <Link className="mg-text-link" href={`/gestao/portal/${e.personId}`}>Conferir visão do aluno</Link>}</div></article>;
}
function Enrollments() {
  const {data, role, open} = usePreview(); const [status, setStatus] = useState('');
  const rows = data.enrollments.filter(e => !status || e.status === status);
  return <><PageHeading eyebrow="DO VÍNCULO AO ACESSO" title="Matrículas" description="Acompanhe o pagamento e a liberação dos acessos de cada pessoa."><button className="mg-btn mg-primary" disabled={role === 'Professor'} onClick={() => open({kind: 'enrollment'})}><Icon name="plus" size={18}/>Nova matrícula</button></PageHeading><div className="mg-tabs mg-section-tabs" role="group" aria-label="Filtrar matrículas">{[['','Todas'],['Pendente','Pendentes'],['Ativa','Ativas']].map(([value,label]) => <button key={value} className={status === value ? 'mg-tab-active' : ''} onClick={() => setStatus(value)}>{label}<small>{data.enrollments.filter(e => !value || e.status === value).length}</small></button>)}</div><section className="mg-panel"><div className="mg-panel-head"><div><h2>Pagamento e acesso, lado a lado</h2><p>Enviar comprovante mantém o acesso pendente. Confirmar pagamento libera os itens da oferta.</p></div><Icon name="enrollment"/></div>{rows.length ? rows.map(e => <EnrollmentCard key={e.id} enrollment={e} showPerson/>) : <Empty title="Nenhuma matrícula nesta situação" text="Crie uma matrícula ou conclua uma venda no CRM."/>}</section></>;
}

function Finance() {
  const {data, role} = usePreview();
  if (!canConfirmPayment(role)) return <><PageHeading title="Financeiro" description="A visão financeira é reservada ao Principal."/><Empty title="Escolha um perfil autorizado para explorar" text="Na demonstração, o Principal vê os valores e a equipe administrativa faz a conferência sem consultar totais."><Link href="/gestao/matriculas" className="mg-btn mg-primary">Ver status das matrículas</Link></Empty></>;
  const paid = data.enrollments.filter(e => e.paymentStatus === 'Confirmado'); const pending = data.enrollments.filter(e => e.paymentStatus !== 'Confirmado');
  const sum = (rows: Enrollment[]) => rows.reduce((n, e) => n + (data.offers.find(o => o.id === e.offerId)?.priceCents || 0), 0);
  return <><PageHeading eyebrow="PAGAMENTOS MANUAIS" title={role === 'Principal' ? 'Financeiro' : 'Conferência de pagamentos'} description={role === 'Principal' ? 'Acompanhe os recebimentos e as confirmações da demonstração.' : 'Confira os comprovantes e atualize o status, sem exibir os valores financeiros.'}/>{canSeeFinance(role) && <div className="mg-stat-grid mg-stat-grid-three"><div className="mg-stat"><div><span>Recebimentos confirmados</span><Icon name="check"/></div><strong>{money(sum(paid))}</strong><small>{paid.length} pagamentos confirmados</small></div><div className="mg-stat"><div><span>Pagamentos pendentes</span><Icon name="clock"/></div><strong>{money(sum(pending))}</strong><small>{pending.length} matrículas para acompanhar</small></div><div className="mg-stat"><div><span>Comprovantes em análise</span><Icon name="enrollment"/></div><strong>{data.enrollments.filter(e => e.paymentStatus === 'Em análise').length}</strong><small>Conferência pela equipe</small></div></div>}<section className="mg-panel"><div className="mg-panel-head"><div><h2>Fila de conferência</h2><p>Pagamentos de exemplo, sem cobrança ou movimentação financeira real.</p></div><Badge tone="blue">{role}</Badge></div>{pending.length ? pending.map(e => <EnrollmentCard key={e.id} enrollment={e} showPerson/>) : <Empty title="Tudo conferido por aqui" text="Os pagamentos das matrículas de exemplo foram confirmados."/>}</section><section className="mg-panel mg-history-panel"><div className="mg-panel-head"><div><h2>Histórico de ações</h2><p>Autor, data e motivo das alterações feitas na demonstração.</p></div><Icon name="clock"/></div><div className="mg-history">{data.events.slice(0, 15).map((event, index) => <div key={`${event.id}-${index}`}><span className="mg-history-dot"/><div><p>{event.text}</p><small>{event.actor} · {dateLabel(event.at)}</small></div></div>)}</div></section></>;
}

function StudentPortal({id, libraryMode}: {id?: string; libraryMode?: LibraryView}) {
  const {data} = usePreview(); const router = useRouter();
  const students = data.people.filter(p => p.isStudent);
  const person = students.find(p => p.id === id) || students[0];
  if (!person) return <Empty title="Cadastre o primeiro aluno" text="Depois de matricular uma pessoa, confira aqui seu dashboard."/>;
  const links = previewLibraryLinks(person.id);
  const selector = <><label className="sd-account-select"><span>Visualizar aluno de exemplo</span><select aria-label="Visualizar aluno de exemplo" value={person.id} onChange={e => {const next=previewLibraryLinks(e.target.value);router.push(libraryMode ? next[libraryMode] : next.dashboard);}}>{students.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label><Link className="sd-secondary" href="/gestao/primeiro-acesso">Primeiro acesso · sem matrícula</Link></>;
  if (libraryMode) {
    const library = previewLibraryItems(data, person);
    return <StreamingLibrary key={`${person.id}-${libraryMode}`} items={library.explore} ownedItems={library.mine} signedIn preview view={libraryMode} links={links} toolbar={selector}/>;
  }
  const dashboard = getPreviewStudentDashboard(data, person);
  return <StudentDashboard key={person.id} data={dashboard} fileHref={`/gestao/alunos/${person.id}`} libraryLinks={links} toolbar={selector}/>;
}

function FormActions({label = 'Salvar', onClose}: {label?: string; onClose: () => void}) {return <div className="mg-form-actions"><button type="button" className="mg-btn mg-outline" onClick={onClose}>Cancelar</button><button type="submit" className="mg-btn mg-primary">{label}</button></div>;}
function ProgramField({value = 'Stark English'}: {value?: string}) {return <Field label="Programa"><select name="program" defaultValue={value}>{PROGRAMS.map(p => <option key={p}>{p}</option>)}</select></Field>;}
function LevelField({value = 'A2', extended = false,strict=false}: {value?: string; extended?: boolean;strict?:boolean}) {const options: string[] = strict?[...new Set([value,'A1','A2','B1','B1+','B2','B2+','C1','C2','?'])]:extended ? [...new Set([value, ...LEVELS, 'A1–A2', 'A1–B1', 'A1–C2', 'B1+', 'B1–B2', 'A2–B2'])] : [...LEVELS]; return <Field label="Nível CEFR estimado"><select name="level" defaultValue={value}>{options.map(l => <option key={l}>{l}</option>)}</select></Field>;}
function PersonFormFields({person}: {person?: Person}) {const {connected}=usePreview();return <><Field label="Nome completo"><input required name="name" autoComplete="off" placeholder="Nome completo" defaultValue={person?.name} minLength={3} maxLength={120}/></Field><Field label="E-mail"><input type="email" name="email" autoComplete="off" placeholder="nome@example.com" defaultValue={person?.email} maxLength={180}/></Field><Field label="Telefone"><input name="phone" type="tel" autoComplete="off" placeholder="(35) 99900-0000" defaultValue={person?.phone} maxLength={30}/></Field><LevelField value={person?.level} extended strict={connected}/><ProgramField value={person?.program}/>{connected&&<Field label="Turma / grupo"><input name="group" defaultValue={person?.notion?.group} maxLength={500}/></Field>}<Field label="Objetivo de aprendizagem" wide><textarea name="goal" placeholder="O que essa pessoa quer fazer em inglês?" defaultValue={person?.goal} maxLength={1000}/></Field></>;}

function StudentForm({personId}: {personId?: string}) {
  const {data, role, close, run,connected} = usePreview(); const router = useRouter(); const person = data.people.find(p => p.id === personId);
  return <Dialog title={person ? 'Editar cadastro' : 'Novo aluno'} subtitle={connected?"Cadastro da pessoa. As alterações são salvas na gestão.":"Use dados fictícios. A ficha conecta objetivos, matrículas e acessos."} onClose={close} wide><form onSubmit={e => {e.preventDefault(); const form = new FormData(e.currentTarget); const next = run(person ? {type: 'student.update', personId: person.id, person: personFields(form)} : {type: 'student.create', person: personFields(form), offerId: text(form, 'offerId')}, person ? 'Cadastro atualizado.' : connected?'Aluno cadastrado na gestão.':'Aluno cadastrado na demonstração.'); if(next){close(); router.push(`/gestao/alunos/${person?.id || next.people[0].id}`);}}}><div className="mg-form-grid"><PersonFormFields person={person}/>{!person && !connected && <Field label="Oferta inicial (opcional)" wide><select name="offerId" defaultValue=""><option value="">Cadastrar a ficha primeiro</option>{data.offers.map(o => <option key={o.id} value={o.id}>{o.title}{canSeeFinance(role) ? ` · ${money(o.priceCents)}` : ''}</option>)}</select><small>A oferta cria uma matrícula pendente. O acesso aguarda confirmação.</small></Field>}</div><FormActions label={person ? 'Salvar cadastro' : 'Cadastrar aluno'} onClose={close}/></form></Dialog>;
}
function LeadForm({leadId,initialStage}: {leadId?: string;initialStage?:SalesStage}) {
  const {data, role, close, run,crmOffers,connected} = usePreview(); const lead = data.leads.find(l => l.id === leadId); const person = data.people.find(p => p.id === lead?.personId);
  const [stage, setStage] = useState<SalesStage>(initialStage||lead?.stage || 'Novo lead');
  const canManage = role === 'Principal' || role === 'Comercial';
  return <Dialog title={lead ? person?.name || 'Oportunidade' : 'Novo lead'} subtitle={lead ? 'Atualize a conversa, o próximo passo e a etapa comercial.' : 'A pessoa entra no funil e será reaproveitada ao virar aluno.'} onClose={close} wide><form onSubmit={e => {e.preventDefault(); const form = new FormData(e.currentTarget); const next = run(lead ? {type: 'lead.move', leadId: lead.id, stage, offerId: text(form, 'offerId'), reason: text(form, 'reason'), nextAction: text(form, 'nextAction'), nextDate: text(form, 'nextDate')} : {type: 'lead.create', person: personFields(form), lead: {offerId: text(form, 'offerId'), source: text(form, 'source'), owner: text(form, 'owner'), nextAction: text(form, 'nextAction'), nextDate: text(form, 'nextDate')}}, lead && stage === 'Ganho' ? 'Venda concluída. A matrícula está em Matrículas, aguardando confirmação.' : 'Oportunidade atualizada no CRM.'); if(next)close();}}>
    {person && <div className="mg-dialog-person"><PersonName person={person}/><Badge>{person.level} · {person.program}</Badge><p>{person.goal}</p></div>}
    <div className="mg-form-grid">{!lead && <PersonFormFields/>}{lead && <Field label="Etapa do funil" wide><select name="stage" value={stage} onChange={e => setStage(e.target.value as SalesStage)} disabled={!canManage}>{SALES_STAGES.map(s => <option key={s}>{s}</option>)}</select></Field>}
      <Field label="Oferta de interesse" wide><select name="offerId" defaultValue={lead?.offerId || ''} required={stage === 'Ganho'}><option value="">Escolher uma oferta</option>{crmOffers.map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</select></Field>
      {!lead && <><Field label="Origem"><select name="source"><option>Site</option><option>Instagram</option><option>Indicação</option><option>WhatsApp</option><option>Evento</option><option>Outro</option></select></Field><Field label="Responsável"><select name="owner"><option>Theo</option><option>Equipe comercial</option></select></Field></>}
      {connected&&!crmOffers.length&&<p className="mg-field-wide">Ainda não há ofertas publicadas. Prepare uma oferta em <Link href="/gestao/ofertas">Ofertas</Link> antes de concluir uma venda.</p>}<Field label="Próxima ação"><input required name="nextAction" defaultValue={lead?.nextAction} placeholder="Ex.: agendar uma conversa" maxLength={250}/></Field><Field label="Data da próxima ação"><input required type="date" name="nextDate" defaultValue={lead?.nextDate?.slice(0,10) || today()}/></Field>
      {stage === 'Perdido' && <Field label="Motivo da perda" wide><textarea required name="reason" defaultValue={lead?.lossReason} placeholder="Registre o motivo para aprender com esta oportunidade." maxLength={1000}/></Field>}
      {stage === 'Ganho' && <div className="mg-inline-guide mg-field-wide"><Icon name="enrollment"/><p>Concluir a venda cria uma matrícula pendente, sem recadastrar a pessoa. O acesso é liberado após confirmação do pagamento ou pelo Principal.</p></div>}
    </div>{canManage ? <FormActions label={lead ? stage === 'Ganho' ? 'Concluir venda e criar matrícula' : 'Salvar oportunidade' : 'Adicionar ao CRM'} onClose={close}/> : <div className="mg-form-actions"><p>O perfil atual pode consultar. Principal e Comercial movimentam o funil nesta demonstração.</p><button type="button" className="mg-btn mg-outline" onClick={close}>Fechar</button></div>}</form></Dialog>;
}
function CourseForm({courseId}: {courseId?: string}) {
  const {data, close, run} = usePreview(); const router = useRouter(); const course = data.courses.find(c => c.id === courseId);
  return <Dialog title={course ? 'Informações do curso' : 'Novo curso'} subtitle="Primeiro organize o conteúdo. Depois escolha como oferecê-lo aos alunos." onClose={close} wide><form onSubmit={e => {e.preventDefault(); const f = new FormData(e.currentTarget); const fields = {title: text(f, 'title'), program: text(f, 'program'), level: text(f, 'level'), description: text(f, 'description'), status: course?.status || 'Rascunho'} as Omit<ManagedCourse, 'id' | 'modules'>; const next = run(course ? {type: 'course.update', courseId: course.id, course: fields} : {type: 'course.create', course: fields}, course ? 'Informações do curso salvas.' : 'Curso criado. Agora adicione os módulos e as aulas.'); if(next){close();router.push(`/gestao/cursos/${course?.id || next.courses[0].id}`);}}}><div className="mg-form-grid"><Field label="Nome do curso" wide><input required name="title" defaultValue={course?.title} placeholder="Ex.: Café brasileiro em inglês" minLength={3} maxLength={150}/></Field><ProgramField value={course?.program}/><LevelField value={course?.level} extended/><Field label="Descrição" wide><textarea name="description" defaultValue={course?.description} placeholder="O que o aluno será capaz de fazer ao concluir este curso?" maxLength={2000}/></Field>{!course && <div className="mg-inline-guide mg-field-wide"><Icon name="book"/><p>O curso começa como rascunho. Na próxima tela você poderá adicionar módulos, aulas e atividades.</p></div>}</div><FormActions label={course ? 'Salvar informações' : 'Criar curso e montar conteúdo'} onClose={close}/></form></Dialog>;
}
function ModuleForm({courseId}: {courseId: string}) {const {close, run} = usePreview();return <Dialog title="Adicionar módulo" subtitle="Agrupe as aulas por tema ou etapa de aprendizagem." onClose={close}><form onSubmit={e => {e.preventDefault(); if(run({type: 'module.create', courseId, title: text(new FormData(e.currentTarget), 'title')}, 'Módulo criado. Adicione a primeira aula.'))close();}}><div className="mg-form-grid"><Field label="Nome do módulo" wide><input required name="title" placeholder="Ex.: Conhecendo a propriedade" maxLength={150}/></Field></div><FormActions label="Criar módulo" onClose={close}/></form></Dialog>;}
function LessonForm({courseId, moduleId, lessonId}: {courseId: string; moduleId: string; lessonId?: string}) {
  const {data, close, run} = usePreview();
  const lesson = data.courses.find(c => c.id === courseId)?.modules.find(m => m.id === moduleId)?.lessons.find(l => l.id === lessonId);
  const [kind, setKind] = useState<CourseLesson['kind']>(lesson?.kind || 'Texto');
  if (lesson?.source) return null;
  return <Dialog title={lesson ? 'Editar rascunho' : 'Adicionar aula'} subtitle="Autoria local de teste. As aulas existentes abrem na interface original." onClose={close} wide><form onSubmit={e => {e.preventDefault(); const f = new FormData(e.currentTarget); const fields = {title: text(f, 'title'), minutes: numeric(f, 'minutes'), kind, content: text(f, 'content'), videoUrl: text(f, 'videoUrl')}; if(run(lesson ? {type: 'lesson.update', courseId, moduleId, lessonId: lesson.id, lesson: fields} : {type: 'lesson.create', courseId, moduleId, lesson: fields}, lesson ? 'Rascunho atualizado.' : 'Rascunho adicionado ao curso.'))close();}}><div className="mg-form-grid"><Field label="Título da aula" wide><input required name="title" defaultValue={lesson?.title} placeholder="Ex.: Apresente o seu trabalho" maxLength={150}/></Field><Field label="Tipo de aula"><select value={kind} onChange={e => setKind(e.target.value as CourseLesson['kind'])}>{['Texto','Vídeo','Atividade','Encontro ao vivo'].map(k => <option key={k}>{k}</option>)}</select></Field><Field label="Duração estimada (minutos)"><input required name="minutes" type="number" min="1" max="600" defaultValue={lesson?.minutes || 30}/></Field>{kind === 'Vídeo' && <Field label="Endereço do vídeo" wide><input required name="videoUrl" defaultValue={lesson?.videoUrl} type="url" placeholder="https://..." pattern="https://.*"/><small>Use um vídeo hospedado em um serviço dedicado.</small></Field>}<Field label={kind === 'Atividade' ? 'Instruções da atividade' : 'Conteúdo ou instruções da aula'} wide><textarea required={kind !== 'Vídeo'} name="content" defaultValue={lesson?.content} placeholder="Escreva o texto, o objetivo ou as instruções que o aluno verá." maxLength={12000} rows={7}/></Field></div><FormActions label={lesson ? 'Salvar rascunho' : 'Adicionar ao módulo'} onClose={close}/></form></Dialog>;
}
function OfferForm({courseId}: {courseId?: string}) {
  const {data, close, run} = usePreview();
  return <Dialog title="Nova oferta" subtitle="Defina o que será oferecido e em quais condições o acesso será liberado." onClose={close} wide><form onSubmit={e => {e.preventDefault(); const f = new FormData(e.currentTarget); const next = run({type: 'offer.create', offer: {title: text(f,'title'), type: text(f,'type') as Offer['type'], courseIds: f.getAll('courseIds').map(String), priceCents: Math.round(numeric(f,'price')*100), accessDays: numeric(f,'accessDays'), graceDays: numeric(f,'graceDays'), hours: numeric(f,'hours'), visibilities: f.getAll('visibilities').map(String) as Visibility[]}}, 'Oferta cadastrada. Agora você pode matricular uma pessoa.'); if(next)close();}}><div className="mg-form-grid"><Field label="Nome da oferta" wide><input required name="title" placeholder="Ex.: AgroEnglish com acompanhamento mensal" minLength={3} maxLength={150}/></Field><Field label="Tipo de oferta"><select name="type">{OFFER_TYPES.map(t => <option key={t}>{t}</option>)}</select></Field><Field label="Preço (R$)"><input required name="price" type="number" min="0" max="1000000" step="0.01" placeholder="200,00"/></Field><Field label="Acesso (dias)"><input required name="accessDays" type="number" min="1" max="3650" defaultValue="30"/></Field><Field label="Carência (dias)"><input required name="graceDays" type="number" min="0" max="365" defaultValue="5"/></Field><Field label="Horas de atendimento incluídas"><input required name="hours" type="number" min="0" max="1000" step="0.5" defaultValue="0"/></Field><fieldset className="mg-check-fieldset mg-field-wide"><legend>Cursos incluídos</legend><p>Selecione um ou mais cursos para compor o acesso.</p><div className="mg-checkbox-grid">{data.courses.map(c => <label key={c.id}><input type="checkbox" name="courseIds" value={c.id} defaultChecked={c.id === courseId}/><span>{c.title}<small>{c.program} · {c.level}</small></span></label>)}</div></fieldset><fieldset className="mg-check-fieldset mg-field-wide"><legend>Visibilidade</legend><p>Selecione onde a oferta pode aparecer.</p><div className="mg-checkbox-grid">{VISIBILITIES.map((v, i) => <label key={v}><input type="checkbox" name="visibilities" value={v} defaultChecked={i === 0}/><span>{v}</span></label>)}</div></fieldset></div><FormActions label="Criar oferta" onClose={close}/></form></Dialog>;
}
function EnrollmentForm({personId, offerId}: {personId?: string; offerId?: string}) {
  const {data, role, close, run} = usePreview(); const router = useRouter();
  return <Dialog title="Nova matrícula" subtitle="A matrícula vincula a pessoa a uma oferta. Ela começa com o acesso pendente." onClose={close}><form onSubmit={e => {e.preventDefault(); const f = new FormData(e.currentTarget); if(run({type: 'enrollment.create', personId: text(f,'personId'), offerId: text(f,'offerId')}, 'Matrícula criada. Confirme o pagamento para liberar o acesso.')){close();router.push('/gestao/matriculas');}}}><div className="mg-form-grid"><Field label="Pessoa" wide><select required name="personId" defaultValue={personId || ''}><option value="">Selecione o cadastro</option>{data.people.map(p => <option key={p.id} value={p.id}>{p.name}{!p.isStudent ? ' · contato do CRM' : ''}</option>)}</select><small>Uma pessoa do CRM é reaproveitada, sem recadastro.</small></Field><Field label="Oferta" wide><select required name="offerId" defaultValue={offerId || ''}><option value="">Escolha a oferta</option>{data.offers.map(o => <option key={o.id} value={o.id}>{o.title}{canSeeFinance(role) ? ` · ${money(o.priceCents)}` : ''}</option>)}</select></Field><div className="mg-inline-guide mg-field-wide"><Icon name="shield"/><p>A confirmação manual do pagamento ou a liberação excepcional pelo Principal ativa o acesso. O comprovante enviado sozinho não libera.</p></div></div><FormActions label="Criar matrícula pendente" onClose={close}/></form></Dialog>;
}

function Dialogs({modal, onReset}: {modal: Modal; onReset: () => void}) {
  const {data, role, close, run} = usePreview();
  if (modal.kind === 'student') return <StudentForm personId={modal.personId}/>;
  if (modal.kind === 'lead') return <LeadForm leadId={modal.leadId} initialStage={modal.stage}/>;
  if (modal.kind === 'course') return <CourseForm courseId={modal.courseId}/>;
  if (modal.kind === 'module') return <ModuleForm courseId={modal.courseId}/>;
  if (modal.kind === 'lesson') return <LessonForm courseId={modal.courseId} moduleId={modal.moduleId} lessonId={modal.lessonId}/>;
  if (modal.kind === 'offer') return <OfferForm courseId={modal.courseId}/>;
  if (modal.kind === 'enrollment') return <EnrollmentForm personId={modal.personId} offerId={modal.offerId}/>;
  if (modal.kind === 'reset') return <Dialog title="Recomeçar demonstração?" subtitle="Os cadastros feitos neste navegador serão substituídos pelos exemplos iniciais." onClose={close}><div className="mg-dialog-body"><p>Isso afeta somente esta demonstração. Os dados da plataforma de aulas permanecem separados.</p></div><div className="mg-form-actions"><button className="mg-btn mg-outline" onClick={close}>Continuar explorando</button><button className="mg-btn mg-primary" onClick={onReset}>Restaurar exemplos</button></div></Dialog>;


  const enrollment = data.enrollments.find(e => e.id === modal.enrollmentId);
  if (!enrollment) return null;
  const person = data.people.find(p => p.id === enrollment.personId)!; const offer = data.offers.find(o => o.id === enrollment.offerId)!;
  const isPayment = modal.kind === 'payment'; const isGrant = modal.kind === 'grant';
  return <Dialog title={isPayment ? 'Confirmar pagamento' : isGrant ? 'Liberação pelo Principal' : 'Rejeitar comprovante'} subtitle={`${person.name} · ${offer.title}`} onClose={close}><form onSubmit={e => {e.preventDefault(); const f = new FormData(e.currentTarget); const command: Command = isPayment ? {type: 'payment.confirm', enrollmentId: enrollment.id} : isGrant ? {type: 'access.grant', enrollmentId: enrollment.id, reason: text(f,'reason')} : {type: 'receipt.reject', enrollmentId: enrollment.id, reason: text(f,'reason')}; if(run(command, isPayment ? 'Pagamento confirmado. O curso já aparece na visão do aluno.' : isGrant ? 'Acesso liberado pelo Principal. O status do pagamento foi preservado.' : 'Comprovante rejeitado. Motivo registrado.'))close();}}><div className="mg-form-grid"><div className="mg-confirm-summary mg-field-wide"><Icon name={isGrant ? 'shield' : 'finance'} size={28}/><strong>{isPayment ? 'Conferência manual' : isGrant ? 'Uma exceção com registro' : 'Registre o que precisa ser corrigido'}</strong><p>{isPayment ? 'Esta ação confirma um pagamento de exemplo e libera os acessos incluídos na oferta.' : isGrant ? 'O acesso será ativado, e o status do pagamento permanecerá como está. A ação e o motivo ficam no histórico.' : 'O aluno poderá regularizar o comprovante. Nenhuma mensagem será enviada.'}</p>{isPayment && canSeeFinance(role) && <strong className="mg-confirm-price">{money(offer.priceCents)}</strong>}</div>{isPayment ? <label className="mg-consent mg-field-wide"><input type="checkbox" required/><span>Conferi o pagamento de exemplo e quero liberar o acesso.</span></label> : <Field label={isGrant ? 'Motivo da liberação' : 'Motivo da rejeição'} wide><textarea required name="reason" minLength={isGrant ? 5 : 1} placeholder={isGrant ? 'Ex.: teste de liberação autorizada pelo Principal' : 'O que precisa ser regularizado?'} maxLength={1000}/></Field>}</div><FormActions label={isPayment ? 'Confirmar e liberar acesso' : isGrant ? 'Liberar acesso e registrar motivo' : 'Rejeitar e registrar motivo'} onClose={close}/></form></Dialog>;
}
