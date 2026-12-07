'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/gestao' || pathname.startsWith('/gestao/')) return <>{children}</>;
  return <>
    <header className="top">
      <Link className="brand" href="/">STARK <span>LEARNING</span></Link>
      <nav><Link href="/gestao">Painel de gestão em teste</Link><Link href="/courses">Explore courses</Link><Link href="/dashboard">My learning</Link><Link href="/learning">My student file</Link><Link href="/teacher">Supervision</Link><Link href="/teacher/reviews">Reviews</Link></nav>
    </header>
    <main>{children}</main>
    <footer>Stark Learning · Learn through real situations</footer>
  </>;
}
