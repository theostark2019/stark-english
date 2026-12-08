'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {AUTHORING_LEVELS,AUTHORING_TEMPLATES,BLOCK_LABELS,authoringError,validateAuthoringDocument,type AuthoringDocument,type AuthoringRecord,type BlockType,type LessonDocument} from '@/lib/authoring';
import {blockPreparation,emptyBlockValue,BLOCK_DATA_SCHEMAS} from '@/lib/authoring-blocks';
import {changeDraft,cloneDocument,createAuthoringBlock,moveItem,newDraftHistory,redoDraft,removeLessonBlock,undoDraft,type LessonReferenceSummary} from '@/lib/authoring-editor';
import {realAuthoringGateway,type AuthoringGateway} from '@/lib/authoring-browser';
import {AuthoringBlockFields} from './AuthoringBlockFields';
import {AuthoringCourseBuilder} from './AuthoringCourseBuilder';
import {exportAuthoringRecord} from '@/lib/authoring-import';
import {downloadAuthoringText} from '@/lib/authoring-import-browser';
import {AuthoringWorkflow} from './AuthoringWorkflow';
import type {WorkflowGateway} from '@/lib/publication-gateway';

export function AuthoringEditor({initialRecord,initialReferences=[],gateway:provided,demo=false,baseHref,workflowGateway,lessonHref}:{initialRecord:AuthoringRecord;initialReferences?:LessonReferenceSummary[];gateway?:AuthoringGateway;demo?:boolean;baseHref?:string;workflowGateway?:WorkflowGateway;lessonHref?:(ref:{id:string;revision?:number|null})=>string}){
 const realGateway=useMemo(()=>realAuthoringGateway(),[]),gateway=provided||realGateway;
 const [record,setRecord]=useState(initialRecord),[history,setHistory]=useState(()=>newDraftHistory(initialRecord.document));
 const [baseline,setBaseline]=useState(()=>JSON.stringify(initialRecord.document)),[selected,setSelected]=useState('blocks' in initialRecord.document?initialRecord.document.blocks[0]?.id||'':'');
 const [newType,setNewType]=useState<BlockType>('vocabulary'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[conflict,setConflict]=useState(false),[refreshMissing,setRefreshMissing]=useState(false),[destination,setDestination]=useState<string|null>(null);
 const document=history.document,dirty=JSON.stringify(document)!==baseline,readOnly=!record.canEdit;
 const docRef=useRef(document),saving=useRef(false),allowExit=useRef(false),exitDialog=useRef<HTMLDialogElement>(null);docRef.current=document;
 const currentHref=baseHref||'/teacher/authoring/'+record.id;
 const change=(next:AuthoringDocument,group:string|null=null)=>{if(readOnly||saving.current)return;setHistory(h=>changeDraft(h,next,group));setError('');setNotice('');};
 useEffect(()=>{
  if(!dirty)return;
  const unload=(event:BeforeUnloadEvent)=>{if(allowExit.current)return;event.preventDefault();event.returnValue='';};
  const click=(event:MouseEvent)=>{
   if(allowExit.current||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const anchor=(event.target as Element|null)?.closest?.('a[href]') as HTMLAnchorElement|null;
   if(!anchor||anchor.target==='_blank'||anchor.hasAttribute('download'))return;
   const next=new URL(anchor.href,window.location.href),current=new URL(window.location.href);
   if(next.href===current.href||next.pathname===current.pathname&&next.search===current.search&&next.hash)return;
   if(!['http:','https:'].includes(next.protocol))return;
   event.preventDefault();event.stopPropagation();setDestination(next.href);
  };
  window.addEventListener('beforeunload',unload);window.document.addEventListener('click',click,true);
  return ()=>{window.removeEventListener('beforeunload',unload);window.document.removeEventListener('click',click,true);};
 },[dirty]);
 useEffect(()=>{const dialog=exitDialog.current;if(destination&&!dialog?.open)dialog?.showModal();else if(!destination&&dialog?.open)dialog.close();},[destination]);
 async function save(){
  if(readOnly||saving.current)return;
  const snapshot=cloneDocument(docRef.current),errors=validateAuthoringDocument(record.kind,snapshot);setError('');setNotice('');setConflict(false);
  if(errors.length){setError(errors.slice(0,8).join(' '));return;}
  saving.current=true;setBusy(true);
  try{
   const result=await gateway.save(record,snapshot);
   setBaseline(JSON.stringify(snapshot));setRefreshMissing(!result.record);
   const location=new URL(window.location.href);if(location.searchParams.has('revision')){location.searchParams.delete('revision');window.history.replaceState(window.history.state,'',location.href);}
   setRecord(result.record||{...record,revision:result.revision,currentRevision:result.revision,document:snapshot});
   setNotice(result.record?'Versão '+result.revision+' salva.':'Versão '+result.revision+' salva. Atualize a página para conferir o histórico.');
  }catch(e){const failure=e as {code?:string;message?:string};setError(authoringError(failure));setConflict(failure?.code==='40001');}
  finally{saving.current=false;setBusy(false);}
 }
 const selectedBlock='blocks' in document?(document.blocks.find(b=>b.id===selected)||document.blocks[0]):null;
 const prepared='blocks' in document?document.blocks.filter(b=>!blockPreparation(b,document).length).length:0;
 const validation=validateAuthoringDocument(record.kind,document);
 const timestamp=(value:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(value));
 return <main className="au-page ae-page" lang="pt-BR">
  <nav className="au-breadcrumb"><a href={demo?'/gestao/criador':'/teacher/authoring?kind='+record.kind}>← Acervo do criador</a>{!demo&&<a href="/teacher">Painel do professor</a>}<a href={demo?'/gestao/criador/importar':'/teacher/authoring/import'}>Importar cursos e aulas</a>{record.revision!==record.currentRevision&&<a href={currentHref}>Abrir versão atual →</a>}</nav>
  <header className="au-hero ae-hero"><p className="au-eyebrow">CRIADOR · ETAPA 4 DE 5 · {record.kind==='course'?'CURSO':'AULA'}</p><h1>{document.title||'Seu próximo conteúdo'}</h1>
   <p>{AUTHORING_TEMPLATES[document.template]} · {document.level} · {document.minutes} minutos previstos</p><div className="au-pills"><span>{readOnly?'Somente consulta':'Edição por blocos'}</span><span>Versão {record.revision}</span><span>{dirty?'Alterações sem salvar':'Tudo salvo nesta versão'}</span>{!refreshMissing&&<span>Registro: {timestamp(record.createdAt)}</span>}</div>
  </header>
  <div className="ae-toolbar"><div><strong>{'blocks' in document?prepared+' de '+document.blocks.length+' blocos com elementos principais':document.modules.length+' módulos · '+document.modules.reduce((n,m)=>n+m.lessons.length,0)+' aulas referenciadas'}</strong><small>Salve, confira a prévia e envie a versão para revisão.</small></div>
   {!readOnly&&<div className="ae-toolbar-actions"><button type="button" className="ae-secondary" disabled={busy||!history.undo.length} onClick={()=>{setHistory(undoDraft);setError('');setNotice('');}}>Desfazer</button><button type="button" className="ae-secondary" disabled={busy||!history.redo.length} onClick={()=>{setHistory(redoDraft);setError('');setNotice('');}}>Refazer</button><button type="button" disabled={busy||!dirty} onClick={()=>void save()}>{busy?'Salvando…':'Salvar nova versão'}</button></div>}
  </div>
  {record.revision===record.currentRevision&&<div className="au-actions ai-export"><button type="button" className="ae-secondary" disabled={busy||dirty} onClick={()=>downloadAuthoringText(JSON.stringify(exportAuthoringRecord(record),null,2),'stark-learning-'+record.id+'.json')}>Exportar versão salva em JSON</button><span>Preserve o ID e a versão ao editar na conversa e importar novamente.</span></div>}
  {error&&<p role="alert" className="au-error">{error}</p>}{notice&&<p role="status" className="au-success">{notice}</p>}
  {(!demo||workflowGateway)&&<AuthoringWorkflow record={record} dirty={dirty} busy={busy} demo={demo} gateway={workflowGateway} onChange={next=>{setRecord(next);setHistory(newDraftHistory(next.document));setBaseline(JSON.stringify(next.document));setNotice('Estado atualizado.');}}/>}
  {(conflict||refreshMissing)&&<p className="ae-help">Suas alterações continuam nesta tela. <a href={currentHref}>Recarregar versão atual</a></p>}
  <details className="au-card ae-settings"><summary>Cadastro e objetivos</summary><fieldset className="ae-fields" disabled={readOnly||busy}>
   <label className="ae-field ae-field-wide">Título<input maxLength={150} value={document.title} onChange={e=>change({...document,title:e.target.value},'metadata:title')}/></label>
   <label className="ae-field">Nível CEFR<select value={document.level} onChange={e=>change({...document,level:e.target.value as AuthoringDocument['level']},'metadata:level')}>{AUTHORING_LEVELS.map(level=><option key={level}>{level}</option>)}</select></label>
   <label className="ae-field">Duração estimada, em minutos<input type="number" min={record.kind==='course'?0:1} max={record.kind==='course'?60000:600} step="1" value={document.minutes} onChange={e=>change({...document,minutes:Number(e.target.value)},'metadata:minutes')}/></label>
   <label className="ae-field ae-field-wide">Descrição<textarea maxLength={10000} rows={3} value={document.description} onChange={e=>change({...document,description:e.target.value},'metadata:description')}/></label>
   <label className="ae-field ae-field-wide">Objetivos, um por linha<textarea rows={3} maxLength={12000} value={document.objectives.join('\n')} onChange={e=>change({...document,objectives:e.target.value===''?[]:e.target.value.split('\n')},'metadata:objectives')} onBlur={()=>change({...document,objectives:document.objectives.map(s=>s.trim()).filter(Boolean)},'metadata:objectives')}/></label>
  </fieldset></details>
  {'blocks' in document?<div className="ae-lesson-layout"><nav className="ae-outline" aria-label="Blocos da aula"><div className="ae-section-title"><h2>Blocos da aula</h2><span>{document.blocks.length}/40</span></div><ol>{document.blocks.map((block,index)=><li key={block.id}><button type="button" aria-current={selectedBlock?.id===block.id?'step':undefined} onClick={()=>setSelected(block.id)}><small>BLOCO {String(index+1).padStart(2,'0')} · {BLOCK_LABELS[block.type]}</small><strong>{block.title||'Bloco sem título'}</strong><span>{blockPreparation(block,document).length?'Em preparação':'Elementos preenchidos'}</span></button></li>)}</ol>
   {!readOnly&&<div className="ae-add-block"><label>Novo bloco<select value={newType} disabled={busy} onChange={e=>setNewType(e.target.value as BlockType)}>{Object.entries(BLOCK_LABELS).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label><button type="button" className="ae-secondary" disabled={busy||document.blocks.length>=40} onClick={()=>{const block=createAuthoringBlock(newType,crypto.randomUUID());change({...document,blocks:[...document.blocks,block]});setSelected(block.id);}}>Adicionar bloco</button></div>}
  </nav><div className="ae-block-main">{selectedBlock?<section className="au-card"><div className="ae-section-title"><div><p className="au-eyebrow">{BLOCK_LABELS[selectedBlock.type]}</p><h2>{selectedBlock.title||'Bloco sem título'}</h2></div>{!readOnly&&<div className="ae-icon-actions"><button type="button" disabled={busy||document.blocks[0].id===selectedBlock.id} aria-label="Subir bloco" onClick={()=>change({...document,blocks:moveItem(document.blocks,document.blocks.indexOf(selectedBlock),-1)})}>↑</button><button type="button" disabled={busy||document.blocks.at(-1)?.id===selectedBlock.id} aria-label="Descer bloco" onClick={()=>change({...document,blocks:moveItem(document.blocks,document.blocks.indexOf(selectedBlock),1)})}>↓</button><button type="button" className="ae-danger" disabled={busy} onClick={()=>{try{change(removeLessonBlock(document,selectedBlock.id));}catch(e){setError(e instanceof Error?e.message:'Não foi possível remover.');}}}>Remover bloco</button></div>}</div>
   <fieldset disabled={readOnly||busy}><AuthoringBlockFields block={selectedBlock} blocks={document.blocks} onChange={(next,group)=>change({...document,blocks:document.blocks.map(b=>b.id===next.id?next:b)},group)}/></fieldset>
   {blockPreparation(selectedBlock,document).length>0&&<p className="ae-preparation">Você pode salvar o rascunho e continuar preenchendo os elementos deste bloco depois.</p>}
   {!readOnly&&<details className="ae-reset"><summary>Reiniciar campos deste bloco</summary><p>O título e a orientação serão mantidos. A ação pode ser desfeita enquanto você edita.</p><button type="button" className="ae-secondary" disabled={busy} onClick={()=>change({...document,blocks:document.blocks.map(b=>b.id===selectedBlock.id?{...b,data:emptyBlockValue(BLOCK_DATA_SCHEMAS[b.type]) as typeof b.data}:b)})}>Reiniciar campos</button></details>}
  </section>:<section className="au-card au-empty"><h2>Monte a estrutura da sua aula.</h2><p>Escolha o tipo de bloco para começar a preparar o conteúdo.</p></section>}</div></div>:
  <fieldset disabled={busy}><AuthoringCourseBuilder document={document} references={initialReferences} change={change} gateway={gateway} readOnly={readOnly} demo={demo} lessonHref={lessonHref}/></fieldset>}
  {validation.length>0&&<details className="au-card ae-validation"><summary>Campos que precisam de ajuste ({validation.length})</summary><ul>{validation.slice(0,20).map((message,i)=><li key={i}>{message}</li>)}</ul></details>}
  <details className="au-card ae-history"><summary>Histórico de versões</summary><p>Versões anteriores são preservadas para consulta. As alterações do editor são salvas em uma nova versão.</p><ol className="au-history">{record.history.map(version=><li key={version.revision}><a aria-current={version.revision===record.revision?'page':undefined} href={currentHref+(currentHref.includes('?')?'&':'?')+'revision='+version.revision}>Versão {version.revision}</a><small>{timestamp(version.createdAt)}</small></li>)}</ol></details>
  <dialog ref={exitDialog} className="ae-exit-dialog" onCancel={e=>{e.preventDefault();setDestination(null);}}><h2>Você tem alterações sem salvar.</h2><p>Continue editando para salvar uma nova versão, ou saia mantendo a última versão salva.</p><div className="au-actions"><button type="button" onClick={()=>setDestination(null)}>Continuar editando</button><button type="button" className="ae-secondary" onClick={()=>{if(destination){allowExit.current=true;window.location.assign(destination);}}}>Sair sem salvar</button></div></dialog>
 </main>;
}
