'use client';
import {useState} from 'react';
import {useTeacherReviewTime} from '@/lib/use-teacher-review-time';
import {browserClient} from '@/lib/supabase/browser';
import type {LessonDocument} from '@/lib/authoring';
import {blockArray,blockObject,blockText} from '@/lib/authoring-blocks';
type Attempt={id:string;student_id:string;status:string;claimed_by:string|null;episode_id:string};
type Response={id:string;activity_key:string;field_key:string;response:Record<string,unknown>};
type FileRow={id:string;activity_key:string;storage_path:string;mime_type:string};
type Criterion={key:string;label:string;scale:number[]};
type EvidenceVersion={id:string;payload:Record<string,unknown>;file_ids:string[];submitted_at:string};
const activityOrder=['reading','vocabulary','substitution','word_families','first_production','transfer','feedback'];
function responseLabel(field:string){
 return field==='28'?'Flashcard familiarity (28 words)':field==='first-final'||field==='transfer-final'?'Final written performance':field.replaceAll('-',' ').replaceAll('_',' ');
}
function responseDisplay(row:Response,authored?:LessonDocument){
 const raw=Object.prototype.hasOwnProperty.call(row.response,'value')?row.response.value:row.response.text;
 if(row.activity_key==='authored'&&authored&&raw&&typeof raw==='object'&&!Array.isArray(raw)){
  const answers=raw as Record<string,{text?:string;completed?:boolean;values?:string[];choices?:number[];ratings?:number[]}>;
  return authored.blocks.map(b=>{const a=answers[b.id]||{},items=blockArray(b.data.items).filter(blockObject);return [b.title.toUpperCase(),b.instructions,a.completed?'Atividade marcada como concluída.':'',a.text||'',...(a.values||[]).map((v,i)=>(i+1)+'. '+v),...(a.choices||[]).map((v,i)=>(i+1)+'. '+blockText(blockArray(items[i]?.options)[v])),a.ratings?'Flashcards · familiaridade 0–3: '+a.ratings.join(', '):''].filter(Boolean).join('\n')}).join('\n\n');
 }
 if(row.activity_key==='agro02'&&raw&&typeof raw==='object'&&!Array.isArray(raw)){
  const p=raw as Record<string,unknown>;const rehearsal=p.practice as Record<string,unknown>|undefined;
  return ['AGROENGLISH 0.2 · '+String(p.code||''),'',
   ...['substitute','change','translate','create'].flatMap(k=>[k.toUpperCase(),String(rehearsal?.[k]||''),'']),
   'FINAL WRITTEN EVIDENCE / PLAN',String(p.proof||'(Spoken evidence attached below)'),'',
   'INITIAL ATTEMPT / REFLECTION',String(p.reflection||''),'',
   'VOCABULARY RECALL',JSON.stringify(p.wordRatings||{})].join('\n');
 }
 if((row.activity_key==='svo_course'||row.activity_key==='svo_review')&&
  row.field_key==='portfolio'&&raw&&typeof raw==='object'&&!Array.isArray(raw)){
  const a=raw as Record<string,unknown>;
  const lines=(items:unknown)=>{
   if(!Array.isArray(items))return 'No responses';
   return items.map((v,i)=>(i+1)+'. '+String(v||'')).join('\n');
  };
  if(row.activity_key==='svo_course')return [
   'SVO COURSE LESSON · '+String(a.code||''),
   '',
   'Selected unfamiliar vocabulary: '+lines(a.unknown),
   '',
   'EXPRESS IT · SOURCE TRANSLATIONS',
   lines(a.translations),
   '',
   'TWO ORIGINAL SUBSTITUTION SENTENCES',
   lines(a.substitutions),
   '',
   'IMMEDIATE PRACTICE A · CHOICES',
   JSON.stringify(a.practiceChoice||{}),
   '',
   'IMMEDIATE PRACTICE B · GAP ANSWERS',
   lines(a.practiceGap),
   '',
   'DICTATION · FIVE SENTENCES',
   lines(a.dictation),
   '',
   'Student doubts: '+String(a.doubts||'None recorded')
  ].join('\n');
  return [
   'CUMULATIVE SVO REVIEW · '+String(a.code||''),
   '',
   'CHANGE IT · ADAPTED PARAGRAPH',
   String(a.changed||''),
   '',
   'ANSWER IT · SOURCE QUESTIONS',
   lines(a.answers),
   '',
   'CREATE SENTENCES · SOURCE SENTENCE FRAMES',
   lines(a.fills),
   '',
   'EXPRESS IT+ · INDEPENDENT TRANSLATION',
   String(a.translation||''),
   '',
   'PERSONAL TRANSFER',
   lines(a.originals),
   '',
   'Reflection: '+String(a.reflection||'None recorded')
  ].join('\n');
 }
 if(row.activity_key==='svo_l01'&&row.field_key==='portfolio'&&raw&&typeof raw==='object'&&!Array.isArray(raw)){
  const p=raw as Record<string,unknown>;
  const asText=(v:unknown)=>Array.isArray(v)?v.map((x,i)=>(i+1)+'. '+String(x||'')).join('\n'):'None';
  const checked=p.practiceChoice&&typeof p.practiceChoice==='object'?Object.keys(p.practiceChoice).length:0;
  return [
   'SVO LESSON 1 · TO DRINK / TO STUDY',
   '',
   'Selected unfamiliar words: '+asText(p.unknown),
   '',
   'EXPRESS IT · TRANSLATIONS',
   asText(p.translations),
   '',
   'TWO ORIGINAL SENTENCES',
   asText(p.substitutions),
   '',
   'Student doubts: '+String(p.doubts||'None recorded'),
   '',
   'IMMEDIATE PRACTICE A · '+checked+' choices answered',
   'IMMEDIATE PRACTICE B',
   asText(p.practiceGap),
   '',
   'FINAL DICTATION · FIVE SENTENCES',
   asText(p.dictation)
  ].join('\n');
 }
 if(Array.isArray(raw)&&row.field_key==='28'){
  const classified=raw.filter(x=>x!==null&&x!==undefined).length;
  return classified+'/28 vocabulary cards classified; '+raw.filter(x=>x===0).length+' marked confident';
 }
 if(typeof raw==='boolean')return raw?'Yes':'No';
 if(typeof raw==='string'||typeof raw==='number')return String(raw);
 return JSON.stringify(raw,null,2);
}

