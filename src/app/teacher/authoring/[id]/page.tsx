import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireSupervisor} from '@/lib/auth';
import {getAuthoringRecord} from '@/lib/authoring-data';
import {AUTHORING_TEMPLATES,isUuid} from '@/lib/authoring';
import {AuthoringMetadataForm} from '@/components/AuthoringForms';
export const dynamic='force-dynamic';
export default async function AuthoringDetail({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{revision?:string}>}){
 const {sb}=await requireSupervisor();const {id}=await params,search=await searchParams;
 if(!isUuid(id)||search.revision&&!/^[1-9]\d{0,5}$/.test(search.revision))notFound();
 let record;try{record=await getAuthoringRecord(sb,id,search.revision?Number(search.revision):undefined);}catch{return <main className="au-page"><h1>Rascunho indisponível</h1><p role="alert">Não foi possível carregar esta versão. Tente novamente.</p><Link href="/teacher/authoring">Voltar ao criador</Link></main>;}
 if(!record)notFound();
 const doc=record.document;
 return <main className="au-page"><nav className="au-breadcrumb"><Link href={'/teacher/authoring?kind='+record.kind}>← Voltar ao acervo</Link>{record.revision!==record.currentRevision&&<Link href={'/teacher/authoring/'+id}>Abrir versão atual →</Link>}</nav>
  <header className="au-hero"><p className="au-eyebrow">{record.kind==='course'?'CURSO':'AULA'} · RASCUNHO · VERSÃO {record.revision}</p><h1>{doc.title}</h1><p>{AUTHORING_TEMPLATES[doc.template]} · {doc.level} · {doc.minutes} minutos previstos</p><div className="au-pills"><span>{record.canEdit?'Edição do cadastro habilitada':'Somente consulta'}</span><span>Salvo em {new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(record.createdAt))}</span></div></header>
  <div className="au-detail-grid"><div>
   <section className="au-card"><h2>Cadastro e objetivos</h2>{record.canEdit?<AuthoringMetadataForm key={id+':'+record.revision} kind={record.kind} programs={[]} record={record}/>:<><p>{doc.description||'Descrição ainda não preenchida.'}</p><ul>{doc.objectives.map((goal,i)=><li key={i}>{goal}</li>)}</ul></>}</section>
   <section className="au-card"><h2>{'blocks' in doc?'Estrutura da aula':'Estrutura do curso'}</h2>
    {'blocks' in doc?<><p>Os blocos foram preparados a partir do modelo escolhido. A edição dos exercícios será habilitada na etapa 2.</p><ol className="au-blocks">{doc.blocks.map(block=><li key={block.id}><strong>{block.title}</strong><span>{block.instructions||'Conteúdo a preparar no editor.'}</span></li>)}</ol>{!doc.blocks.length&&<p>Você escolheu uma estrutura personalizada. Os blocos poderão ser adicionados na etapa 2.</p>}</>:
    <><p>Na etapa 2 você poderá montar módulos e referenciar aulas deste acervo.</p>{doc.modules.map(module=><article className="au-module" key={module.id}><h3>{module.title}</h3><p>{module.description}</p><p>{module.lessons.length} referências de aulas</p></article>)}{!doc.modules.length&&<p>Nenhum módulo cadastrado.</p>}</>}
   </section>
  </div><aside className="au-card"><h2>Histórico preservado</h2><p>Cada alteração significativa gera uma versão. Versões anteriores continuam disponíveis para consulta.</p><ol className="au-history">{record.history.map(version=><li key={version.revision}><Link aria-current={version.revision===record.revision?'page':undefined} href={'/teacher/authoring/'+id+'?revision='+version.revision}>Versão {version.revision}</Link><small>{new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(version.createdAt))}</small></li>)}</ol>{record.history.length===50&&<p>Exibindo as 50 versões mais recentes.</p>}</aside></div>
 </main>;
}
