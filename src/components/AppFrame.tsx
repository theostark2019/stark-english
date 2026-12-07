'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/gestao' || pathname.startsWith('/gestao/')) return <>{children}</>;
  const learning = ['/courses', '/series', '/episodes', '/lessons'].some(path => pathname === path || pathname.startsWith(path + '/'));
  return <>
    <header className={learning ? 'learning-appbar' : 'top'}>
      <Link className="brand" href="/courses">STARK <span>LEARNING</span></Link>
      {learning ? <nav aria-label="Navegação Stark Learning"><Link href="/courses">Catálogo</Link><Link href="/gestao/cursos">Gestão de cursos</Link><Link href="/dashboard">Minha aprendizagem</Link></nav> : <nav><Link href="/gestao">Painel de gestão em teste</Link><Link href="/courses">Explore courses</Link><Link href="/dashboard">My learning</Link><Link href="/learning">My student file</Link><Link href="/teacher">Supervision</Link><Link href="/teacher/reviews">Reviews</Link></nav>}
    </header>
    <main>{children}</main>
    <footer>Stark Learning · Learn through real situations</footer>
  </>;
}
