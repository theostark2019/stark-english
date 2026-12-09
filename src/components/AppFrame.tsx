'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/beta' || pathname.startsWith('/beta/')) return <>{children}</>;
  if (pathname === '/gestao' || pathname.startsWith('/gestao/')) return <>{children}</>;
  const teacher = pathname === '/teacher' || pathname === '/teacher/authoring' || pathname.startsWith('/teacher/authoring/');
  const learning = ['/dashboard', '/courses', '/series', '/episodes', '/lessons', '/learning', '/offers'].some(path => pathname === path || pathname.startsWith(path + '/'));
  return <>
    <header className={learning || teacher ? 'learning-appbar' : 'top'}>
      <Link className="brand" href="/">STARK <span>LEARNING</span></Link>
      {teacher ? <nav aria-label="Navegação do professor"><Link href="/teacher" aria-current={pathname === "/teacher" ? "page" : undefined}>Meu painel</Link><Link href="/teacher/authoring" aria-current={pathname.startsWith("/teacher/authoring") ? "page" : undefined}>Criador de aulas</Link><Link href="/teacher/reviews">Correções</Link><Link href="/teacher/supervision">Supervisão</Link><Link href="/courses">Catálogo</Link><Link href="/dashboard">Meu dashboard de aluno</Link></nav> : pathname === "/dashboard" ? <nav aria-label="Navegação do aluno"><Link href="/dashboard" aria-current="page">Meu dashboard</Link><Link href="/courses?view=mine">Minha biblioteca</Link><Link href="/courses?view=explore">Explorar catálogo</Link><Link href="/learning">Minha ficha</Link></nav> : learning ? <nav aria-label="Navegação Stark Learning"><Link href="/courses?view=mine">Minha biblioteca</Link><Link href="/courses?view=explore">Explorar catálogo</Link><Link href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined}>Meu dashboard</Link></nav> : <nav><Link href="/">Meu início</Link><Link href="/courses">Explore courses</Link><Link href="/dashboard">My learning</Link><Link href="/learning">My student file</Link><Link href="/teacher">Supervision</Link><Link href="/teacher/reviews">Reviews</Link></nav>}
    </header>
    <main>{children}</main>
    <footer>Stark Learning · Learn through real situations</footer>
  </>;
}
