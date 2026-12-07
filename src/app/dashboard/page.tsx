export const dynamic = 'force-dynamic';
import Link from 'next/link';
import {requireUser} from '@/lib/auth';
import {getStudentDashboard} from '@/lib/student-dashboard-data';
import {StudentDashboard} from '@/components/StudentDashboard';

/** The post-login landing page always aggregates every authorized enrollment. */
export default async function StudentHome() {
  const {sb, user} = await requireUser();
  try {
    const [data,teacher,staff] = await Promise.all([getStudentDashboard(sb,user.id),sb.from('teacher_profiles').select('active').eq('user_id',user.id).maybeSingle(),sb.from('staff_profiles').select('active').eq('user_id',user.id).maybeSingle()]);
    return <div className="sd-page"><StudentDashboard data={data} teacherAccess={Boolean(teacher.data?.active&&staff.data?.active)}/></div>;
  } catch {
    return <div className="sd-page"><section className="sd-dashboard sd-activities-panel"><div className="sd-empty"><h1>Seu dashboard está temporariamente indisponível.</h1><p role="alert">Não foi possível carregar todos os seus cursos. Tente atualizar a página.</p><Link className="sd-primary" href="/dashboard">Tentar novamente</Link></div></section></div>;
  }
}
