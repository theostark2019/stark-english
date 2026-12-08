import {browserClient} from '@/lib/supabase/browser';
import type {ImportBundle,ImportPlan} from './authoring-import';
export type ImportGateway={preview:(bundle:ImportBundle)=>Promise<ImportPlan>;commit:(bundle:ImportBundle,plan:ImportPlan)=>Promise<ImportPlan>};
export function realImportGateway():ImportGateway{
 async function request(action:'preview'|'commit',bundle:ImportBundle,plan?:ImportPlan){
  const {data,error}=await browserClient().rpc('authoring_import',{p_action:action,p_bundle:bundle,p_plan:plan?.token??null});
  if(error)throw error;
  if(!data||typeof data.valid!=='boolean'||typeof data.token!=='string'||!Array.isArray(data.rows)||!data.counts||action==='commit'&&data.applied!==true)throw Error('Não foi possível confirmar a resposta. Analise novamente o arquivo para conferir o resultado.');
  return data as ImportPlan;
 }
 return {preview:bundle=>request('preview',bundle),commit:(bundle,plan)=>request('commit',bundle,plan)};
}
export function downloadAuthoringText(text:string,filename:string,type='application/json'){
 const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'})),link=document.createElement('a');
 link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
