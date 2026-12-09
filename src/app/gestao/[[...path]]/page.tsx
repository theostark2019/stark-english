import {notFound} from 'next/navigation';
import {ManagementPreview} from '@/components/management/ManagementPreview';
import {libraryView} from '@/lib/course-library';
import {serverClient} from '@/lib/supabase/server';
import type {ManagementSnapshot} from '@/lib/management-notion';
import type {ReactNode} from 'react';
import AuthoringHome from '@/app/teacher/authoring/page';
import Offers from '@/app/teacher/authoring/offers/page';
import InvitationManagement from '@/app/teacher/invitations/page';
import CourseRequestsPage from '@/app/teacher/course-requests/page';
import StaffPage from '@/app/teacher/staff/page';
import '../management.css';

export const dynamic='force-dynamic';
export const metadata = {title: 'Stark Learning · Gestão', description: 'Demonstração navegável do painel de alunos, CRM, cursos, ofertas e matrículas da Stark Learning.'};

export default async function ManagementPage({params, searchParams}: {params: Promise<{path?: string[]}>; searchParams: Promise<{library?: string;kind?:string;q?:string;offset?:string}>}) {
  const {path = []} = await params;
  const sections = ['alunos', 'crm', 'cursos', 'ofertas', 'matriculas', 'financeiro', 'portal','convites','equipe'];
  if (path.length > 2 || (path.length && !sections.includes(path[0]))) notFound();
  const search=await searchParams;const library=search.library;
  const libraryMode=library==='mine'||library==='explore'?libraryView(library):undefined;
  const sb=await serverClient();const {data:{user}}=await sb.auth.getUser();
  if(!user)return <ManagementPreview libraryMode={libraryMode} section={path[0] || 'inicio'} entityId={path[1]} content={path[0]==='convites'?<section className="mg-panel"><div className="mg-panel-head"><div><h2>Convites e vínculos</h2><p>Os convites individuais estão disponíveis na gestão autenticada. Esta demonstração não envia mensagens nem cria acessos.</p></div></div><div className="mg-inset-text"><a className="mg-btn mg-primary" href="/login?next=/gestao/convites">Entrar na gestão</a></div></section>:undefined}/>;
  const {data:staff}=await sb.from('staff_profiles').select('hierarchy,active').eq('user_id',user.id).maybeSingle();
  if(!staff?.active||staff.hierarchy!=='Principal')return <section className="panel"><h1>Gestão da escola</h1><p>Esta área exige nível Principal ativo.</p><a href="/dashboard">Meu dashboard</a></section>;
  const {data,error}=await sb.rpc('management_workspace',{p_action:'read',p_data:{}});
  if(error||!data)return <section className="panel"><h1>Gestão da escola</h1><p role="alert">Não foi possível carregar sua base. Atualize a página para tentar novamente.</p></section>;
  let content:ReactNode;const section=path[0]||'inicio';
  if(section==='cursos')content=await AuthoringHome({searchParams:Promise.resolve(search),basePath:"/gestao/cursos"});
  if(section==='ofertas')content=await Offers();
  if(section==='matriculas')content=<><CourseRequestsPage/><Offers/></>;
  if(section==='convites')content=await InvitationManagement();
  if(section==='equipe')content=await StaffPage();
  if(section==='financeiro')content=<section className="mg-panel"><div className="mg-panel-head"><div><h2>Financeiro</h2><p>Os valores financeiros do Notion ainda não foram importados. O cadastro e o status de acesso não comprovam receita ou pagamento.</p></div></div></section>;
  if(section==='portal')content=<section className="mg-panel"><div className="mg-panel-head"><div><h2>Visão do aluno</h2><p>O acompanhamento real depende do vínculo da pessoa com sua conta LMS.</p></div></div><a href="/dashboard">Abrir meu dashboard</a></section>;
  return <ManagementPreview connectedSnapshot={data as ManagementSnapshot} section={section} entityId={path[1]} content={content}/>;
}
