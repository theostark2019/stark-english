import {localDay, offsetDay, gapDays} from './supervision';

export type TeacherStudent = {id:string;name:string;linkedId:string|null;since:string|null;imported:boolean;courses?:{id:string;title:string}[]};
export type TeacherMeeting = {id:string;studentId:string;studentName:string;startsAt:string;minutes:number;status:string};
export type TeacherReviewRecord = {id:string;attemptId:string;studentId:string;episodeId:string;title:string;minutes:number;outcome:string;at:string};
export type TeacherTrial = {id:string;leadKey:string;label:string;studentId:string|null;courseId:string|null;status:string;heldAt:string|null;convertedAt:string|null;scheduledAt:string};
export type TeacherLedgerEntry = {id:string;kind:'income'|'expense';label:string;clientKey:string|null;amountCents:number;competence:string;dueOn:string;paidOn:string|null;status:'open'|'paid'|'forecast'|'cancelled'};
export type TeacherBusiness = {settings:{openingCashCents:number|null;openingOn:string|null;assetsCents:number|null;liabilitiesCents:number|null;reservePct:number|null;weeklyCapacity:number|null};entries:TeacherLedgerEntry[]};
export type TeacherDashboardRecords = {
 teacher:{id:string;name:string;hierarchy:string;entrepreneur:boolean;settlementsFrom:string|null};
 students:TeacherStudent[];meetings:TeacherMeeting[];reviews:TeacherReviewRecord[];
 reviewSessions:{id:string;attemptId:string;seconds:number;at:string}[];
 reviewQueue:{id:string;studentId:string;studentName:string;title:string;submittedAt:string;status:string}[];
 assignments:{id:string;studentId:string;studentName:string;title:string;dueAt:string|null;status:string}[];
 messages:{id:string;subject:string;body:string;at:string;readAt:string|null}[];
 trials:TeacherTrial[];authorship:{episodeId:string;title:string;at:string}[];
 settlements:{meetingId:string;at:string}[];
 credits:{id:string;studentId:string;lessons:number;minutesPerLesson:number;startsOn:string;endsOn:string|null}[];
 outcomes:{id:string;meetingId:string;initiator:string;status:string;at:string}[];
 unavailable:string[];business:TeacherBusiness|null;
};
export const emptyTeacherRecords = ():TeacherDashboardRecords => ({teacher:{id:'',name:'Professor',hierarchy:'Teacher',entrepreneur:false,settlementsFrom:null},students:[],meetings:[],reviews:[],reviewSessions:[],reviewQueue:[],assignments:[],messages:[],trials:[],authorship:[],settlements:[],credits:[],outcomes:[],unavailable:[],business:null});
export type TeacherKpi = {key:string;label:string;value:number|null;unit:'count'|'hours'|'months'|'percent';detail:string};
export type FinanceMonth = {month:string;grossCents:number|null;receivedCents:number|null;expensesCents:number|null;netCents:number|null;estimated:boolean;reserveCents?:number|null};
export type TeacherBusinessMetrics = {billedCents:number;accumulatedBilledCents:number;receivedCents:number;expensesCents:number;netCents:number;ticketCents:number|null;hourValueCents:number|null;activityValueCents:number|null;liquidity:number|null;cashCents:number|null;cashCoverage:number|null;overdueCents:number;delinquency:number|null;cashMargin:number|null;occupancy:number|null;history:FinanceMonth[];forecast:FinanceMonth[];entries:TeacherLedgerEntry[];settings:TeacherBusiness['settings']};
export type TeacherDashboardData = {teacher:TeacherDashboardRecords['teacher'];period:string;asOf:string;preview:boolean;kpis:TeacherKpi[];students:TeacherStudent[];meetings:TeacherMeeting[];reviewQueue:TeacherDashboardRecords['reviewQueue'];overdue:TeacherDashboardRecords['assignments'];messages:TeacherDashboardRecords['messages'];unsettledMeetings:TeacherMeeting[];creditsByStudent:{studentId:string;lessons:number|null;hours:number|null}[];trials:TeacherTrial[];authorship:TeacherDashboardRecords['authorship'];business:TeacherBusinessMetrics|null;unavailable:string[]};
export const teacherMonth = (value:unknown, now=new Date()) => typeof value==='string' && /^(20\d{2})-(0[1-9]|1[0-2])$/.test(value) && value<=localDay(now).slice(0,7) ? value : localDay(now).slice(0,7);
export function shiftMonth(month:string, offset:number){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+offset,1)).toISOString().slice(0,7);}
const nonnegative=(v:number)=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
const unique=<T extends {id:string}>(rows:T[])=>[...new Map(rows.map(r=>[r.id,r])).values()];
const ratio=(a:number,b:number)=>b>0?Math.round(a/b*100):null;
const amount=(entries:TeacherLedgerEntry[])=>entries.reduce((n,e)=>n+nonnegative(e.amountCents),0);

