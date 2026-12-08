import {localDay} from './supervision';
import type {TeacherDashboardRecords,TeacherTrial,TeacherLedgerEntry} from './teacher-dashboard';
export type TeacherActionPayload=Record<string,unknown>;
class TeacherActionValidationError extends Error {constructor(message:string){super(message);this.name='TeacherActionValidationError';}}
function fail(message:string):never{throw new TeacherActionValidationError(message);}
const text=(p:TeacherActionPayload,k:string,min=1,max=500)=>{const v=String(p[k]??'').trim();if(v.length<min||v.length>max)fail(`Revise o campo ${k==='label'?'descrição':k==='reason'?'motivo':k==='leadKey'?'identificador do contato':k}.`);return v;};
const day=(v:unknown)=>typeof v==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const nullableDay=(v:unknown)=>v===null||v===undefined||v===''?null:day(v)?v as string:fail('Informe uma data válida.');
const num=(v:unknown,min:number,max:number,optional=false)=>{if(optional&&(v===null||v===undefined||v===''))return null;const n=Number(v);if(v===null||v===undefined||v===''||!Number.isFinite(n)||n<min||n>max)fail('Confira os valores e limites informados.');return n;};
const timestamp=(v:unknown,required:boolean)=>{if(!v){if(required)fail('Informe as datas necessárias para esta situação.');return null;}if(typeof v!=='string'||!Number.isFinite(Date.parse(v)))fail('Informe uma data e horário válidos.');return String(v);};

/** UI feedback shared by real and fictional flows; the database still enforces every permission. */
export function validateTeacherAction(action:string,payload:TeacherActionPayload,now=new Date()):TeacherActionPayload{
 const p={...payload},today=localDay(now);
 if(action==='business_entry'){
  if(!['income','expense'].includes(String(p.kind)))fail('Selecione receita ou despesa.');
  p.label=text(p,'label',2,200);p.amountCents=num(p.amountCents,1,100000000000);if(!Number.isInteger(p.amountCents))fail('Informe o valor em centavos inteiros.');
  if(!['open','paid','forecast','cancelled'].includes(String(p.status)))fail('Selecione a situação do lançamento.');
  p.clientKey=p.kind==='income'?text(p,'clientKey',1,100):null;
  if(!day(p.competence)||!String(p.competence).endsWith('-01')||!day(p.dueOn))fail('Informe a competência e o vencimento.');
  p.paidOn=p.status==='paid'?nullableDay(p.paidOn):null;
  if(p.status==='paid'&&!p.paidOn)fail('Informe a data do pagamento.');
  if(p.paidOn&&p.paidOn>today)fail('O pagamento não pode ter data futura.');
 }else if(action==='trial'){
  p.label=text(p,'label',2,200);p.leadKey=text(p,'leadKey',1,100).toLocaleLowerCase('pt-BR');
  if(!['scheduled','held','converted','lost','cancelled'].includes(String(p.status)))fail('Selecione a situação da experimental.');
  p.scheduledAt=timestamp(p.scheduledAt,true);p.heldAt=timestamp(p.heldAt,['held','converted','lost'].includes(String(p.status)));p.convertedAt=timestamp(p.convertedAt,p.status==='converted');
  if(p.heldAt&&Date.parse(String(p.heldAt))>now.getTime()||p.convertedAt&&Date.parse(String(p.convertedAt))>now.getTime())fail('Realização e conversão não podem ter data futura.');
  if(p.status==='converted'&&(!p.studentId||!p.courseId))fail('Selecione o aluno matriculado e o curso da conversão.');
  if(p.convertedAt&&p.heldAt&&Date.parse(String(p.convertedAt))<Date.parse(String(p.heldAt)))fail('A conversão deve ocorrer após a experimental.');
 }else if(action==='business_settings'){
  p.openingCashCents=num(p.openingCashCents,-100000000000,100000000000,true);p.openingOn=nullableDay(p.openingOn);
  if((p.openingCashCents===null)!==(p.openingOn===null))fail('Informe o saldo inicial e sua data juntos.');
  if(p.openingOn&&String(p.openingOn)>today)fail('O saldo inicial não pode ter data futura.');
  for(const k of ['assetsCents','liabilitiesCents'])p[k]=num(p[k],0,100000000000,true);
  p.reservePct=num(p.reservePct,0,100,true);p.weeklyCapacity=num(p.weeklyCapacity,0.01,168,true);
 }else if(action==='credit'){
  p.studentId=text(p,'studentId');p.lessons=num(p.lessons,1,1000);if(!Number.isInteger(p.lessons))fail('Informe uma quantidade inteira de aulas.');
  if(![30,60].includes(Number(p.minutes)))fail('Selecione uma aula de 30 ou 60 minutos.');p.minutes=Number(p.minutes);
  p.startsOn=nullableDay(p.startsOn);p.endsOn=nullableDay(p.endsOn);if(!p.startsOn||p.endsOn&&String(p.endsOn)<String(p.startsOn))fail('Confira o início e a validade dos créditos.');
 }else if(action==='meeting'){
  p.id=text(p,'id');p.reason=text(p,'reason',3,500);
  if(!['held','cancelled','scheduled'].includes(String(p.status))||!['teacher','student','school'].includes(String(p.initiator)))fail('Informe a situação e o responsável.');
 }else if(action==='read_message'||action==='settle')text(p,action==='settle'?'meetingId':'id');
 else if(action==='preview_review'){
  p.id=text(p,'id');p.feedback=text(p,'feedback',10,3000);
  if(!['finalized','revision_requested'].includes(String(p.outcome)))fail('Selecione o resultado da correção.');
  p.score=num(p.score,1,4);
 }else fail('Esta ação não está disponível.');
 return p;
}

