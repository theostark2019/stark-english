'use client';
import {useState} from 'react';
import {teacherPreviewRecords} from '@/lib/teacher-dashboard-preview';
import {buildTeacherDashboard,type TeacherTrial,type TeacherLedgerEntry} from '@/lib/teacher-dashboard';
import {TeacherDashboard,type TeacherAction} from './TeacherDashboard';
export function TeacherDashboardPreview({entrepreneur,period,asOf}:{entrepreneur:boolean;period?:string;asOf:string}){
 const [records,setRecords]=useState(()=>teacherPreviewRecords(entrepreneur,new Date(asOf)));
 const action:TeacherAction=async(name,payload)=>{
  const id=String(payload.id||crypto.randomUUID()),at=asOf;
  if(name==='meeting'&&payload.status==='held'&&Date.parse(records.meetings.find(m=>m.id===id)?.startsAt||'')>Date.parse(asOf))throw new Error('A aula só pode ser marcada como realizada após o horário agendado.');
  if(name==='business_entry'&&(!Number(payload.amountCents)||payload.status==='paid'&&!payload.paidOn||payload.kind==='income'&&!payload.clientKey))throw new Error('Informe valor, cliente da receita e data para pagamentos realizados.');
  setRecords(old=>{
   const next={...old};
   if(name==='read_message')next.messages=old.messages.map(m=>m.id===id?{...m,readAt:at}:m);
   if(name==='meeting'){next.meetings=old.meetings.map(m=>m.id===id?{...m,status:String(payload.status)}:m);next.outcomes=[...old.outcomes,{id:crypto.randomUUID(),meetingId:id,status:String(payload.status),initiator:String(payload.initiator),at}];}
   if(name==='trial')next.trials=[...old.trials.filter(t=>t.id!==id),{...payload,id} as TeacherTrial];
   if(name==='settle')next.settlements=[...old.settlements,{meetingId:String(payload.meetingId),at}];
   if(name==='credit')next.credits=[...old.credits,{id,studentId:String(payload.studentId),lessons:Number(payload.lessons),minutesPerLesson:Number(payload.minutes),startsOn:String(payload.startsOn),endsOn:payload.endsOn?String(payload.endsOn):null}];
   if(name==='business_entry'&&old.business)next.business={...old.business,entries:[...old.business.entries.filter(e=>e.id!==id),{...payload,id} as TeacherLedgerEntry]};
   if(name==='business_settings'&&old.business)next.business={...old.business,settings:payload as typeof old.business.settings};
   return next;
  });
 };
 return <TeacherDashboard data={buildTeacherDashboard(records,new Date(asOf),{period,preview:true})} onAction={action}/>;
}
