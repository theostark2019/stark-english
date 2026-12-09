import {BETA_STAGES,type BetaData,type BetaPerson} from './beta';
import {initialWorkspace,type Person,type Workspace,type SalesStage} from './management-preview';
export const NOTION_STATUSES=['Lead','Contact','Interview','Onboarding','Aguardando Turma','Student','Guardian','Paliativo','NEEDS SORTING','GRAVEYARD','Network','Partner','ON AIR','Sem status'] as const;
export const NOTION_LEVELS=['A1','A2','B1','B2','C1','C2','?'];
export type BoardView='people'|'students'|'sales';
export type BoardField='status'|'cefr'|'group'|'stage';
export type BoardMove={personId:string;view:BoardView;field:BoardField;from:string;to:string;beforeId?:string|null};
export type ManagementPerson=BetaPerson&{board_status?:string|null;teacher_name?:string|null};
export type ManagementSnapshot=Omit<BetaData,'people'>&{people:ManagementPerson[];orders:Record<string,string[]>};
export function stringList(v:unknown):string[]{if(Array.isArray(v))return v.filter((x):x is string=>typeof x==='string'&&!!x.trim());return typeof v==='string'&&v.trim()?[v]:[];}
export function managementWorkspace(snapshot:ManagementSnapshot):Workspace{
 const base=initialWorkspace();const result:Workspace={...base,people:[],leads:[],offers:[],enrollments:[],events:[],waitingGroups:[],boardOrders:snapshot.orders||{}};
 result.people=snapshot.people.map(p=>{const levels=stringList(p.fields.CEFR),status=p.board_status||p.source_status||'Sem status';return {id:p.id,name:p.full_name,email:p.email,phone:p.phone,level:levels.join(', ')||'?',program:p.course_title||snapshot.programs.find(c=>c.id===p.program_id)?.title||String(p.fields['Programa de interesse']||'Stark English'),goal:stringList(p.fields.Objetivos).join(' · '),isStudent:status==='Student',notion:{status,levels,group:typeof p.fields.Group==='string'?p.fields.Group:'',interests:stringList(p.fields.Interesses),education:stringList(p.fields.Education),occupation:stringList(p.fields.Occupation),teacher:p.teacher_name||'Não atribuído',registryId:p.registry_id,linkedId:p.linked_student_id,revision:p.revision}};});
 result.leads=snapshot.people.filter(p=>p.opportunity_id&&p.stage).map(p=>({id:p.opportunity_id!,personId:p.id,stage:BETA_STAGES[p.stage!] as SalesStage,offerId:p.offer_id||'',source:String(p.fields.Campanha||'Notion People'),owner:'Equipe Stark',nextAction:p.next_action||'',nextDate:p.next_action_at||'',lossReason:p.lost_reason||'',enrollmentId:p.enrollment_id||undefined}));
 result.events=snapshot.recent.map((e,i)=>({id:'source-event-'+i,at:e.created_at,actor:'Principal',text:(e.full_name?e.full_name+' · ':'')+e.action}));return result;
}
export function boardPeople(data:Workspace,view:BoardView,search='',program=''):Person[]{
 const q=search.toLocaleLowerCase('pt-BR').trim();return data.people.filter(p=>(view!=='students'||p.isStudent)&&(view!=='sales'||data.leads.some(l=>l.personId===p.id))&&(!program||p.program===program)&&(!q||[p.name,p.email,p.phone,p.goal,p.notion?.group,...(p.notion?.interests||[])].join(' ').toLocaleLowerCase('pt-BR').includes(q)));
}
export function boardMembership(data:Workspace,p:Person,field:BoardField):string[]{
 if(field==='status')return [p.notion?.status||(p.isStudent?'Student':'Lead')];
 if(field==='cefr')return p.notion?(p.notion.levels.length?p.notion.levels:['Sem nível']):[p.level||'Sem nível'];
 if(field==='group')return [p.notion?.group||'Sem turma'];
 return [data.leads.find(l=>l.personId===p.id)?.stage||'Novo lead'];
}
export function boardBuckets(data:Workspace,view:BoardView,field:BoardField,search='',program='',showEmpty=false):{key:string;people:Person[]}[]{
 const people=boardPeople(data,view,search,program);const known=field==='status'?[...NOTION_STATUSES]:field==='cefr'?[...NOTION_LEVELS,'Sem nível']:field==='stage'?Object.values(BETA_STAGES):['Sem turma'];
 const values=[...new Set([...known,...people.flatMap(p=>boardMembership(data,p,field))])];
 return values.map(key=>{const order=data.boardOrders?.[view+':'+field+':'+key]||[];const members=people.filter(p=>boardMembership(data,p,field).includes(key)).sort((a,b)=>{const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai>=0?ai:100000)-(bi>=0?bi:100000)||a.name.localeCompare(b.name,'pt-BR')||a.id.localeCompare(b.id);});return {key,people:members};}).filter(b=>showEmpty||b.people.length>0);
}
export function applyBoardMove(data:Workspace,move:BoardMove):Workspace{
 const next=JSON.parse(JSON.stringify(data)) as Workspace,p=next.people.find(p=>p.id===move.personId);if(!p||!['people','students','sales'].includes(move.view)||!['status','cefr','group','stage'].includes(move.field))throw Error('Cartão ou campo inválido.');
 const meta=p.notion||{status:p.isStudent?'Student':'Lead',levels:[p.level],group:'',interests:[],education:[],occupation:[],teacher:'Professor de exemplo',registryId:null,linkedId:null,revision:1};p.notion=meta;
 if(move.field==='status'){if(!NOTION_STATUSES.includes(move.to as typeof NOTION_STATUSES[number]))throw Error('Status inválido.');meta.status=move.to;p.isStudent=move.to==='Student';}
 if(move.field==='cefr'){if(![...NOTION_LEVELS,'B1+','B2+','Sem nível'].includes(move.to))throw Error('Nível inválido.');meta.levels=meta.levels.filter(l=>l!==move.from);if(move.to!=='Sem nível'&&!meta.levels.includes(move.to))meta.levels.push(move.to);p.level=meta.levels.join(', ')||'?';}
 if(move.field==='group'){if(!move.to.trim()||move.to.length>500)throw Error('Turma inválida.');meta.group=move.to==='Sem turma'?'':move.to;}
 if(move.field==='stage'){const lead=next.leads.find(l=>l.personId===p.id);if(!lead||!(Object.values(BETA_STAGES) as string[]).includes(move.to)||['Ganho','Perdido'].includes(move.to))throw Error('Abra a oportunidade para concluir a venda ou informar o motivo da perda.');lead.stage=move.to as SalesStage;}
 meta.revision++;
 const members=boardBuckets(next,move.view,move.field,'','',true).find(b=>b.key===move.to)?.people.map(p=>p.id).filter(id=>id!==p.id)||[];
 if(move.beforeId&& !members.includes(move.beforeId))throw Error('A posição do cartão mudou. Atualize o quadro.');
 const before=move.beforeId?members.indexOf(move.beforeId):members.length;members.splice(before,0,p.id);next.boardOrders={...next.boardOrders,[move.view+':'+move.field+':'+move.to]:members};return next;
}
