'use client';

import Link from 'next/link';
import {useState} from 'react';
import {CourseArtwork} from './CourseArtwork';
import {dashboardLibraryLinks, type LibraryItem, type LibraryView} from '@/lib/course-library';

type Props = {
  items: LibraryItem[]; ownedItems?: LibraryItem[]; view: LibraryView; signedIn: boolean; preview?: boolean;
  links?: {mine: string; explore: string; dashboard?: string}; toolbar?: React.ReactNode;
};
function LibraryCard({item, preview = false}: {item: LibraryItem; preview?: boolean}) {
  const label = item.owned ? preview ? 'Curso do seu programa' : 'Acesso liberado' : item.pending ? 'Solicitação enviada' : item.published ? 'Conheça este curso' : 'Em preparação';
  return <article className="cl-card"><div className="cl-cover"><CourseArtwork slug={item.slug}/><div className="cl-cover-copy"><span className={`cl-state${item.owned ? ' cl-state-owned' : ''}`}>{label}</span><h3>{item.title}</h3><small>{item.level || 'Seu próximo percurso'}</small></div></div><div className="cl-card-body"><p>{item.description}</p><small>{item.published} aulas publicadas{item.count > item.published ? ` · ${item.count} no acervo` : ''}</small>{item.href ? <Link className="cl-card-action" href={item.href}>{item.owned ? '▶ Abrir aulas e séries' : item.published ? 'Conhecer curso e matrícula' : 'Conhecer o programa'}<span aria-hidden="true">↗</span></Link> : <span className="cl-card-action cl-preparing">Conteúdo em preparação</span>}{item.href && !item.owned && <Link className="cl-request" href={`${item.href}#escolher-curso`}>{item.pending ? 'Ver solicitação' : item.published ? 'Solicitar matrícula' : 'Tenho interesse'} ↗</Link>}</div></article>;
}
export function StreamingLibrary({items, ownedItems, view, signedIn, preview = false, links = dashboardLibraryLinks, toolbar}: Props) {
  const [query, setQuery] = useState('');
  const mine = ownedItems || items.filter(c => c.owned);
  const shown = (view === 'mine' ? mine : items).filter(c => `${c.title} ${c.description} ${c.level}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')));
  const featured = (view === 'mine' ? mine[0] : items.find(c => !c.owned) || items[0]);
  return <div className="cl-library" lang="pt-BR"><header className="cl-heading"><div><Link className="cl-back" href={links.dashboard || '/dashboard'}>← Meu dashboard</Link><p>STARK LEARNING · CURSOS E AULAS</p><h1>{view === 'mine' ? 'Minha biblioteca' : 'Explore seu próximo caminho.'}</h1></div>{toolbar}</header>
    {preview && <div className="cl-preview" role="status">Demonstração: sua biblioteca acompanha as matrículas locais do aluno de exemplo. Conhecer outro curso não libera acesso.</div>}
    <section className="cl-feature"><CourseArtwork slug={featured?.slug || 'stark-english'}/><div><p className="cl-eyebrow">SÉRIES · AULAS · NOVAS POSSIBILIDADES</p><h2>{view === 'mine' ? 'O próximo episódio da sua jornada.' : 'Descubra o inglês que faz sentido para você.'}</h2><p>{view === 'mine' ? 'Seus cursos contratados, as séries e as aulas que já fazem parte do seu percurso.' : 'Conheça os programas, explore suas séries e encontre o próximo curso para estudar com a Stark.'}</p><div className="cl-feature-actions">{view === 'mine' && featured?.href ? <Link href={featured.href}>▶ Abrir meu curso</Link> : <a href="#cl-shelf">Explorar os cursos ↓</a>}<Link className="cl-feature-secondary" href={view === 'mine' ? links.explore : links.mine}>{view === 'mine' ? 'Conhecer outros cursos' : 'Ver minha biblioteca'} ↗</Link></div></div></section>
    <nav className="cl-tabs" aria-label="Biblioteca e descoberta"><Link href={links.mine} aria-current={view === 'mine' ? 'page' : undefined}>Minha biblioteca <span>{signedIn ? mine.length : '—'}</span></Link><Link href={links.explore} aria-current={view === 'explore' ? 'page' : undefined}>Explorar catálogo <span>{items.length}</span></Link></nav>
    <section className="cl-shelf" id="cl-shelf"><div className="cl-shelf-heading"><div><p className="cl-eyebrow">{view === 'mine' ? 'SEUS CURSOS E AULAS' : 'PARA CONHECER E CONTRATAR'}</p><h2>{view === 'mine' ? 'Continue explorando seus cursos' : 'Encontre seu próximo curso'}</h2><p>{view === 'mine' ? 'Cada curso abre sua experiência original de séries e aulas.' : 'Explore os cursos e veja como solicitar sua matrícula. O pagamento continua sendo conferido pela equipe.'}</p></div><label className="cl-search"><span className="cl-sr-only">Buscar na biblioteca</span><input type="search" placeholder="Buscar curso ou nível..." value={query} onChange={e => setQuery(e.target.value)}/></label></div>
      {view === 'mine' && !signedIn ? <div className="cl-empty"><h3>Entre para ver seus cursos.</h3><p>Sua biblioteca mostra os cursos com acesso liberado na sua conta.</p><Link href="/login">Entrar na minha conta ↗</Link></div> : shown.length ? <div className="cl-shelf-row" tabIndex={0} aria-label={view === 'mine' ? 'Cursos contratados' : 'Catálogo de cursos'}>{shown.map(c => <LibraryCard key={c.id} item={c} preview={preview && view === 'explore'}/>)}</div> : <div className="cl-empty"><h3>{query ? 'Nenhum curso corresponde à busca.' : 'Sua biblioteca está pronta para começar.'}</h3><p>{query ? 'Tente outro nome ou nível.' : 'Seus cursos aparecem aqui depois da liberação do acesso.'}</p><Link href={links.explore}>Explorar cursos disponíveis ↗</Link></div>}
    </section><div className="cl-access-note"><strong>Conhecer um curso é o primeiro passo.</strong><p>Explorar o catálogo ou solicitar matrícula não confirma o pagamento nem libera as atividades. A equipe orienta os próximos passos, e suas aulas continuam nos mesmos percursos e registros.</p></div>
  </div>;
}
