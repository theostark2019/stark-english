import {emptyTeacherRecords,buildTeacherDashboard,shiftMonth,type TeacherDashboardRecords} from './teacher-dashboard';
import {localDay,offsetDay} from './supervision';

/** Fictional, self-contained fixtures. Never copied into the live database. */
export function teacherPreviewRecords(entrepreneur=false,now=new Date()):TeacherDashboardRecords{
 const r=emptyTeacherRecords(),day=localDay(now),month=day.slice(0,7);
 const ago=(days:number,hour='12:00:00')=>offsetDay(day,-days)+'T'+hour+'-03:00';
 r.teacher={id:'demo-teacher',name:'Theo · exemplo',hierarchy:'Teacher',entrepreneur,settlementsFrom:month+'-01'};
 r.students=['Marina Costa','Ana Ribeiro','Pedro Lima','Júlia Martins','Bruno Alves','Paula Souza'].map((name,i)=>({id:'demo-student-'+i,name,linkedId:'demo-student-'+i,since:ago(50+i*24),imported:false,courses:[{id:'demo-course',title:'Stark English'}]}));
 r.meetings=Array.from({length:25},(_,i)=>({id:'demo-meeting-'+i,studentId:r.students[i%6].id,studentName:r.students[i%6].name,startsAt:ago(1+i,'15:00:00'),minutes:i%3===0?30:60,status:'held'}));
 r.meetings[0].startsAt=new Date(now.getTime()-7200000).toISOString();
 r.meetings.push(...r.students.slice(0,4).map((s,i)=>({id:'demo-upcoming-'+i,studentId:s.id,studentName:s.name,startsAt:offsetDay(day,i+1)+'T14:00:00-03:00',minutes:60,status:'scheduled'})));
 r.meetings.push({id:'demo-cancel',studentId:r.students[0].id,studentName:r.students[0].name,startsAt:ago(2),minutes:60,status:'cancelled'});
 r.outcomes=[{id:'demo-outcome',meetingId:'demo-cancel',initiator:'teacher',status:'cancelled',at:ago(3)}];
 r.reviews=Array.from({length:9},(_,i)=>({id:'demo-review-'+i,attemptId:'demo-attempt-'+i,studentId:r.students[i%6].id,episodeId:'demo-episode-'+i,title:i%2?'Agriculture 101':'To Drink / To Study',minutes:60,outcome:'finalized',at:ago(i+1)}));
 r.reviews[0].at=new Date(now.getTime()-1800000).toISOString();
 r.reviewSessions=r.reviews.map((v,i)=>({id:'demo-session-'+i,attemptId:v.attemptId,seconds:600+i*20,at:v.at}));
 r.reviewQueue=r.students.slice(0,3).map((s,i)=>({id:'demo-queue-'+i,studentId:s.id,studentName:s.name,title:['SVO · To Drink / To Study','AgroEnglish · Agriculture 101','Tell Your Story · Minha rotina'][i],submittedAt:ago(i+1),status:'submitted'}));
 r.assignments=r.students.slice(2,5).map((s,i)=>({id:'demo-assignment-'+i,studentId:s.id,studentName:s.name,title:['Revisão SVO 01','Produção escrita · Minha cidade','Vocabulary · Soil'][i],dueAt:ago(i+1),status:i===1?'revision_requested':'assigned'}));
 r.messages=[{id:'demo-message-1',subject:'Dúvida sobre a produção final',body:'Professor, posso gravar o áudio novamente antes da correção?',at:new Date(now.getTime()-3600000).toISOString(),readAt:null},{id:'demo-message-2',subject:'Próximo encontro confirmado',body:'O encontro da próxima semana está confirmado.',at:ago(1),readAt:null}];
 r.trials=Array.from({length:4},(_,i)=>({id:'demo-trial-'+i,leadKey:'demo-lead-'+i,label:['Lara · experimental','Rafael · experimental','Carolina · experimental','João · experimental'][i],studentId:i<3?r.students[i].id:null,courseId:i<3?'demo-course':null,status:i<3?'converted':'held',heldAt:ago(i+2),convertedAt:i<3?ago(i+1):null,scheduledAt:ago(i+2)}));
 r.authorship=[{episodeId:'demo-authored-1',title:'AgroEnglish · Reading a field report',at:ago(2)},{episodeId:'demo-authored-2',title:'Stark English · Talking about routines',at:ago(5)}];
 r.settlements=r.meetings.filter(m=>m.status==='held').slice(4).map(m=>({meetingId:m.id,at:new Date(now.getTime()-3600000).toISOString()}));
 r.credits=r.students.map((s,i)=>({id:'demo-credit-'+i,studentId:s.id,lessons:12,minutesPerLesson:60,startsOn:offsetDay(day,-30),endsOn:offsetDay(day,90)}));
 if(entrepreneur){r.business={settings:{openingCashCents:350000,openingOn:shiftMonth(month,-6)+'-01',assetsCents:985000,liabilitiesCents:210000,reservePct:12,weeklyCapacity:24},entries:[]};
  for(let i=-5;i<=3;i++){const m=shiftMonth(month,i);for(let c=0;c<6;c++)r.business.entries.push({id:`demo-income-${i}-${c}`,kind:'income',label:`Mensalidade · ${r.students[c].name}`,clientKey:r.students[c].id,amountCents:32000+c*4000,competence:m+'-01',dueOn:m+'-05',paidOn:i<0?m+'-05':i===0&&c<5?day:null,status:i<0||i===0&&c<5?'paid':i===0?'open':'forecast'});
   r.business.entries.push({id:'demo-expense-'+i,kind:'expense',label:'Espaço, ferramentas e materiais',clientKey:null,amountCents:80000,competence:m+'-01',dueOn:m+'-03',paidOn:i<=0?(i===0?day:m+'-03'):null,status:i<=0?'paid':'forecast'});
  }
 }
 return r;
}
export function getPreviewTeacherDashboard(entrepreneur=false,now=new Date(),period?:string){return buildTeacherDashboard(teacherPreviewRecords(entrepreneur,now),now,{period,preview:true});}
