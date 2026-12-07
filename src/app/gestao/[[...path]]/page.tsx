import {notFound} from 'next/navigation';
import {ManagementPreview} from '@/components/management/ManagementPreview';
import {libraryView} from '@/lib/course-library';
import '../management.css';

export const metadata = {title: 'Stark Learning · Gestão', description: 'Demonstração navegável do painel de alunos, CRM, cursos, ofertas e matrículas da Stark Learning.'};

export default async function ManagementPage({params, searchParams}: {params: Promise<{path?: string[]}>; searchParams: Promise<{library?: string}>}) {
  const {path = []} = await params;
  const sections = ['alunos', 'crm', 'cursos', 'ofertas', 'matriculas', 'financeiro', 'portal'];
  if (path.length > 2 || (path.length && !sections.includes(path[0]))) notFound();
  const library=(await searchParams).library;
  const libraryMode=library==='mine'||library==='explore'?libraryView(library):undefined;
  return <ManagementPreview libraryMode={libraryMode} section={path[0] || 'inicio'} entityId={path[1]}/>;
}
