'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {browserClient} from '@/lib/supabase/browser';

export type CourseRequest={
 request_id:string;student_id:string;student_name:string;course_id:string;
 course_slug:string;course_title:string;requested_at:string;
};
export function CourseRequestsReview({requests}:{requests:CourseRequest[]}){
 const [busy,setBusy]=useState<string|null>(null);
 const [message,setMessage]=useState('');
 const [failed,setFailed]=useState(false);
 const [notes,setNotes]=useState<Record<string,string>>({});
 const router=useRouter();
 async function review(request:CourseRequest,approve:boolean){
  if(busy||!notes[request.request_id]?.trim())return;setBusy(request.request_id);setMessage('');
  const {error}=await browserClient().rpc('teacher_review_course_request',{
   p_request:request.request_id,p_approve:approve,p_note:notes[request.request_id].trim()
  });
  setBusy(null);setFailed(Boolean(error));
  setMessage(error?'Unable to process request: '+error.message:
   approve?'Acesso liberado pelo Principal. Autor, data e motivo registrados.':'Solicitação recusada e registrada.');
  if(!error)router.refresh();
 }
 return <div className="supervision-home">
  <div className="supervision-hero"><div><p className="supervision-eyebrow">STARK LEARNING / COURSE REQUESTS</p>
   <Link className="supervision-back" href="/beta">← Gestão beta</Link>
   <h1>Liberação de programas</h1>
   <p>O Principal pode liberar o acesso aos programas existentes. Informe o motivo em cada decisão. As ofertas novas usam o fluxo de conferência manual em Ofertas e matrículas.</p>
   <span className="supervision-role">{requests.length} pending requests</span>
  </div><div className="supervision-hero-actions"><Link href="/courses">Preview all courses →</Link></div></div>
  <section className="supervision-section">
   <div className="supervision-section-heading"><div><p className="supervision-eyebrow">AWAITING APPROVAL</p>
    <h2>Autorizações de acesso</h2><p>Uma liberação concede o programa solicitado e preserva as atividades anteriores do aluno.</p></div>
    <span className="supervision-count">{requests.length} pending</span></div>
   {requests.length?<div className="supervision-table-wrap"><table className="supervision-table">
     <thead><tr><th>Student</th><th>Requested course</th><th>Requested on</th><th>Decision</th></tr></thead>
     <tbody>{requests.map(r=><tr key={r.request_id}>
      <td><strong>{r.student_name||'Student'}</strong></td><td>{r.course_title}</td>
      <td>{new Date(r.requested_at).toLocaleDateString('en-GB')}</td>
      <td><label>Motivo da decisão<textarea maxLength={1200} minLength={2} value={notes[r.request_id]||''} onChange={e=>setNotes(v=>({...v,[r.request_id]:e.target.value}))}/></label><div className="course-approval-actions"><button disabled={!!busy||!(notes[r.request_id]?.trim().length>=2)} onClick={()=>void review(r,true)}>{busy===r.request_id?'Salvando…':'Liberar pelo Principal'}</button>
       <button className="course-approval-decline" disabled={!!busy||!(notes[r.request_id]?.trim().length>=2)} onClick={()=>void review(r,false)}>Recusar</button></div></td>
      </tr>)}</tbody></table></div>:
     <div className="supervision-empty"><strong>No course requests are waiting for review.</strong>
       <p>When a student chooses a course outside their enrollment, the request will appear here.</p></div>}
   {message&&<p role="status" className={'supervision-notice'+(failed?' error':'')}>{message}</p>}
  </section>
 </div>;
}