export function TeacherReview({attempt,responses,files,history=[],currentTeacher,criteria,studentName,episodeTitle,authored}:{attempt:Attempt;responses:Response[];files:FileRow[];history?:EvidenceVersion[];currentTeacher:string;criteria:Criterion[];studentName:string;episodeTitle:string;authored?:{document:LessonDocument;revision:number}}){
 const [status,setStatus]=useState(attempt.status),[claimedBy,setClaimedBy]=useState(attempt.claimed_by);
 const [feedback,setFeedback]=useState(''),[scores,setScores]=useState<Record<string,number>>({}),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const timer=useTeacherReviewTime(attempt.id,status==='claimed'&&claimedBy===currentTeacher);
 async function claim(){
  setBusy(true);setMessage('');
  const {error}=await browserClient().rpc('claim_lesson_attempt',{p_attempt:attempt.id});
  if(error)setMessage(error.message);else{setStatus('claimed');setClaimedBy(currentTeacher);setMessage('Claimed. You can now review this submission.')}
  setBusy(false);
 }
 async function review(outcome:'finalized'|'revision_requested'){
  setBusy(true);setMessage('');
  await timer.flush();
  const {error}=await browserClient().rpc('review_lesson_attempt',{p_attempt:attempt.id,p_outcome:outcome,p_feedback:feedback,p_scores:scores});
  if(error)setMessage(error.message);else{setStatus(outcome);setMessage('Teacher review saved: '+outcome.replaceAll('_',' '))}
  setBusy(false);
 }
 async function open(path:string){
  const {data,error}=await browserClient().storage.from('lesson-submissions').createSignedUrl(path,90);
  if(error)setMessage(error.message);else window.open(data.signedUrl,'_blank','noopener,noreferrer');
 }
 return <section className="panel"><a href="/teacher/reviews">← Review queue</a><h1>{episodeTitle} · Review</h1><p><strong>Student:</strong> {studentName}</p><p><span className="tag">{status.replaceAll('_',' ')}</span></p>
  {status==='claimed'&&claimedBy===currentTeacher&&<p role="status">Tempo de correção registrado: {Math.floor(timer.seconds/60)} min {timer.seconds%60} s · pausa ao sair da página ou após 1 min sem interação.</p>}{timer.warning&&<p role="status" className="notice">{timer.warning}</p>}
  {authored&&<p className="notice">Aula e rubrica fixadas na versão {authored.revision}. A finalização concede {authored.document.minutes} minutos, contados uma vez por aula.</p>}
  <h2>Evidence and submissions</h2>{responses.length===0&&<p>No written evidence saved.</p>}
  <div className="responses">{responses.slice().sort((a,b)=>activityOrder.indexOf(a.activity_key)-activityOrder.indexOf(b.activity_key)||a.field_key.localeCompare(b.field_key)).map(r=><section className="response" key={r.id}><strong>{r.activity_key==='authored'?'Portfólio da aula':r.activity_key.replaceAll('_',' ')+' · '+responseLabel(r.field_key)}</strong><p style={{whiteSpace:'pre-wrap'}}>{responseDisplay(r,authored?.document)}</p></section>)}</div>
  <h2>Audio and attached evidence</h2>{!files.length&&<p>No files submitted.</p>}{files.map(f=><p key={f.id}><button className="secondary" onClick={()=>open(f.storage_path)}>Open {f.activity_key.replaceAll('_',' ')} · {f.mime_type}</button></p>)}
  {history.length>0&&<details className="panel"><summary>Submission history · {history.length} saved performance{history.length===1?'':'s'}</summary>{history.map((v,i)=><article className="response" key={v.id}><strong>Performance {i+1} · {new Date(v.submitted_at).toLocaleString()}</strong><p style={{whiteSpace:'pre-wrap'}}>{String(v.payload.proof||'Spoken performance')}</p>{v.file_ids.map(id=>{const file=files.find(f=>f.id===id);return file?<p key={id}><button className="secondary" onClick={()=>void open(file.storage_path)}>Open this performance's audio</button></p>:null})}</article>)}</details>}
  {status==='submitted'&&<button className="gold" disabled={busy} onClick={claim}>Claim submission</button>}
  {status==='claimed'&&claimedBy===currentTeacher&&<div className="panel"><h2>Assess the performance</h2><p>Evaluate the observable language performance. Give specific, actionable feedback.</p>
  {criteria.map(c=><label key={c.key} className="field">{c.label}<select value={scores[c.key]??''} onChange={e=>{const value=e.target.value;setScores(v=>{const next={...v};if(value==='')delete next[c.key];else next[c.key]=Number(value);return next;})}}><option value="">Not assessed</option>{(c.scale||[1,2,3,4]).map(n=><option value={n} key={n}>{n}</option>)}</select></label>)}
  <label>Teacher feedback<textarea rows={6} value={feedback} onChange={e=>setFeedback(e.target.value)} placeholder="What worked well? What should the student improve? What is the next communicative challenge?"/></label>
  <p className="row"><button className="secondary" disabled={busy||!feedback.trim()} onClick={()=>review('revision_requested')}>Request revision</button><button className="gold" disabled={busy||!feedback.trim()||criteria.some(c=>scores[c.key]===undefined)} onClick={()=>review('finalized')}>Finalize lesson</button></p></div>}
  {message&&<p role="status" className="notice">{message}</p>}
 </section>;
}
