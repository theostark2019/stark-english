import {browserClient} from '@/lib/supabase/browser';
import type {AuthoringRecord} from './authoring';
import type {PlayerAnswers,PlayerContext,WorkflowInfo} from './authoring-publication';
export type WorkflowGateway={read:(id:string)=>Promise<WorkflowInfo>;act:(record:AuthoringRecord,action:string,note:string,category:string,coverUrl:string)=>Promise<AuthoringRecord>};
export async function publicationRpc<T>(name:string,action:string,data:Record<string,unknown>):Promise<T>{const result=await browserClient().rpc(name,{p_action:action,p_data:data});if(result.error)throw result.error;return result.data as T;}
export const realWorkflowGateway:WorkflowGateway={
 read:id=>publicationRpc('authoring_workflow','read',{id}),
 async act(record,action,note,category,coverUrl){await publicationRpc('authoring_workflow',action,{id:record.id,expectedRevision:record.currentRevision,note,category,coverUrl});const {data,error}=await browserClient().rpc('authoring_document',{p_id:record.id,p_revision:null});if(error||!data)throw error||Error('Atualize a página para conferir o resultado.');return data as AuthoringRecord;}
};
export type PlayerGateway={start:(context:PlayerContext)=>Promise<PlayerContext>;save:(context:PlayerContext,answers:PlayerAnswers,submit:boolean)=>Promise<string>};
export const realPlayerGateway:PlayerGateway={
 start:context=>publicationRpc('authoring_learning','start',{id:context.id,courseId:context.courseId}),
 async save(context,answers,submit){const result=await publicationRpc<{status:string}>('authoring_learning',submit?'submit':'save',{attemptId:context.attempt?.id,answers});return result.status;}
};
export type OfferRow={id:string;revision:number;title:string;description:string;visibility:string[];private_token:string;active:boolean;access_days:number;grace_days:number;courses:{id:string;revision:number}[]};
export type EnrollmentRow={id:string;student_id:string;offer_id:string;state:string;payment_state:string;student_name:string;offer_title:string;live:boolean;granted_at:string|null;expires_at:string|null;regularize_until:string|null;course_refs:{id:string;revision:number}[]};
export type OperationsState={canPublish:boolean;canConfirm:boolean;principal:boolean;offers:OfferRow[];enrollments:EnrollmentRow[];students:{id:string;name:string}[];paymentStaff:{id:string;name:string;enabled:boolean}[]};
export type OperationsGateway=(action:string,data:Record<string,unknown>)=>Promise<OperationsState|{id:string;saved:boolean}>;
export const realOperationsGateway:OperationsGateway=(action,data)=>publicationRpc('authoring_operations',action,data);
export const enrollmentLabel=(e:EnrollmentRow)=>e.state==='cancelled'?'Cancelada':e.state==='suspended'||e.granted_at&&!e.live?'Suspensa / vencida':e.state==='regularizing'?'Em regularização':e.state==='active'?'Ativa':e.payment_state==='rejected'?'Pendente · pagamento rejeitado':'Pendente · aguarda conferência';
