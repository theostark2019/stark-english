'use client';
import {useRef,useState} from 'react';
import {addLessonReference,moveItem,type LessonReferenceSummary} from '@/lib/authoring-editor';
import type {AuthoringGateway,AuthoringSearchResult} from '@/lib/authoring-browser';
import type {CourseDocument,AuthoringLessonRef} from '@/lib/authoring';

export function AuthoringCourseBuilder({document,references,change,gateway,readOnly,demo=false,lessonHref}:{document:CourseDocument;references:LessonReferenceSummary[];
 change:(next:CourseDocument,group?:string)=>void;gateway:AuthoringGateway;readOnly:boolean;demo?:boolean;lessonHref?:(ref:AuthoringLessonRef)=>string}){
 const [selected,setSelected]=useState(document.modules[0]?.id||''),[source,setSource]=useState<'authored'|'legacy'>('authored'),[query,setQuery]=useState('');
 const [results,setResults]=useState<AuthoringSearchResult|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[cache,setCache]=useState<LessonReferenceSummary[]>([]);
 const serial=useRef(0),module=document.modules.find(m=>m.id===selected)||document.modules[0];
 const summary=(ref:AuthoringLessonRef)=>[...cache,...references].find(r=>r.id===ref.id&&(ref.revision==null||r.revision===ref.revision))||[...cache,...references].find(r=>r.id===ref.id);
 async function search(offset=0){
  const request=++serial.current;setBusy(true);setError('');
  try{const data=await gateway.search(source,query,offset);if(request!==serial.current)return;setResults(data);setCache(prev=>[...data.items,...prev.filter(p=>!data.items.some(n=>n.id===p.id))]);}
  catch{if(request===serial.current)setError('Não foi possível buscar as aulas. Tente novamente.');}finally{if(request===serial.current)setBusy(false);}
 }
 function updateModule(patch:Partial<NonNullable<typeof module>>,group:string){if(module)change({...document,modules:document.modules.map(m=>m.id===module.id?{...m,...patch}:m)},group);}
 async function pin(index:number,value:string){
  if(!module)return;
  const ref={...module.lessons[index],revision:value===''?null:Number(value)};
  updateModule({lessons:module.lessons.map((r,i)=>i===index?ref:r)},module.id+':revision:'+index);setError('');
  if(ref.revision==null||!Number.isInteger(ref.revision)||ref.revision<1)return;
  try{const rows=await gateway.resolve([ref]);if(!rows.length){setError('Essa versão não foi encontrada. Escolha uma versão existente antes de salvar.');return;}setCache(prev=>[...rows,...prev.filter(p=>!rows.some(r=>r.id===p.id&&r.revision===p.revision))]);}
  catch{setError('Não foi possível conferir a versão. O banco validará a referência ao salvar.');}
 }
 return <div className="ae-course-layout"><nav className="ae-outline" aria-label="Módulos do curso"><h3>Módulos</h3><ol>{document.modules.map((m,i)=><li key={m.id}><button type="button" aria-current={module?.id===m.id?'step':undefined} onClick={()=>setSelected(m.id)}><small>MÓDULO {i+1}</small><strong>{m.title||'Módulo sem título'}</strong><span>{m.lessons.length} aulas</span></button></li>)}</ol>
  {!readOnly&&<button type="button" className="ae-secondary" disabled={document.modules.length>=100} onClick={()=>{const id=crypto.randomUUID();change({...document,modules:[...document.modules,{id,title:'Novo módulo',description:'',lessons:[]}]});setSelected(id);}}>Adicionar módulo</button>}
 </nav><div className="ae-course-main">{module?<>
  <section className="au-card"><div className="ae-section-title"><h3>{module.title||'Módulo sem título'}</h3>{!readOnly&&<div className="ae-icon-actions"><button type="button" aria-label="Subir módulo" disabled={document.modules[0].id===module.id} onClick={()=>change({...document,modules:moveItem(document.modules,document.modules.indexOf(module),-1)})}>↑</button><button type="button" aria-label="Descer módulo" disabled={document.modules.at(-1)?.id===module.id} onClick={()=>change({...document,modules:moveItem(document.modules,document.modules.indexOf(module),1)})}>↓</button><button type="button" className="ae-danger" onClick={()=>change({...document,modules:document.modules.filter(m=>m.id!==module.id)})}>Remover módulo</button></div>}</div>
   <fieldset disabled={readOnly} className="ae-fields"><label className="ae-field">Título do módulo<input value={module.title} maxLength={150} onChange={e=>updateModule({title:e.target.value},module.id+':title')}/></label><label className="ae-field ae-field-wide">Descrição do módulo<textarea rows={3} maxLength={5000} value={module.description} onChange={e=>updateModule({description:e.target.value},module.id+':description')}/></label></fieldset>
   <h4>Aulas deste módulo</h4><ol className="ae-linked-lessons">{module.lessons.map((ref,index)=>{const lesson=summary(ref);return <li key={ref.id}><div><strong>{lesson?.title||'Referência de aula'}</strong><small>{lesson?.level} · {ref.revision!=null?'Versão '+ref.revision+' fixada':'Versão de trabalho atual'}</small>
    {lesson&&<a href={lessonHref?lessonHref(ref):(demo?'/gestao/criador?id='+ref.id:lesson.source==='legacy'?'/episodes/'+ref.id:'/teacher/authoring/'+ref.id)+(lesson.source==='authored'&&ref.revision!=null?(demo?'&':'?')+'revision='+ref.revision:'')}>Abrir aula →</a>}</div>
    {!readOnly&&<div className="ae-reference-actions">{lesson?.source!=='legacy'&&<label>Versão fixada · opcional<input type="number" min="1" max="999999" step="1" value={ref.revision??''} onChange={e=>void pin(index,e.target.value)}/></label>}<div className="ae-icon-actions"><button type="button" aria-label={'Subir aula '+(index+1)} disabled={index===0} onClick={()=>updateModule({lessons:moveItem(module.lessons,index,-1)},module.id+':reorder')}>↑</button><button type="button" aria-label={'Descer aula '+(index+1)} disabled={index===module.lessons.length-1} onClick={()=>updateModule({lessons:moveItem(module.lessons,index,1)},module.id+':reorder')}>↓</button><button type="button" className="ae-danger" aria-label={'Remover referência '+(index+1)} onClick={()=>updateModule({lessons:module.lessons.filter((_,i)=>i!==index)},module.id+':unlink')}>Remover referência</button></div></div>}
   </li>;})}</ol>{!module.lessons.length&&<p>Busque uma aula do acervo para adicionar a este módulo.</p>}<p className="ae-help">Remover uma referência ou um módulo mantém as aulas no acervo. A mesma aula pode ser usada em outros cursos.</p>
  </section>
  {!readOnly&&<section className="au-card ae-library-picker"><h3>Adicionar aulas do acervo</h3><form className="ae-picker-search" onSubmit={e=>{e.preventDefault();void search();}}><label>Origem<select value={source} onChange={e=>{setSource(e.target.value as 'authored'|'legacy');setResults(null);++serial.current;setBusy(false);}}><option value="authored">Aulas do criador</option><option value="legacy">Acervo existente</option></select></label><label>Buscar por título ou código<input maxLength={80} value={query} onChange={e=>setQuery(e.target.value)}/></label><button type="submit" disabled={busy}>{busy?'Buscando…':'Buscar aulas'}</button></form>
   {results&&<><div className="ae-search-results">{results.items.map(lesson=>{const included=document.modules.some(m=>m.lessons.some(r=>r.id===lesson.id));return <article key={lesson.id}><div><strong>{lesson.title}</strong><small>{lesson.programTitle} · {lesson.level} · {lesson.source==='legacy'?'Acervo existente':'Versão '+lesson.revision}</small></div><button type="button" className="ae-secondary" disabled={included||module.lessons.length>=200} onClick={()=>{try{change(addLessonReference(document,module.id,{id:lesson.id}));setError('');}catch(e){setError(e instanceof Error?e.message:'Não foi possível adicionar.');}}}>{included?'Já está no curso':'Adicionar aula'}</button></article>;})}</div>{!results.items.length&&<p>Nenhuma aula encontrada. Experimente outro título ou origem.</p>}<nav className="au-pagination" aria-label="Resultados do acervo">{results.offset>0&&<button type="button" className="ae-secondary" disabled={busy} onClick={()=>void search(Math.max(0,results.offset-results.limit))}>Anterior</button>}<span>{results.total} resultados</span>{results.offset+results.limit<results.total&&<button type="button" className="ae-secondary" disabled={busy} onClick={()=>void search(results.offset+results.limit)}>Próxima</button>}</nav></>}
  </section>}
 </>:<section className="au-card au-empty"><h3>Organize o percurso do curso.</h3><p>Adicione um módulo e escolha aulas do acervo. Os conteúdos continuam ligados às suas identidades originais.</p></section>}
 {error&&<p role="alert" className="au-error">{error}</p>}
 </div></div>;
}
