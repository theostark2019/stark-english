import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {buildTeacherDashboard,type TeacherDashboardRecords} from './teacher-dashboard';

/** Session-only RPC: the caller cannot select another teacher through a URL or payload. */
export async function getTeacherDashboard(sb:SupabaseClient,userId:string,period?:string,now=new Date()){
 const {data,error}=await sb.rpc('teacher_dashboard_payload');
 if(error||!data||data.teacher?.id!==userId)throw new Error('Não foi possível carregar seu painel. Tente novamente.');
 const records={...data,unavailable:[...(data.unavailable||[])],business:null} as TeacherDashboardRecords;
 if(records.teacher.entrepreneur){
  try{const finance=await sb.rpc('teacher_business_payload');
   if(finance.error||!finance.data)records.unavailable.push('Financeiro');
   else records.business=finance.data;
  }catch{records.unavailable.push('Financeiro');}
 }
 return buildTeacherDashboard(records,now,{period});
}
