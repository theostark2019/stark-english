export const dynamic = 'force-dynamic';
import Link from 'next/link';
import {requireUser} from '@/lib/auth';
import {getStudentDashboard} from '@/lib/student-dashboard-data';
import {StudentDashboard} from '@/components/StudentDashboard';

/** The post-login landing page always aggregates every authorized enrollment. */
export default async function StudentHome() {
  const {sb, user} = await requireUser();
  try {
    const data = await getStudentDashboard(sb, user.id);
    return <div className="sd-page"><StudentDashboard data={data}/></div>;
  } catch {
    return <div className="sd-page"><section className="sd-dashboard sd-activities-panel"><div className="sd-empty"><h1>Seu dashboard está temporariamente indisponível.</h1><p role="alert">Não foi possível carregar todos os seus cursos. Tente atualizar a página.</p><Link className="sd-primary" href="/dashboard">Tentar novamente</Link></div></section></div>;
  }
}
