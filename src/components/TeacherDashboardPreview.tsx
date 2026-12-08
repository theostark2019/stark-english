'use client';
import {useEffect,useRef,useState} from 'react';
import {teacherPreviewRecords} from '@/lib/teacher-dashboard-preview';
import {buildTeacherDashboard,type TeacherDashboardRecords} from '@/lib/teacher-dashboard';
import {applyTeacherPreviewAction} from '@/lib/teacher-dashboard-actions';
import {TeacherDashboard,type TeacherAction} from './TeacherDashboard';
const STORAGE='stark-teacher-demo-v2';
const arrays=['students','meetings','reviews','reviewSessions','reviewQueue','assignments','messages','trials','authorship','settlements','credits','outcomes','unavailable'] as const;
function restore(raw:string):TeacherDashboardRecords{
 const parsed=JSON.parse(raw);
 if(parsed?.version!==2||parsed.records?.teacher?.id!=='demo-teacher'||!arrays.every(k=>Array.isArray(parsed.records[k]))||!Array.isArray(parsed.records.business?.entries))throw new Error('Outdated preview');
 return parsed.records;
}
export function TeacherDashboardPreview({entrepreneur,period,asOf}:{entrepreneur:boolean;period?:string;asOf:string}){
 const [records,setRecords]=useState(()=>teacherPreviewRecords(true,new Date(asOf))),[clock,setClock]=useState(asOf),[warning,setWarning]=useState('');
 const current=useRef(records);
 useEffect(()=>{try{const saved=sessionStorage.getItem(STORAGE);if(saved){const next=restore(saved);current.current=next;setRecords(next);}}catch{setWarning('Os exemplos foram restaurados porque os dados desta sessão estavam incompletos.');}},[]);
 const action:TeacherAction=async(name,payload)=>{
  const now=new Date(),next=applyTeacherPreviewAction(current.current,name,payload,now,crypto.randomUUID());current.current=next;setRecords(next);setClock(now.toISOString());
  try{sessionStorage.setItem(STORAGE,JSON.stringify({version:2,records:next}));setWarning('');}catch{setWarning('O navegador não permitiu salvar os exemplos. As alterações continuam disponíveis enquanto esta página estiver aberta.');}
 };
 function reset(){const now=new Date(),next=teacherPreviewRecords(true,now);current.current=next;setRecords(next);setClock(now.toISOString());try{sessionStorage.removeItem(STORAGE);setWarning('');}catch{setWarning('Não foi possível limpar o armazenamento desta sessão.');}}
 return <>{warning&&<p className="sd-notice" role="status">{warning}</p>}<TeacherDashboard data={buildTeacherDashboard({...records,teacher:{...records.teacher,entrepreneur}},new Date(clock),{period,preview:true})} onAction={action} onReset={reset}/></>;
}
