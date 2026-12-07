import {notFound} from 'next/navigation';
import {ManagementPreview} from '@/components/management/ManagementPreview';
import '../management.css';

export const metadata = {title: 'Stark Learning · Gestão', description: 'Demonstração navegável do painel de alunos, CRM, cursos, ofertas e matrículas da Stark Learning.'};

export default async function ManagementPage({params}: {params: Promise<{path?: string[]}>}) {
  const {path = []} = await params;
  const sections = ['alunos', 'crm', 'cursos', 'ofertas', 'matriculas', 'financeiro', 'portal'];
  if (path.length > 2 || (path.length && !sections.includes(path[0]))) notFound();
  return <ManagementPreview section={path[0] || 'inicio'} entityId={path[1]}/>;
}
