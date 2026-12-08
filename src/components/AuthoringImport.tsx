'use client';
import {useMemo,useRef,useState} from 'react';
import {BLOCK_LABELS,type AuthoringCatalog,type AuthoringBlock} from '@/lib/authoring';
import {IMPORT_ISSUES,IMPORT_STATUS,IMPORT_MAX_BYTES,newImportExample,parseImportText,reuseImportReference,type ImportBundle,type ImportPlan,type ImportRow} from '@/lib/authoring-import';
import {authoringImportPrompt} from '@/lib/authoring-import-prompt';
import {realImportGateway,downloadAuthoringText,type ImportGateway} from '@/lib/authoring-import-browser';
import {AuthoringBlockFields} from './AuthoringBlockFields';

const fields:Record<string,string>={title:'título',description:'descrição',level:'nível',template:'modelo',objectives:'objetivos',minutes:'duração',blocks:'exercícios',modules:'módulos'};
export function AuthoringImport({programs,canAuthor=true,gateway:provided,demo=false}:{programs:AuthoringCatalog['programs'];canAuthor?:boolean;gateway?:ImportGateway;demo?:boolean}){
 const real=useMemo(()=>realImportGateway(),[]),gateway=provided||real;
 const [raw,setRaw]=useState(''),[program,setProgram]=useState(programs[0]?.id||''),[review,setReview]=useState<{bundle:ImportBundle;plan:ImportPlan}|null>(null),[result,setResult]=useState<ImportPlan|null>(null);
 const [errors,setErrors]=useState<string[]>([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState(0),[blockId,setBlockId]=useState('');
 const inFlight=useRef(false),fileSerial=useRef(0);
 const back=demo?'/gestao/criador':'/teacher/authoring';
 function input(value:string){++fileSerial.current;setRaw(value);setReview(null);setResult(null);setErrors([]);setNotice('');setSelected(0);setBlockId('');}
 async function readFile(file:File|undefined){
  if(!file||inFlight.current)return;
  if(file.size>IMPORT_MAX_BYTES||!file.name.toLowerCase().endsWith('.json')){setErrors(['Escolha um arquivo .json de até 768 KiB.']);setReview(null);setResult(null);return;}
  const serial=++fileSerial.current;inFlight.current=true;setBusy(true);
  try{const text=await file.text();if(serial===fileSerial.current)input(text);}catch{setErrors(['Não foi possível ler o arquivo. Você pode colar seu JSON no campo abaixo.']);}
  finally{inFlight.current=false;setBusy(false);}
 }
 async function analyze(){
  if(inFlight.current)return;const parsed=parseImportText(raw);setErrors(parsed.errors);setResult(null);setNotice('');
  if(!parsed.bundle){setReview(null);return;}
  inFlight.current=true;setBusy(true);
  try{const plan=await gateway.preview(parsed.bundle);setReview({bundle:parsed.bundle,plan});setSelected(0);setBlockId('');setNotice(plan.valid?'Análise pronta. Confira o lote abaixo antes de importar.':'Análise pronta. Confira abaixo os itens que precisam de ajuste.');}
  catch(e){setReview(null);const code=(e as {code?:string}).code;setErrors([code==='42501'?'Sua permissão de criação não está ativa. Peça ao Principal para conferir.':'Não foi possível analisar o acervo. O arquivo continua nesta tela. Tente novamente.']);}
  finally{inFlight.current=false;setBusy(false);}
 }
 async function apply(){
  if(inFlight.current||!review?.plan.valid||result)return;
  inFlight.current=true;setBusy(true);setErrors([]);setNotice('');
  try{const saved=await gateway.commit(review.bundle,review.plan);setResult(saved);setNotice('Importação concluída. Os conteúdos continuam em rascunho.');}
  catch(e){const code=(e as {code?:string}).code;setReview(null);setErrors([code==='40001'?'O acervo ou a versão mudou desde a análise. Analise novamente antes de importar.':code==='42501'?'Sua permissão mudou. Nenhuma nova gravação foi autorizada.':'Não foi possível confirmar a importação. Analise o mesmo arquivo novamente para conferir se o lote foi gravado. Não troque os IDs.']);}
  finally{inFlight.current=false;setBusy(false);}
 }
 const active=review?.bundle.items[selected],row=review?.plan.rows[selected];
 const blocks:AuthoringBlock[]=active&&active.kind==='lesson'&&'blocks' in active.document?active.document.blocks:[];
 const block=blocks.find(b=>b.id===blockId)||blocks[0];
 const link=(r:ImportRow)=>demo?'/gestao/criador?id='+r.id:(r.kind==='reference'&&r.dependencies[0]?.source==='legacy'?'/episodes/'+r.id:'/teacher/authoring/'+r.id)+(r.kind==='reference'&&r.nextRevision!=null?'?revision='+r.nextRevision:'');
 const prompt=useMemo(authoringImportPrompt,[]);
 return <main className="au-page ai-page" lang="pt-BR">
  <nav className="au-breadcrumb"><a href={back}>← Acervo do criador</a>{demo&&<a href="/teacher/authoring/import">Importação com login</a>}</nav>
  <header className="au-hero"><p className="au-eyebrow">CRIADOR · ETAPA 3 DE 5</p><h1>Da sua ideia ao acervo.</h1><p>Traga cursos e aulas preparados aqui. Confira o conteúdo e as referências antes de salvar os rascunhos.</p><div className="au-pills"><span>1. Preparar JSON</span><span>2. Conferir análise</span><span>3. Importar em rascunho</span></div></header>
  {demo&&<section className="au-notice"><strong>Demonstração com dados fictícios</strong><p>A importação deste exemplo fica nesta aba. Você pode abrir o material importado no mesmo editor e repetir o lote para conferir que ele é reaproveitado. Nenhum registro real será criado.</p></section>}
  {!canAuthor?<section className="au-card"><h2>Criação não habilitada</h2><p>Você pode consultar o acervo. O Principal pode habilitar criação para que você importe os próprios rascunhos.</p></section>:<>
   <section className="au-card ai-source"><h2>1. Prepare o material</h2><p>Escolha um arquivo JSON ou cole o conteúdo. Para editar algo que já existe, exporte a versão atual pelo editor e preserve seus IDs.</p>
    <fieldset disabled={busy} className="ae-fields">
     <label className="ae-field">Arquivo JSON<input type="file" accept=".json,application/json" onChange={e=>{void readFile(e.target.files?.[0]);e.target.value='';}}/><small>Até 768 KiB e 30 itens por lote. PDFs, Word, HTML e ZIP não são importados nesta etapa.</small></label>
     <label className="ae-field">Programa para os exemplos<select value={program} onChange={e=>setProgram(e.target.value)}>{programs.map(p=><option value={p.id} key={p.id}>{p.title}</option>)}</select><small>O programa do arquivo importado é o programId já declarado no JSON.</small></label>
     <div className="au-actions ae-field-wide"><button type="button" className="ae-secondary" disabled={!program} onClick={()=>input(JSON.stringify(newImportExample('svo',program,()=>crypto.randomUUID()),null,2))}>Carregar exemplo SVO</button><button type="button" className="ae-secondary" disabled={!program} onClick={()=>input(JSON.stringify(newImportExample('applied',program,()=>crypto.randomUUID()),null,2))}>Carregar exemplo aplicado</button></div>
     <label className="ae-field ae-field-wide">Conteúdo JSON<textarea className="ai-json" rows={9} value={raw} onChange={e=>input(e.target.value)} spellCheck={false} placeholder="Cole o JSON de curso/aula produzido aqui…"/><small>Referências reaproveitam aulas existentes. Nenhum texto do arquivo é executado como código.</small></label>
     <div className="au-actions ae-field-wide"><button type="button" disabled={!raw.trim()} onClick={()=>void analyze()}>{busy?'Processando…':'Analisar importação'}</button><button type="button" className="ae-secondary" disabled={!raw.trim()} onClick={()=>downloadAuthoringText(raw,'stark-learning-importacao.json')}>Baixar este JSON</button></div>
    </fieldset>
   </section>
   <details className="au-card ai-prompt"><summary>Orientações para criar ou editar aqui</summary><p>Baixe o JSON, envie-o na conversa e use estas orientações. O gerador por IA dentro da plataforma será entregue na etapa 5.</p><label className="ae-field">Instruções para a conversa<textarea rows={8} readOnly value={prompt}/></label><button type="button" className="ae-secondary" onClick={async()=>{try{await navigator.clipboard.writeText(prompt);setNotice('Orientações copiadas.');}catch{setNotice('Selecione e copie as orientações no campo acima.');}}}>Copiar orientações</button></details>
   {errors.length>0&&<div role="alert" className="au-error"><strong>Confira antes de prosseguir.</strong><ul>{errors.slice(0,20).map((e,i)=><li key={i}>{e}</li>)}</ul></div>}
   {notice&&<p role="status" className="au-success">{notice}</p>}
   {review&&<section className="ai-review"><div className="au-heading"><div><p className="au-eyebrow">{result?'LOTE CONCLUÍDO':'O QUE SERÁ SALVO'}</p><h2>2. Confira o lote</h2></div></div><div className="ai-counts">{Object.entries(review.plan.counts).map(([key,count])=><div key={key}><strong>{count}</strong><span>{IMPORT_STATUS[key as keyof typeof IMPORT_STATUS]}</span></div>)}</div>
    <p className="ae-help">Possíveis duplicações são comparadas por título, nível e programa. Os IDs definem a identidade; a análise não garante equivalência pedagógica entre textos diferentes.</p>
    <div className="ai-review-layout"><nav className="ae-outline" aria-label="Itens da importação"><ol>{review.plan.rows.map(r=><li key={r.id}><button type="button" aria-current={selected===r.index?'step':undefined} onClick={()=>{setSelected(r.index);setBlockId('');}}><small>{r.kind==='course'?'CURSO':r.kind==='lesson'?'AULA':'REFERÊNCIA'} · {r.programTitle}</small><strong>{r.title}</strong><span>{IMPORT_STATUS[r.status]}</span></button></li>)}</ol></nav>
     {active&&row&&<section className="au-card ai-inspect"><p className="au-eyebrow">{IMPORT_STATUS[row.status]}</p><h3>{row.title}</h3><p>{row.programTitle}{row.currentRevision!=null?' · Versão antes da importação '+row.currentRevision:''}{row.nextRevision!=null?' · Versão após importar '+row.nextRevision:''}</p>
      {row.changes.length>0&&<p>Seções alteradas: {row.changes.map(k=>fields[k]||k).join(', ')}.</p>}
      {row.currentRevision!=null&&row.kind!=='reference'&&<a href={link(row)} target="_blank" rel="noopener noreferrer">Consultar registro atual ↗</a>}
      {row.issues.length>0&&<ul className="ai-issues">{row.issues.map((code,i)=><li key={i}>{IMPORT_ISSUES[code]||'Confira este item antes de importar.'}</li>)}</ul>}
      {row.matches.map(match=><article className="ai-match" key={match.id}><strong>{match.title}</strong><small>{match.level} · {match.source==='legacy'?'Acervo existente':'Acervo do criador'} · {match.code||match.id}</small><button type="button" className="ae-secondary" disabled={busy||Boolean(result)} onClick={()=>{input(JSON.stringify(reuseImportReference(review.bundle,row.id,match),null,2));setNotice('Identidade existente reaproveitada no JSON. Clique em Analisar importação novamente para conferir.');}}>{match.kind==='course'?'Continuar no curso existente':'Reaproveitar esta aula'}</button><p className="ae-help">O JSON será ajustado. Analise novamente para conferir as referências.</p></article>)}
      {active.kind!=='reference'&&<><dl className="ai-metadata"><div><dt>Nível</dt><dd>{active.document.level}</dd></div><div><dt>Duração</dt><dd>{active.document.minutes} min</dd></div></dl><p className="ai-copy">{active.document.description}</p><ul>{active.document.objectives.map((o,i)=><li key={i}>{o}</li>)}</ul></>}
      {blocks.length>0&&<><label className="ae-field">Conferir bloco<select value={block?.id||''} onChange={e=>setBlockId(e.target.value)}>{blocks.map((b,i)=><option key={b.id} value={b.id}>{i+1}. {b.title} · {BLOCK_LABELS[b.type]}</option>)}</select></label>{block&&<fieldset disabled className="ai-readonly"><AuthoringBlockFields block={block} blocks={blocks} onChange={()=>{}}/></fieldset>}</>}
      {active.kind==='course'&&'modules' in active.document&&active.document.modules.map(m=><div key={m.id} className="au-module"><h4>{m.title}</h4><p>{m.description}</p><ol>{m.lessons.map(ref=><li key={ref.id}>{row.dependencies.find(d=>d.id.toLowerCase()===ref.id.toLowerCase())?.title||'Referência a conferir'}{ref.revision!=null?' · versão '+ref.revision:''}</li>)}</ol></div>)}
      {active.kind==='reference'&&<p>A referência mantém a aula no endereço e no acervo originais. Nenhum corpo de exercício será copiado.</p>}
     </section>}
    </div>
    <section className="au-notice ai-apply"><h2>3. {result?'Importação concluída':'Salve em rascunho'}</h2><p>{review.plan.valid?'O lote será gravado em uma única operação. Aulas existentes mantêm o histórico; matrículas e acessos não são alterados.':'Ajuste os itens sinalizados e analise novamente. O lote inteiro precisa estar válido para gravar.'}</p>
     {!result&&<button type="button" disabled={busy||!review.plan.valid} onClick={()=>void apply()}>{busy?'Importando…':review.plan.counts.create+review.plan.counts.update?'Importar em rascunho':'Concluir reaproveitamento'}</button>}
     {result&&<ul>{result.rows.map(r=><li key={r.id}><a href={link(r)}>{r.title} →</a> <span>{IMPORT_STATUS[r.status]}</span></li>)}</ul>}
    </section>
   </section>}
  </>}
 </main>;
}
