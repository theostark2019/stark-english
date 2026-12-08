import Link from 'next/link';
import {StudentDashboard} from '@/components/StudentDashboard';
import {StreamingLibrary} from '@/components/StreamingLibrary';
import {buildStudentDashboard,emptyDashboardRecords} from '@/lib/student-dashboard';
import {initialWorkspace,type Person} from '@/lib/management-preview';
import {previewLibraryItems} from '@/lib/course-library-preview';

export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Primeiro acesso sem matrícula',description:'Demonstração do dashboard de uma conta nova, sem matrícula, cursos ou atividades.'};
const base='/gestao/primeiro-acesso';
const links={dashboard:base,mine:base+'?library=mine',explore:base+'?library=explore'};
const person:Person={id:'first-access-demo',name:'Alex Silva',email:'alex@example.com',phone:'',level:'',program:'',goal:'',isStudent:true};

/** An isolated fictional account with no enrolments, using the actual student dashboard. */
export default async function FirstAccessPreview({searchParams}:{searchParams:Promise<{library?:string;ficha?:string}>}){
 const query=await searchParams;
 const mode=query.library==='mine'||query.library==='explore'?query.library:null;
 const records=emptyDashboardRecords();records.name=person.name;
 const data=buildStudentDashboard(records,new Date(),{preview:true});
 const catalog=mode?previewLibraryItems(initialWorkspace(),person):null;
 return <div className="sd-preview-shell" lang="pt-BR"><header className="learning-appbar"><Link className="brand" href={base}>STARK <span>LEARNING</span></Link><nav aria-label="Navegação da demonstração de primeiro acesso"><Link href={links.dashboard}>Meu dashboard</Link><Link href={links.mine}>Minha biblioteca</Link><Link href={links.explore}>Explorar catálogo</Link><Link href="/gestao/portal/ana">Exemplo com curso</Link></nav></header><div role="main" className={mode?'cl-preview-page':'sd-page'}>
  {query.ficha==='1'?<section className="sd-dashboard"><div className="sd-preview-note"><span>◇</span><div><strong>Ficha fictícia · primeiro acesso</strong>Esta conta de exemplo ainda não tem matrícula, professor ou atividades.</div></div><div className="sd-heading"><div><p className="sd-eyebrow">MINHA FICHA</p><h1>{person.name}</h1><p>{person.email} · dados fictícios</p></div><Link className="sd-secondary" href={base}>Voltar ao dashboard</Link></div><div className="sd-empty"><h3>Seu perfil está começando.</h3><p>Os cursos e o acompanhamento pedagógico aparecerão depois da matrícula e da liberação do acesso.</p></div></section>:mode&&catalog?<StreamingLibrary items={catalog.explore} ownedItems={catalog.mine} signedIn preview view={mode} links={links}/>:<StudentDashboard data={data} previewDescription="Primeiro acesso de uma conta fictícia: nenhuma matrícula, curso contratado ou atividade registrada." toolbar={<span className="sd-secondary">Conta nova · 0 matrículas</span>} libraryLinks={links} fileHref={base+'?ficha=1'}/>}
 </div></div>;
}