export function teacherActionError(error:unknown){
 if(error instanceof TeacherActionValidationError)return error.message;
 const e=error as {code?:string;message?:string}|null;
 if(e?.code==='42501')return 'Você não tem permissão para alterar este registro. Atualize o painel para conferir seu acesso.';
 if(e?.code==='23505')return 'Este registro já foi salvo. Atualize o painel antes de tentar novamente.';
 if(e?.code==='23514'||e?.code==='22P02'||e?.code==='22003')return 'Confira os valores, as datas e os campos obrigatórios.';
 const m=e?.message||'';
 if(m.includes('Future')||m.includes('future'))return 'Datas de realização ou pagamento não podem estar no futuro.';
 if(m.includes('immutable')||m.includes('unpaid'))return 'Um lançamento pago não pode ser editado. Registre um ajuste separado.';
 if(m.includes('enrolled'))return 'A conversão exige matrícula existente do aluno selecionado nesse curso.';
 if(m.includes('homework'))return 'Este encontro possui tarefas vinculadas. Confira a ficha do aluno antes de cancelar.';
 return 'Não foi possível salvar. Confira os dados e tente novamente.';
}

/** Fictional-only state transitions. Never used to bypass the authenticated RPCs. */
export function applyTeacherPreviewAction(records:TeacherDashboardRecords,action:string,payload:TeacherActionPayload,now=new Date(),generatedId='preview-id'):TeacherDashboardRecords{
 const p=validateTeacherAction(action,payload,now),id=String(p.id||generatedId),at=now.toISOString();
 const next={...records};
 if(action==='read_message'){
  if(!records.messages.some(m=>m.id===id))fail('Mensagem não encontrada.');next.messages=records.messages.map(m=>m.id===id?{...m,readAt:m.readAt||at}:m);
 }else if(action==='meeting'){
  const meeting=records.meetings.find(m=>m.id===id);if(!meeting)fail('Encontro não encontrado.');
  if(p.status==='held'&&Date.parse(meeting.startsAt)>now.getTime())fail('A aula só pode ser marcada como realizada após o horário agendado.');
  next.meetings=records.meetings.map(m=>m.id===id?{...m,status:String(p.status)}:m);next.outcomes=[...records.outcomes,{id:generatedId,meetingId:id,status:String(p.status),initiator:String(p.initiator),at}];
 }else if(action==='trial'){
  if(p.status==='converted'&&!records.students.some(s=>s.linkedId===p.studentId&&s.courses?.some(c=>c.id===p.courseId)))fail('Selecione um aluno matriculado no curso.');
  next.trials=[...records.trials.filter(t=>t.id!==id),{...p,id} as TeacherTrial];
 }else if(action==='preview_review'){
  const q=records.reviewQueue.find(a=>a.id===id);if(!q)fail('Esta atividade já foi corrigida.');
  next.reviewQueue=records.reviewQueue.filter(a=>a.id!==id);
  next.reviews=[...records.reviews,{id:generatedId,attemptId:id,studentId:q.studentId,episodeId:'preview-'+id,title:q.title,minutes:60,outcome:String(p.outcome),at}];
  if(p.outcome==='revision_requested')next.assignments=[...records.assignments,{id:'revision-'+id,studentId:q.studentId,studentName:q.studentName,title:q.title,dueAt:new Date(now.getTime()+7*86400000).toISOString(),status:'revision_requested'}];
 }else if(action==='settle'){
  if(!records.meetings.some(m=>m.id===p.meetingId&&m.status==='held'))fail('Selecione uma aula realizada.');
  next.settlements=[...records.settlements.filter(s=>s.meetingId!==p.meetingId),{meetingId:String(p.meetingId),at}];
 }else if(action==='credit'){
  if(!records.students.some(s=>s.linkedId===p.studentId))fail('Selecione um aluno relacionado.');
  next.credits=[...records.credits,{id,studentId:String(p.studentId),lessons:Number(p.lessons),minutesPerLesson:Number(p.minutes),startsOn:String(p.startsOn),endsOn:p.endsOn?String(p.endsOn):null}];
 }else if(action==='business_entry'){
  if(!records.business)fail('Negócio indisponível.');
  if(records.business.entries.some(e=>e.id===id&&e.status==='paid'))fail('Um lançamento pago não pode ser editado.');
  next.business={...records.business,entries:[...records.business.entries.filter(e=>e.id!==id),{...p,id} as TeacherLedgerEntry]};
 }else if(action==='business_settings'){
  if(!records.business)fail('Negócio indisponível.');next.business={...records.business,settings:p as NonNullable<TeacherDashboardRecords['business']>['settings']};
 }
 return next;
}
