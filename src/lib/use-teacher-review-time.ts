'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {browserClient} from './supabase/browser';
/** Counts only a claimed review in a visible, focused tab with recent interaction. */
export function useTeacherReviewTime(attemptId:string,active:boolean){
 const session=useRef<{id:string;seconds:number;ready:boolean}|null>(null),lastActivity=useRef(0);
 const [seconds,setSeconds]=useState(0),[warning,setWarning]=useState('');
 const flush=useCallback(async()=>{
  const s=session.current;if(!s?.ready)return;
  const {error}=await browserClient().rpc('teacher_dashboard_action',{p_action:'review_time',p_data:{id:s.id,attemptId,seconds:Math.floor(s.seconds)}});
  if(error)setWarning('Não foi possível registrar o tempo de correção. A avaliação pode ser salva normalmente.');else setWarning('');
 },[attemptId]);
 useEffect(()=>{
  if(!active)return;
  const current={id:crypto.randomUUID(),seconds:0,ready:false};session.current=current;lastActivity.current=Date.now();setSeconds(0);
  let disposed=false;
  void browserClient().rpc('teacher_dashboard_action',{p_action:'review_time',p_data:{id:current.id,attemptId,seconds:0}}).then(({error})=>{if(disposed)return;if(error)setWarning('Tempo não iniciado. Feche outras correções e atualize esta página para tentar novamente.');else{current.ready=true;setWarning('');}});
  const activity=()=>{lastActivity.current=Date.now();};
  const events=['pointerdown','keydown','scroll','pointermove'] as const;
  for(const e of events)window.addEventListener(e,activity,{passive:true});
  let previous=Date.now(),ticks=0;
  const timer=window.setInterval(()=>{const now=Date.now(),elapsed=(now-previous)/1000;previous=now;
   if(current.ready&&document.visibilityState==='visible'&&document.hasFocus()&&now-lastActivity.current<60000){current.seconds=Math.min(14400,current.seconds+Math.min(elapsed,2));setSeconds(Math.floor(current.seconds));}
   if(++ticks%10===0)void flush();
  },1000);
  const hide=()=>{void flush();};document.addEventListener('visibilitychange',hide);
  return()=>{disposed=true;window.clearInterval(timer);for(const e of events)window.removeEventListener(e,activity);document.removeEventListener('visibilitychange',hide);void flush();};
 },[active,attemptId,flush]);
 return {seconds,warning,flush};
}
