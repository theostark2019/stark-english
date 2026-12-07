export const dynamic='force-dynamic';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {requireSupervisor} from '@/lib/auth';
import {getTeacherDashboard} from '@/lib/teacher-dashboard-data';
import {TeacherDashboard} from '@/components/TeacherDashboard';
export default async function TeacherHome({searchParams}:{searchParams:Promise<{period?:string}>}){
 const {sb,user}=await requireSupervisor();
 const {data:profile}=await sb.from('teacher_profiles').select('active').eq('user_id',user.id).maybeSingle();
 if(!profile?.active)redirect('/teacher/supervision');
 let data;
 try{data=await getTeacherDashboard(sb,user.id,(await searchParams).period);}catch{return <section className="panel"><h1>Dashboard do professor</h1><p role="alert">Não foi possível carregar seus dados. Atualize a página para tentar novamente.</p><Link href="/teacher/supervision">Abrir supervisão</Link></section>;}
 return <TeacherDashboard data={data}/>;
}
