import {browserClient} from './supabase/browser';
import {BETA_STAGES} from './beta';
import type {Command} from './management-preview';
import type {BoardMove,ManagementSnapshot} from './management-notion';
export async function managementRequest(action:string,data:Record<string,unknown>={}):Promise<ManagementSnapshot>{const result=await browserClient().rpc('management_workspace',{p_action:action,p_data:data});if(result.error)throw result.error;if(!result.data?.people||!result.data?.stats)throw Error('Base indisponível.');return result.data as ManagementSnapshot;}
export function connectedManagementGateway(snapshot:ManagementSnapshot){
 const stageCode=(stage:string)=>Object.entries(BETA_STAGES).find(([,label])=>label===stage)?.[0];
 return {
  async move(move:BoardMove){const p=snapshot.people.find(p=>p.id===move.personId);if(!p)throw Error('Pessoa não encontrada.');return managementRequest('card_move',{id:p.id,expectedRevision:p.revision,expectedLeadRevision:p.lead_revision||0,view:move.view,field:move.field,from:move.from,to:move.to,beforeId:move.beforeId||null});},
  async command(command:Command){
   if(command.type==='student.create'||command.type==='student.update'||command.type==='lead.create'){
    const id=command.type==='student.update'?command.personId:undefined,p=snapshot.people.find(p=>p.id===id);
    return managementRequest(command.type==='lead.create'?'lead_create':'person_save',{...(id?{id}:{}),expectedRevision:p?.revision||0,name:command.person.name,email:command.person.email,phone:command.person.phone,level:command.person.level,program:command.person.program,goal:command.person.goal,...(command.person.notion?{group:command.person.notion.group}:{}),isStudent:command.type!=='lead.create',...(command.type==='lead.create'?{offerId:command.lead.offerId||null,nextAction:command.lead.nextAction,nextDate:command.lead.nextDate?command.lead.nextDate+'T12:00:00-03:00':'',source:command.lead.source,owner:command.lead.owner}:{})});
   }
   if(command.type==='lead.move'){const p=snapshot.people.find(p=>p.opportunity_id===command.leadId);if(!p)throw Error('Oportunidade não encontrada.');return managementRequest('lead_move',{id:command.leadId,expectedLeadRevision:p.lead_revision||0,stage:stageCode(command.stage),...(command.offerId!==undefined?{offerId:command.offerId}:{}),...(command.reason!==undefined?{reason:command.reason}:{}),...(command.nextAction!==undefined?{nextAction:command.nextAction}:{}),...(command.nextDate!==undefined?{nextDate:command.nextDate?command.nextDate+'T12:00:00-03:00':''}:{})});}
   throw Error('Use o módulo autenticado de cursos, ofertas ou matrículas para esta operação.');
  }
 };
}