export function buildTeacherDashboard(records:TeacherDashboardRecords, now=new Date(), options:{period?:string;preview?:boolean}={}):TeacherDashboardData{
 const today=localDay(now), currentMonth=today.slice(0,7), period=teacherMonth(options.period,now), asOf=now.toISOString();
 const before=(at:string|null)=>Boolean(at&&Number.isFinite(Date.parse(at))&&Date.parse(at)<=now.getTime());
 const inPeriod=(at:string)=>localDay(new Date(at)).startsWith(period)&&before(at);
 const students=unique(records.students).map(s=>({...s,name:s.name||'Aluno'}));
 const meetings=unique(records.meetings), held=meetings.filter(m=>m.status==='held'&&before(m.startsAt));
 const periodHeld=held.filter(m=>inPeriod(m.startsAt));
 const reviews=unique(records.reviews).filter(r=>before(r.at));
 const periodReviews=reviews.filter(r=>inPeriod(r.at));
 const supervised=new Map<string,number>();
 for(const r of periodReviews.filter(r=>r.outcome==='finalized'))supervised.set(`${r.studentId}:${r.episodeId}`,nonnegative(r.minutes));
 const helped=new Set([...periodHeld.map(m=>m.studentId),...periodReviews.map(r=>r.studentId)]);
 const since=students.filter(s=>s.since&&before(s.since)).map(s=>gapDays(s.since!.slice(0,10),today)/30.4375);
 const trials=unique(records.trials).filter(t=>t.heldAt&&inPeriod(t.heldAt));
 const leads=new Map<string,TeacherTrial>();
 for(const t of trials){const previous=leads.get(t.leadKey);if(!previous||t.status==='converted')leads.set(t.leadKey,t);}
 const converted=[...leads.values()].filter(t=>t.status==='converted'&&t.convertedAt&&before(t.convertedAt)).length;
 const dow=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7, monday=offsetDay(today,-dow);
 const isWeek=(at:string)=>before(at)&&localDay(new Date(at))>=monday;
 const sessions=unique(records.reviewSessions).filter(s=>before(s.at));
 const weekHours=(held.filter(m=>isWeek(m.startsAt)).reduce((n,m)=>n+nonnegative(m.minutes),0)*60+sessions.filter(s=>isWeek(s.at)).reduce((n,s)=>n+nonnegative(s.seconds),0))/3600;
 const periodHours=(periodHeld.reduce((n,m)=>n+nonnegative(m.minutes),0)*60+sessions.filter(s=>inPeriod(s.at)).reduce((n,s)=>n+nonnegative(s.seconds),0))/3600;
 const settled=new Set(records.settlements.filter(s=>before(s.at)).map(s=>s.meetingId));
 const tracking=records.teacher.settlementsFrom;
 const unsettled=tracking?held.filter(m=>localDay(new Date(m.startsAt))>=tracking&&!settled.has(m.id)).length:null;
 const outcomes=unique(records.outcomes).filter(o=>before(o.at));
 const attributable=new Map([...outcomes].sort((a,b)=>a.at.localeCompare(b.at)).map(o=>[o.meetingId,o]));
 const teacherCancelled=new Set(meetings.filter(m=>m.status==='cancelled'&&attributable.get(m.id)?.status==='cancelled'&&attributable.get(m.id)?.initiator==='teacher').map(m=>m.id));
 const periodMeetings=meetings.filter(m=>inPeriod(m.startsAt));
 const unknownCancels=periodMeetings.filter(m=>m.status==='cancelled'&&attributable.get(m.id)?.status!=='cancelled').length;
 const eligible=periodMeetings.filter(m=>m.status==='held'||teacherCancelled.has(m.id));
 const cancellations=eligible.filter(m=>teacherCancelled.has(m.id)).length;
 const authors=[...new Map(records.authorship.filter(a=>before(a.at)).map(a=>[a.episodeId,a])).values()];
 // Allocate held teaching time to registered packs in start/expiry order, once per meeting.
 const packs=unique(records.credits).filter(c=>c.startsOn<=today).map(c=>({...c,left:nonnegative(c.lessons)})).sort((a,b)=>(a.endsOn||'9999').localeCompare(b.endsOn||'9999')||a.startsOn.localeCompare(b.startsOn));
 for(const meeting of [...held].sort((a,b)=>a.startsAt.localeCompare(b.startsAt))){let minutes=nonnegative(meeting.minutes);const day=localDay(new Date(meeting.startsAt));
  for(const p of packs.filter(p=>p.studentId===meeting.studentId&&p.startsOn<=day&&(!p.endsOn||p.endsOn>=day))){const use=Math.min(minutes,p.left*p.minutesPerLesson);p.left-=use/p.minutesPerLesson;minutes-=use;if(minutes<=0)break;}
 }
 const available=packs.filter(p=>!p.endsOn||p.endsOn>=today), creditStudents=new Set(packs.map(p=>p.studentId));
 const missingCredits=students.filter(s=>!creditStudents.has(s.linkedId||s.id)).length;
 const creditBalance=packs.length?available.reduce((n,p)=>n+p.left,0):students.length?null:0;
 const creditHours=available.reduce((n,p)=>n+p.left*p.minutesPerLesson/60,0);
 const missing=new Set(records.unavailable);
 const kpis:TeacherKpi[]=[
  {key:'students',label:'Alunos relacionados',value:students.length,unit:'count',detail:`${students.filter(s=>s.imported&&!s.linkedId).length} cadastros aguardando vínculo ao login`},
  {key:'supervised',label:'Horas de atividades supervisionadas',value:[...supervised.values()].reduce((a,b)=>a+b,0)/60,unit:'hours',detail:'Carga das atividades finalizadas por você no período; uma vez por aluno e aula'},
  {key:'helped',label:'Alunos ajudados',value:helped.size,unit:'count',detail:'Pessoas distintas atendidas em aula ou com correção no período'},
  {key:'taught',label:'Aulas lecionadas no período',value:periodHeld.length,unit:'count',detail:'Encontros registrados como realizados'},
  {key:'relationship',label:'Vínculo médio do aluno',value:since.length?since.reduce((a,b)=>a+b,0)/since.length:null,unit:'months',detail:`Desde a vinculação registrada; ${students.length-since.length} sem data de início`},
  {key:'conversion',label:'Conversão da aula experimental',value:ratio(converted,leads.size),unit:'percent',detail:`${converted} matrículas / ${leads.size} pessoas com experimental realizada no período`},
  {key:'activeWeek',label:'Horas ativas na semana',value:weekHours,unit:'hours',detail:`Atendimentos + correção registrada desde segunda; ${reviews.filter(r=>isWeek(r.at)&&!sessions.some(s=>s.attemptId===r.attemptId&&s.seconds>0)).length} correções da semana sem tempo informado`},
  {key:'lifetimeTaught',label:'Total histórico de aulas dadas',value:held.length,unit:'count',detail:'Aulas realizadas registradas até hoje'},
  {key:'unsettled',label:'Aulas dadas ainda a acertar',value:unsettled,unit:'count',detail:tracking?`Sem acerto registrado desde ${tracking}`:'Início do controle de acertos ainda não informado'},
  {key:'credits',label:'Saldo de aulas dos alunos',value:creditBalance,unit:'count',detail:`${creditHours.toFixed(1)} h nos pacotes registrados · ${missingCredits} alunos sem saldo informado`},
  {key:'attendance',label:'Assiduidade do professor',value:unknownCancels?null:ratio(eligible.length-cancellations,eligible.length),unit:'percent',detail:`${cancellations} aulas desmarcadas por você · ${unknownCancels} cancelamentos sem responsável registrado`},
  {key:'created',label:'Aulas criadas',value:authors.filter(a=>inPeriod(a.at)).length,unit:'count',detail:'Autoria registrada no período; conteúdos antigos sem autoria não são presumidos como seus'},
 ];
 const mapMissing:Record<string,string[]>={students:['Vínculos'],supervised:['Correções'],helped:['Correções','Agenda'],taught:['Agenda'],relationship:['Vínculos'],conversion:['Experimentais'],activeWeek:['Tempo de correção','Agenda'],lifetimeTaught:['Agenda'],unsettled:['Acertos','Agenda'],credits:['Créditos','Agenda'],attendance:['Agenda','Cancelamentos'],created:['Autoria']};
 for(const k of kpis)if(mapMissing[k.key].some(s=>missing.has(s)))k.value=null;
 const overdue=records.assignments.filter(a=>a.dueAt&&before(a.dueAt)&&!['submitted','claimed','finalized'].includes(a.status)).sort((a,b)=>a.dueAt!.localeCompare(b.dueAt!));
 const queue=unique(records.reviewQueue).sort((a,b)=>a.submittedAt.localeCompare(b.submittedAt));
 const messages=unique(records.messages).sort((a,b)=>b.at.localeCompare(a.at));
 let business:TeacherBusinessMetrics|null=null;
 // Defense in depth: a regular teacher never gets a business object serialized into the page.
 if(records.teacher.entrepreneur&&records.business&&!missing.has('Financeiro')){
  const settings=records.business.settings;
  const allEntries=unique(records.business.entries);
  const entries=allEntries.filter(e=>e.status!=='cancelled');
  const billed=(month:string)=>entries.filter(e=>e.kind==='income'&&e.status!=='forecast'&&e.competence.slice(0,7)===month);
  const paid=(month:string,kind:'income'|'expense')=>entries.filter(e=>e.kind===kind&&e.status==='paid'&&e.paidOn&&e.paidOn<=today&&e.paidOn.startsWith(month));
  const billedCents=amount(billed(period)),receivedCents=amount(paid(period,'income')),expensesCents=amount(paid(period,'expense'));
  const clientKeys=new Set(billed(period).map(e=>e.clientKey).filter(Boolean));
  const unknownClients=billed(period).some(e=>!e.clientKey);
  const dueIncome=entries.filter(e=>e.kind==='income'&&e.status!=='forecast'&&e.dueOn<=today);
  const overdueCents=amount(dueIncome.filter(e=>e.status==='open'&&e.dueOn<today));
  const opening=settings.openingCashCents!==null&&settings.openingOn&&settings.openingOn<=today;
  const flows=entries.filter(e=>e.status==='paid'&&e.paidOn&&settings.openingOn&&e.paidOn>=settings.openingOn&&e.paidOn<=today);
  const cashCents=opening?settings.openingCashCents!+amount(flows.filter(e=>e.kind==='income'))-amount(flows.filter(e=>e.kind==='expense')):null;
  const next30=amount(entries.filter(e=>e.kind==='expense'&&['open','forecast'].includes(e.status)&&e.dueOn<=offsetDay(today,30)));
  const history=Array.from({length:6},(_,i)=>{const month=shiftMonth(period,i-5);const receivedCents=amount(paid(month,'income')),expensesCents=amount(paid(month,'expense'));return {month,grossCents:amount(billed(month)),receivedCents,expensesCents,netCents:receivedCents-expensesCents,estimated:false};});
  const forecast=Array.from({length:3},(_,i)=>{const month=shiftMonth(currentMonth,i+1);const plan=entries.filter(e=>['open','forecast'].includes(e.status)&&e.dueOn.startsWith(month));if(!plan.length)return {month,grossCents:null,receivedCents:null,expensesCents:null,netCents:null,reserveCents:null,estimated:true};const grossCents=amount(plan.filter(e=>e.kind==='income')),expensesCents=amount(plan.filter(e=>e.kind==='expense'));const reserveCents=settings.reservePct===null?null:Math.round(grossCents*settings.reservePct/100);return {month,grossCents,receivedCents:null,expensesCents,netCents:reserveCents===null?null:grossCents-expensesCents-reserveCents,reserveCents,estimated:true};});
  const weekPlanned=meetings.filter(m=>m.status!=='cancelled'&&localDay(new Date(m.startsAt))>=monday&&localDay(new Date(m.startsAt))<=offsetDay(monday,6)).reduce((n,m)=>n+m.minutes/60,0);
  business={billedCents,accumulatedBilledCents:amount(entries.filter(e=>e.kind==='income'&&e.status!=='forecast'&&e.competence.slice(0,7)<=currentMonth)),receivedCents,expensesCents,netCents:receivedCents-expensesCents,
   ticketCents:clientKeys.size&&!unknownClients?Math.round(billedCents/clientKeys.size):null,hourValueCents:periodHours>0&&periodReviews.every(r=>sessions.some(s=>s.attemptId===r.attemptId&&s.seconds>0))?Math.round(billedCents/periodHours):null,
   activityValueCents:periodHeld.length+new Set(periodReviews.map(r=>r.attemptId)).size>0?Math.round(billedCents/(periodHeld.length+new Set(periodReviews.map(r=>r.attemptId)).size)):null,
   liquidity:settings.assetsCents!==null&&settings.liabilitiesCents!==null&&settings.liabilitiesCents>0?settings.assetsCents/settings.liabilitiesCents:null,
   cashCents,cashCoverage:cashCents!==null&&next30>0?cashCents/next30:null,overdueCents,delinquency:ratio(overdueCents,amount(dueIncome)),cashMargin:receivedCents>0?Math.round((receivedCents-expensesCents)/receivedCents*100):null,
   occupancy:settings.weeklyCapacity&&settings.weeklyCapacity>0?ratio(weekPlanned,settings.weeklyCapacity):null,history,forecast,entries:allEntries,settings};
 }
 return {teacher:{...records.teacher,name:records.teacher.name||'Professor'},period,asOf,preview:Boolean(options.preview),kpis,students,meetings:meetings.filter(m=>m.status==='scheduled').sort((a,b)=>a.startsAt.localeCompare(b.startsAt)),reviewQueue:queue,overdue,messages,unsettledMeetings:tracking?held.filter(m=>localDay(new Date(m.startsAt))>=tracking&&!settled.has(m.id)):[],creditsByStudent:students.map(s=>{const id=s.linkedId||s.id,p=available.filter(c=>c.studentId===id);return {studentId:id,lessons:creditStudents.has(id)?p.reduce((n,c)=>n+c.left,0):null,hours:creditStudents.has(id)?p.reduce((n,c)=>n+c.left*c.minutesPerLesson/60,0):null};}),trials:records.trials,authorship:authors,business,unavailable:[...missing]};
}
