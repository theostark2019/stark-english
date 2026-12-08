'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {browserClient} from '@/lib/supabase/browser';
import {AUTHORING_LEVELS,AUTHORING_TEMPLATES,newAuthoringDocument,validateAuthoringDocument,authoringError,isUuid,
 type AuthoringCatalog,type AuthoringKind,type AuthoringRecord,type AuthoringStaff,type AuthoringTemplate,type AuthoringDocument} from '@/lib/authoring';

export function AuthoringMetadataForm({kind,programs,record}:{kind:AuthoringKind;programs:AuthoringCatalog['programs'];record?:AuthoringRecord}){
 const router=useRouter(),identity=useRef<string|null>(null),inFlight=useRef(false),structure=useRef<AuthoringDocument|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[conflict,setConflict]=useState(false),[existing,setExisting]=useState<string|null>(null);
 const doc=record?.document;
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(inFlight.current)return;
  const form=new FormData(event.currentTarget),template=String(form.get('template')||doc?.template||'svo') as AuthoringTemplate;
  const metadata={title:String(form.get('title')||'').trim(),description:String(form.get('description')||''),
   level:String(form.get('level')||'A1') as typeof AUTHORING_LEVELS[number],template,
   objectives:String(form.get('objectives')||'').split('\n').map(s=>s.trim()).filter(Boolean),minutes:Number(form.get('minutes'))};
  if(!record&&(!structure.current||structure.current.template!==template))structure.current=newAuthoringDocument(kind,metadata,()=>crypto.randomUUID());
  const document:AuthoringDocument={...(record?.document||structure.current!),...metadata};
  const errors=validateAuthoringDocument(kind,document);setError('');setConflict(false);setExisting(null);
  if(errors.length){setError(errors.join(' '));return;}
  const programId=record?.programId||String(form.get('programId')||'');
  if(!isUuid(programId)){setError('Selecione o programa do conteúdo.');return;}
  const id=record?.id||(identity.current??=crypto.randomUUID());
  inFlight.current=true;setBusy(true);
  try{
   const payload=record?{id,expectedRevision:record.currentRevision,document}:{id,kind,programId,document};
   const {data,error:failure}=await browserClient().rpc('authoring_command',{p_action:record?'save':'create',p_payload:payload});
   if(failure){setError(authoringError(failure));setConflict(failure.code==='40001');if(failure.code==='23505')setExisting(id);return;}
   if(!data||!isUuid(data.id))throw new Error('Invalid response');
   if(record)router.refresh();else router.push('/teacher/authoring/'+data.id);
  }catch{setError(authoringError(null));}finally{inFlight.current=false;setBusy(false);}
 }
 return <form className="au-form" onSubmit={event=>void submit(event)}>
  <label className="au-wide">Título<input required name="title" minLength={2} maxLength={150} defaultValue={doc?.title} placeholder={kind==='course'?'Ex.: English for Coffee':'Ex.: Apresente seu trabalho com café'}/></label>
  {!record&&<label>Programa<select name="programId" required defaultValue={programs[0]?.id}>{programs.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
  <label>Nível CEFR<select name="level" defaultValue={doc?.level||'A1'}>{AUTHORING_LEVELS.map(l=><option key={l}>{l}</option>)}</select></label>
  {!record&&<label>Modelo pedagógico<select name="template" defaultValue="svo">{Object.entries(AUTHORING_TEMPLATES).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>}
  <label>Duração estimada, em minutos<input required name="minutes" type="number" min={kind==='course'?0:1} max={kind==='course'?60000:600} step="1" defaultValue={doc?.minutes??(kind==='course'?0:60)}/></label>
  <label className="au-wide">Descrição<textarea name="description" maxLength={10000} rows={3} defaultValue={doc?.description}/></label>
  <label className="au-wide">Objetivos, um por linha<textarea name="objectives" maxLength={12000} rows={3} defaultValue={doc?.objectives.join('\n')} placeholder="O que o aluno conseguirá fazer?"/></label>
  {error&&<p role="alert" className="au-error au-wide">{error}</p>}
  {conflict&&<p className="au-wide">Copie suas alterações antes de <button type="button" className="au-link-button" onClick={()=>router.refresh()}>recarregar o documento</button>.</p>}
  {existing&&<Link className="au-wide" href={'/teacher/authoring/'+existing}>Abrir o registro existente →</Link>}
  <div className="au-wide au-actions"><button type="submit" disabled={busy}>{busy?'Salvando…':record?'Salvar nova versão':kind==='course'?'Criar rascunho do curso':'Criar rascunho da aula'}</button>
   <span>Salvo no acervo. A publicação será habilitada na etapa 4.</span></div>
 </form>;
}

export function AuthoringAccessForm({staff}:{staff:AuthoringStaff[]}){
 const candidates=staff.filter(s=>s.hierarchy!=='Principal');
 const router=useRouter(),pending=useRef(false);
 const [selected,setSelected]=useState(candidates[0]?.id||''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const member=candidates.find(s=>s.id===selected);
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();if(pending.current||!member)return;
  const form=new FormData(event.currentTarget);pending.current=true;setBusy(true);setError('');setNotice('');
  try{
   const {error:failure}=await browserClient().rpc('authoring_command',{p_action:'access',p_payload:{staffId:member.id,canAuthor:form.has('canAuthor'),canReview:form.has('canReview'),canPublish:form.has('canPublish')}});
   if(failure){setError(authoringError(failure));return;}setNotice('Permissões salvas. A próxima consulta já usará as novas capacidades.');router.refresh();
  }catch{setError(authoringError(null));}finally{pending.current=false;setBusy(false);}
 }
 if(!candidates.length)return <p>Nenhum outro membro ativo da equipe foi encontrado.</p>;
 return <form className="au-form" onSubmit={event=>void submit(event)}>
  <label className="au-wide">Membro da equipe<select value={selected} onChange={e=>{setSelected(e.target.value);setError('');setNotice('');}}>{candidates.map(s=><option key={s.id} value={s.id}>{s.label} · {s.hierarchy}</option>)}</select></label>
  <fieldset key={selected+JSON.stringify(member)} className="au-wide au-checkboxes"><legend>Capacidades do criador</legend>
   <label><input type="checkbox" name="canAuthor" defaultChecked={member?.canAuthor}/> Criar e editar os próprios rascunhos</label>
   <label><input type="checkbox" name="canReview" defaultChecked={member?.canReview}/> Revisar · disponível na etapa 4</label>
   <label><input type="checkbox" name="canPublish" defaultChecked={member?.canPublish}/> Publicar · disponível na etapa 4</label>
  </fieldset>
  {error&&<p role="alert" className="au-wide au-error">{error}</p>}{notice&&<p role="status" className="au-wide au-success">{notice}</p>}
  <div className="au-actions au-wide"><button type="submit" disabled={busy}>{busy?'Salvando…':'Salvar permissões'}</button><span>O Principal administra o criador. A consulta do acervo permanece disponível para toda a staff ativa.</span></div>
 </form>;
}
