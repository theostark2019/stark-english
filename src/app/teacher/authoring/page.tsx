import Link from 'next/link';
import {requireSupervisor} from '@/lib/auth';
import {getAuthoringCatalog} from '@/lib/authoring-data';
import {AUTHORING_TEMPLATES,type CatalogKind} from '@/lib/authoring';
import {canonicalLessonPath} from '@/lib/existing-learning-catalog';
import {AuthoringAccessForm,AuthoringMetadataForm} from '@/components/AuthoringForms';
export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Criador de cursos e aulas'};

export default async function AuthoringHome({searchParams,basePath="/teacher/authoring"}:{searchParams:Promise<{kind?:string;q?:string;offset?:string}>;basePath?:string}){
 const {sb}=await requireSupervisor();const search=await searchParams;
 const kind:CatalogKind=search.kind==='lesson'||search.kind==='existing'?search.kind:'course';
 const query=(search.q||'').trim().slice(0,80);
 const offset=/^\d{1,6}$/.test(search.offset||'')?Math.min(100000,Number(search.offset)):0;
 let data;try{data=await getAuthoringCatalog(sb,kind,query,offset);}catch{return <main className="au-page"><h1>Criador de cursos e aulas</h1><p role="alert">Não foi possível carregar o acervo. Tente atualizar a página.</p><Link href="/teacher">Voltar ao painel</Link></main>;}
 const href=(next:number)=>basePath+'?'+new URLSearchParams({kind,q:query,offset:String(next)});
 return <main className="au-page">
  <nav className="au-breadcrumb"><Link href={basePath.startsWith('/gestao')?'/gestao':'/teacher'}>← Meu painel</Link><Link href="/teacher/supervision">Supervisão</Link><Link href="/courses">Catálogo de cursos ↗</Link><Link href="/teacher/authoring/offers">Ofertas e matrículas</Link></nav>
  <header className="au-hero"><p className="au-eyebrow">STARK LEARNING · CRIADOR · ETAPA 4 DE 5</p><h1>Seu próximo curso começa aqui.</h1><p>Organize rascunhos, preserve a autoria e acompanhe cada versão do conteúdo.</p>
   <div className="au-pills"><span>Acervo único</span><span>Histórico de versões</span><span>{data.access.canAuthor?'Criação habilitada':'Consulta do acervo'}</span></div></header>
  <section className="au-notice"><strong>Editor, revisão e publicação disponíveis.</strong><p>Prepare exercícios ou traga um JSON criado aqui, confira as alterações e reaproveite as aulas do acervo. Confira a prévia, envie para revisão e publique uma versão aprovada. Os cursos publicados podem ser vinculados às ofertas. A etapa 5, geração por IA, está em espera.</p>{data.access.canAuthor&&<Link href="/teacher/authoring/import">Importar cursos e aulas →</Link>}</section>
  {data.access.canAuthor?<section className="au-create-grid">
   <details className="au-card"><summary>Criar curso</summary><p>Defina o programa, o objetivo e o modelo do novo percurso.</p><AuthoringMetadataForm kind="course" programs={data.programs}/></details>
   <details className="au-card"><summary>Criar aula</summary><p>Comece com os blocos do SVO, do modelo aplicado ou com uma estrutura personalizada.</p><AuthoringMetadataForm kind="lesson" programs={data.programs}/></details>
  </section>:<p className="au-muted">Você pode consultar o acervo completo. O Principal pode habilitar a criação de rascunhos no seu perfil.</p>}
  <section className="au-library"><div className="au-heading"><div><p className="au-eyebrow">ACERVO PEDAGÓGICO</p><h2>Um lugar para cada criação.</h2></div><span>{data.total} {kind==='course'?'cursos':kind==='lesson'?'aulas novas':'aulas do acervo anterior'}</span></div>
   <nav className="au-tabs" aria-label="Tipo de conteúdo">{([['course','Cursos novos',data.counts.courses],['lesson','Aulas novas',data.counts.lessons],['existing','Acervo existente',data.counts.existing]] as const).map(([key,label,count])=><Link key={key} href={basePath+'?kind='+key} aria-current={kind===key?'page':undefined}>{label} <span>{count}</span></Link>)}</nav>
   <form className="au-search" role="search"><input type="hidden" name="kind" value={kind}/><label htmlFor="au-search">Buscar no acervo</label><div><input id="au-search" name="q" maxLength={80} defaultValue={query} placeholder="Título ou código da aula"/><button type="submit">Buscar</button></div></form>
   <div className="au-cards">{data.items.map(item=><article className="au-card" key={item.id}>
    <p className="au-eyebrow">{item.programTitle} · {item.level}</p><h3>{item.title}</h3>
    <div className="au-pills"><span>{item.state==='published'?'Publicado':item.state==='review'?'Em revisão':item.state==='approved'?'Aprovado':item.kind==='existing'?'Em preparação':'Rascunho'}</span>{item.revision&&<span>Versão {item.revision}</span>}</div>
    <p>{item.kind==='existing'?item.code:item.template?AUTHORING_TEMPLATES[item.template]:''}</p>{item.ownerLabel&&<p>Autoria: {item.ownerLabel}</p>}
    <Link href={item.kind==='existing'?canonicalLessonPath(item.code||'',item.id)||'/episodes/'+item.id:'/teacher/authoring/'+item.id}>{item.kind==='existing'?'Consultar aula original':'Abrir conteúdo'} →</Link>
   </article>)}</div>
   {!data.items.length&&<section className="au-card au-empty"><h3>{query?'Nenhum resultado para esta busca.':kind==='course'?'Seu primeiro curso pode começar agora.':'Suas aulas novas vão aparecer aqui.'}</h3><p>{query?'Experimente buscar por outro título.':'O acervo existente continua preservado, com suas atividades e registros.'}</p></section>}
   {(offset>0||offset+data.limit<data.total)&&<nav className="au-pagination" aria-label="Páginas do acervo">{offset>0&&<Link href={href(Math.max(0,offset-data.limit))}>← Anterior</Link>}<span>{offset+1}–{Math.min(offset+data.limit,data.total)} de {data.total}</span>{offset+data.limit<data.total&&<Link href={href(offset+data.limit)}>Próxima →</Link>}</nav>}
  </section>
  {data.access.manageAccess&&data.staff&&<details className="au-card au-access"><summary>Permissões do criador</summary><p>Consultar, criar, revisar e publicar são capacidades diferentes. As alterações ficam registradas no histórico administrativo.</p><AuthoringAccessForm staff={data.staff}/></details>}
 </main>;
}
