import {BETA_CATEGORIES,BETA_STAGES,type BetaData,type BetaPerson} from './beta';
export const BETA_DEMO_KEY='stark-beta-demo-v1';
type Pair=BetaData['duplicates'][number];
export type BetaDemoStore={version:1;createdAt:string;people:BetaPerson[];events:BetaData['recent'];dismissed:string[]};
export type BetaDemoQuery={section?:string;search?:string;category?:string;stage?:string;due?:boolean;waiting?:boolean;offset?:number;personId?:string};
const id=(n:number)=>'de000000-0000-4000-8000-'+String(n).padStart(12,'0');
const programs=[{id:id(1001),title:'Stark English',slug:'stark-english'},{id:id(1002),title:'AgroEnglish',slug:'agroenglish'},{id:id(1003),title:'Med-English',slug:'med-english'},{id:id(1004),title:'Business English',slug:'business-english'}];
const offers=[{id:id(1101),title:'Oferta de demonstração · comunicação prática'},{id:id(1102),title:'Oferta de demonstração · inglês profissional'}];
const teachers=[{id:id(1201),title:'Professor de demonstração'}];
const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;
const fail=(code='22023',message='Dados de demonstração inválidos.'):never=>{throw {code,message};};
export function newBetaDemoStore(now:string):BetaDemoStore{
 const people:BetaPerson[]=[];let sequence=1;
 function add(category:BetaPerson['category'],source_status:string,amount:number,stage:BetaPerson['stage']=null,waiting=false){
  for(let n=0;n<amount;n++){
   const index=sequence++,key=id(index),program=programs[(index-1)%programs.length];
   const lead=stage!==null;
   people.push({id:key,full_name:(category==='student'?'Aluno':category==='lead'?'Lead':category==='guardian'?'Responsável':category==='review'?'Cadastro para revisão':'Contato')+' exemplo '+String(index).padStart(3,'0'),email:'exemplo-'+index+'@example.invalid',phone:'',source_url:null,source_status,category,
    registry_id:category==='student'?id(2000+index):null,linked_student_id:null,course_title:category==='student'?program.title:null,fields:{'Origem':'Exemplo fictício para testar a gestão','CEFR':[index%2?'A1':'A2'],'Objetivos':['Comunicar-se em situações reais'],'Interesses':[program.title]},revision:1,
    opportunity_id:lead?id(3000+index):null,stage,waiting_for_group:lead?waiting:null,next_action:lead?(waiting?'Confirmar disponibilidade de horário':'Conversar sobre objetivos e próximos passos'):null,
    next_action_at:lead&&index%4===0?new Date(Date.parse(now)+(index%3-1)*86400000).toISOString():null,lead_revision:lead?1:null,program_id:lead?program.id:null,offer_id:null,enrollment_id:null,lost_reason:null,note:lead?'Observação comercial fictícia.':null});
  }
 }
 add('student','Student',58);add('lead','Lead',1,'new');add('lead','Contact',4,'contacted');add('lead','Interview',5,'diagnosis');add('lead','Onboarding',6,'pending');add('lead','Aguardando Turma',19,'qualified',true);add('lead','Paliativo',39,'nurture');
 add('guardian','Guardian',19);add('partner','Partner',3);add('network','Network',16);add('archived','GRAVEYARD',83);add('review','NEEDS SORTING',33);add('review','Sem status',7);
 const students=people.filter(p=>p.category==='student'),guardians=people.filter(p=>p.category==='guardian');
 for(let n=0;n<16;n++)guardians[n].email=students[n].email;
 return {version:1,createdAt:now,people,events:[{action:'import',created_at:now,person_id:null,full_name:null}],dismissed:[]};
}
function duplicatePairs(store:BetaDemoStore):Pair[]{
 const result:Pair[]=[];
 for(let i=0;i<store.people.length;i++)for(let j=i+1;j<store.people.length;j++){
  const [a,b]=[store.people[i],store.people[j]].sort((a,b)=>a.id.localeCompare(b.id));
  const email=a.email&&a.email.toLowerCase()===b.email.toLowerCase();const phone=a.phone.replace(/\D/g,'');
  const samePhone=phone.length>=10&&phone===b.phone.replace(/\D/g,'');const name=a.full_name.trim().toLowerCase()===b.full_name.trim().toLowerCase();
  if((email||samePhone||name)&&!store.dismissed.includes(a.id+':'+b.id))result.push({a:a.id,b:b.id,name_a:a.full_name,name_b:b.full_name,reason:email?'E-mail fictício em comum':samePhone?'Telefone em comum':'Nome em comum'});
 }
 return result;
}
export function betaDemoData(store:BetaDemoStore,query:BetaDemoQuery,now:string):BetaData{
 const q=(query.search||'').trim().toLocaleLowerCase('pt-BR');const opportunities=store.people.filter(p=>p.opportunity_id),open=opportunities.filter(p=>!['won','lost'].includes(p.stage||''));
 const isDue=(p:BetaPerson)=>Boolean(p.next_action_at&&Date.parse(p.next_action_at)<Date.parse(now)&&!['won','lost'].includes(p.stage||''));
 const pairs=duplicatePairs(store);const category=query.section==='alunos'?'student':query.category;
 const filtered=store.people.filter(p=>(!category||p.category===category)&&(query.section!=='crm'||!!p.opportunity_id)&&(!q||[p.full_name,p.email,p.phone,p.source_status].join(' ').toLocaleLowerCase('pt-BR').includes(q))&&(!query.stage||p.stage===query.stage)&&(!query.due||isDue(p))&&(!query.waiting||p.waiting_for_group)).sort((a,b)=>a.full_name.localeCompare(b.full_name,'pt-BR')||a.id.localeCompare(b.id));
 const offset=Math.max(0,Math.min(100000,Math.trunc(query.offset||0))),person=store.people.find(p=>p.id===query.personId);
 return clone({stats:{people:store.people.length,students:store.people.filter(p=>p.category==='student').length,leads:open.length,linked:store.people.filter(p=>p.linked_student_id).length,overdue:open.filter(isDue).length,duplicates:pairs.length,programs:4,lessons:236,offers:offers.length},people:filtered.slice(offset,offset+30),...(person?{person}:{}),total:filtered.length,offset,limit:30,
  stages:Object.fromEntries(Object.keys(BETA_STAGES).map(stage=>[stage,opportunities.filter(p=>p.stage===stage).length])),programs,offers,teachers,recent:store.events.slice(0,8),due:open.filter(p=>p.next_action_at).sort((a,b)=>a.next_action_at!.localeCompare(b.next_action_at!)).slice(0,8).map(p=>({person_id:p.id,full_name:p.full_name,next_action:p.next_action||'',next_action_at:p.next_action_at!})),duplicates:query.section==='revisao'?pairs.slice(0,100):[],batch:{source:'Cenário fictício de demonstração',source_count:293,inserted_count:293,created_at:store.createdAt}});
}
export function applyBetaDemo(store:BetaDemoStore,action:string,payload:Record<string,unknown>,now:string):BetaDemoStore{
 const next=clone(store),p=next.people.find(p=>p.id===payload.id),text=(key:string)=>typeof payload[key]==='string'?String(payload[key]):'';
 if(action==='save_person'){
  const name=text('name').trim(),email=text('email').trim().toLowerCase(),phone=text('phone').trim(),category=text('category') as BetaPerson['category'];
  if(name.length<2||name.length>300||email.length>254||phone.length>100||!Object.hasOwn(BETA_CATEGORIES,category)||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail();
  if(p){if(p.revision!==payload.expectedRevision)return fail('40001');Object.assign(p,{full_name:name,email,phone,category,revision:p.revision+1});if(category==='lead'&&!p.opportunity_id)Object.assign(p,{opportunity_id:p.id,stage:'new',lead_revision:1});}
  else{
   if(next.people.length>=1000)return fail();
   if(payload.expectedRevision!==0||typeof payload.id!=='string'||!/^[a-f0-9-]{36}$/i.test(payload.id))return fail();
   next.people.push({id:payload.id,full_name:name,email,phone,category,revision:1,fields:{},source_url:null,source_status:'Cadastro fictício',registry_id:null,linked_student_id:null,course_title:null,opportunity_id:category==='lead'?payload.id:null,stage:category==='lead'?'new':null,waiting_for_group:false,next_action:null,next_action_at:null,lead_revision:category==='lead'?1:null,program_id:null,offer_id:null,enrollment_id:null,lost_reason:null,note:null});
  }
 }else{
  if(!p)return fail();
  if(action==='save_lead'){
   const stage=text('stage') as keyof typeof BETA_STAGES,offerId=text('offerId'),programId=text('programId'),at=text('nextActionAt');
   if((p.lead_revision||0)!==payload.expectedRevision)return fail('40001');
   if(!Object.hasOwn(BETA_STAGES,stage)||text('nextAction').length>1000||text('note').length>5000||text('lostReason').length>1200||stage==='lost'&&!text('lostReason').trim()||at&&(!Number.isFinite(Date.parse(at))||!text('nextAction').trim())||offerId&&!offers.some(o=>o.id===offerId)||programId&&!programs.some(c=>c.id===programId))return fail();
   if(stage==='won'&&(!p.linked_student_id||!offerId))return fail('22023','Vincule a conta fictícia e selecione uma oferta antes de marcar Ganho.');
   Object.assign(p,{opportunity_id:p.opportunity_id||p.id,stage,waiting_for_group:payload.waitingForGroup===true,program_id:programId||null,offer_id:offerId||null,next_action:text('nextAction'),next_action_at:at||null,lost_reason:text('lostReason'),note:text('note'),lead_revision:(p.lead_revision||0)+1});
   if(stage==='won'){p.category='student';p.enrollment_id=p.id;p.revision++;}
  }else if(action==='different_people'){
   const pair=duplicatePairs(next).find(d=>d.a===p.id&&d.b===payload.otherId||d.b===p.id&&d.a===payload.otherId);if(!pair||text('note').trim().length<2||text('note').length>1200)return fail();next.dismissed.push(pair.a+':'+pair.b);
  }else if(action==='demo_link_account'){p.registry_id=p.registry_id||p.id;p.linked_student_id=p.id;p.revision++;}
  else return fail();
 }
 const person=next.people.find(p=>p.id===payload.id);next.events.unshift({action:action==='demo_link_account'?'prepare_registration':action,created_at:now,person_id:person?.id||null,full_name:person?.full_name||null});next.events=next.events.slice(0,100);
 return next;
}
export function validBetaDemoStore(value:unknown):value is BetaDemoStore{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;const x=value as BetaDemoStore;
 if(x.version!==1||!Number.isFinite(Date.parse(x.createdAt))||!Array.isArray(x.people)||x.people.length<1||x.people.length>1000||!Array.isArray(x.events)||x.events.length>100||!Array.isArray(x.dismissed)||x.dismissed.length>1000)return false;
 const ids=new Set<string>();
 return x.people.every(p=>p&&typeof p==='object'&&typeof p.id==='string'&&/^[a-f0-9-]{36}$/i.test(p.id)&&!ids.has(p.id)&&Boolean(ids.add(p.id))&&typeof p.full_name==='string'&&p.full_name.length>=2&&p.full_name.length<=300&&typeof p.email==='string'&&p.email.length<=254&&typeof p.phone==='string'&&p.phone.length<=100&&Object.hasOwn(BETA_CATEGORIES,p.category)&&p.source_url===null&&Number.isInteger(p.revision)&&p.revision>0&&p.fields&&typeof p.fields==='object'&&!Array.isArray(p.fields)&&typeof p.source_status==='string'&&(p.stage===null||Object.hasOwn(BETA_STAGES,p.stage))&&(p.next_action===null||typeof p.next_action==='string')&&(p.next_action_at===null||Number.isFinite(Date.parse(p.next_action_at)))&&(p.lead_revision===null||Number.isInteger(p.lead_revision))&&(p.waiting_for_group===null||typeof p.waiting_for_group==='boolean'))
  &&x.events.every(e=>e&&typeof e.action==='string'&&Number.isFinite(Date.parse(e.created_at))&&(e.person_id===null||typeof e.person_id==='string')&&(e.full_name===null||typeof e.full_name==='string'))&&x.dismissed.every(s=>typeof s==='string'&&s.length<=73);
}
