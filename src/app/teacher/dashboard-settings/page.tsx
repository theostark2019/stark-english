export const dynamic='force-dynamic';
import {redirect} from 'next/navigation';
import {requireSupervisor} from '@/lib/auth';
import {TeacherDashboardSettings} from '@/components/TeacherDashboardSettings';
export default async function TeacherSettings(){
 const {sb,staff}=await requireSupervisor();
 if(staff.hierarchy!=='Principal')redirect('/teacher');
 const {data,error}=await sb.rpc('teacher_dashboard_admin_payload');
 if(error||!data)return <section className="panel"><h1>Perfis e autoria</h1><p role="alert">Não foi possível carregar os perfis.</p></section>;
 return <TeacherDashboardSettings teachers={data.teachers} episodes={data.episodes}/>;
}
