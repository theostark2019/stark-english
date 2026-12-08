import Link from 'next/link';
import {CourseArtwork} from './CourseArtwork';
import {CourseChooseButton} from './CourseExplorer';
import {PORTALS,type CoursePreview,type CourseStatus,type PortalSlug} from '@/lib/course-portals';

export function CourseIntroduction({slug,course,status}:{slug:PortalSlug;course:CoursePreview;status:CourseStatus}){
 const design=PORTALS[slug];
 return <main className={'stream-course-shell course-public-introduction theme-'+slug}><div className="stream-course-width">
  <nav className="scd-breadcrumb"><Link href="/courses?view=explore">← Explorar catálogo</Link>
   {status.signedIn&&<Link href="/dashboard">Meu dashboard</Link>}</nav>
  <section className="scd-feature"><div className="scd-feature-copy">
   <p className="eyebrow">STARK LEARNING · CONHEÇA O CURSO</p>
   <h1>{course.title}</h1><h2>{design.headline}</h2><p>{course.description||design.description}</p>
   <p>{design.audience}</p>
   <div className="scd-feature-tags"><span>{course.seriesCount} séries</span><span>{course.episodeCount} aulas no percurso</span></div>
  </div><div className="scd-feature-visual"><CourseArtwork slug={slug}/></div></section>
  <div className="course-public-content">
   <section className="stream-course-panel course-public-access" id="escolher-curso"><h2>Seu próximo passo começa aqui.</h2>
    <p>Você pode conhecer os programas e solicitar sua matrícula. O catálogo interno fica disponível após a liberação da primeira matrícula. As aulas completas pertencem aos cursos contratados.</p>
    <p>O acesso é liberado após a confirmação manual do pagamento ou por liberação da equipe Principal.</p>
    <div className="stream-course-choose"><CourseChooseButton course={course} status={status}/></div>
   </section>
  <section className="stream-course-panel"><h2>O que você vai desenvolver</h2>
   <ul>{design.focus.map(item=><li key={item}>{item}</li>)}</ul>
   <Link href="/courses?view=explore">Conhecer os outros programas →</Link>
  </section>
  </div>
 </div></main>;
}
