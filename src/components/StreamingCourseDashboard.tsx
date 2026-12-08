import Link from 'next/link';
import {CourseArtwork} from '@/components/CourseArtwork';
import {CourseChooseButton} from '@/components/CourseExplorer';
import {PORTALS,type CoursePreview,type CourseStatus,type PortalSlug} from '@/lib/course-portals';
import type {StreamLearning} from '@/lib/course-stream-data';
import type {StarkCatalogCollection,StarkCatalogKind} from '@/lib/stark-catalog';
import {StarkCatalogShelf} from '@/components/StarkCatalogShelf';

const categories=[
 {id:'inicio',icon:'⌂',label:'Início'},
 {id:'series',icon:'▣',label:'Séries'},
 {id:'filmes',icon:'▤',label:'Filmes'},
 {id:'shorts',icon:'▷',label:'Shorts'},
 {id:'entrevistas',icon:'♙',label:'Entrevistas'}
];
const levels=['A1','A2','B1','B2','C+'];
const fnum=(v:number)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(v);
function statusLabel(v:string){
 if(v==='revision_requested')return 'Revisão solicitada';
 if(v==='submitted'||v==='claimed')return 'Aguardando feedback';
 if(v==='draft')return 'Continuar atividade';
 if(v==='finalized')return 'Concluída';
 return 'Pronta para começar';
}

type Props={slug:PortalSlug;course:CoursePreview;status:CourseStatus;learning:StreamLearning|null;query:string;starkCatalog?:StarkCatalogCollection[];staff?:boolean;seriesIds?:Record<string,string>;contentRequired?:boolean};
export function StreamingCourseDashboard({slug,course,status,learning,query,starkCatalog=[],staff=false,seriesIds={},contentRequired=false}:Props){
 const d=PORTALS[slug],enrolled=Boolean(learning?.enrolled);
 const starkItems=(kind:StarkCatalogKind)=>starkCatalog.filter(c=>c.kind===kind&&
  (!query||[c.title,c.cefr,c.description].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase())));
 const assigned=learning?.assignments||[],completed=learning?.finished||[];
 const currentSeries=course.series||[];
 const filteredSeries=(currentSeries.length?currentSeries.map((s,i)=>({
  title:s.name,description:s.published
   ?s.published+' publicado(s) · '+s.count+' episódios'
   :s.count+' episódios em preparação',
  seriesId:seriesIds[s.name]||learning?.seriesIds[s.name]||null,level:s.levels.join(' · ')||'CEFR',
  published:s.published,count:s.count,index:i,planned:false
 })):d.paths.map((x,i)=>({title:x.title,description:x.description,
  seriesId:null,level:'CEFR',published:0,count:0,index:i,planned:true
 }))).filter(s=>!query||[s.title,s.description,s.level].join(' ').toLowerCase().includes(query.toLowerCase()));
 const suggestions=(enrolled&&assigned.length?assigned.slice(0,3).map(x=>({
  label:x.series,title:x.title,sub:x.level+' · '+statusLabel(x.status),href:'/lessons/'+x.id
 })):slug==='stark-english'&&starkCatalog.length?starkCatalog.filter(x=>['svo','dvc','bluey-xylophone'].includes(x.slug)).map(x=>({
  label:x.kind==='series'?'Série · '+x.cefr:'Filme · '+x.cefr,title:x.title,
  sub:x.status==='source_records'?'Material em organização':'Coleção planejada',
  href:'/courses/stark-english/catalog/'+x.slug
 })):course.publishedEpisodes?.length?course.publishedEpisodes.slice(0,3).map(x=>({
  label:x.level+' · Publicado',title:x.title,sub:'Disponível após atribuição',href:'#series'
 })):d.paths.slice(0,3).map(x=>({
  label:'Série proposta',title:x.title,sub:'Conteúdo em desenvolvimento',href:'#series'
 }))).filter(x=>!query||[x.label,x.title,x.sub].join(' ').toLowerCase().includes(query.toLowerCase()));
 const stats=[
  {icon:'◷',title:'Horas creditadas',value:enrolled?fnum(learning?.hours||0)+' h':'—',
   hint:enrolled?'Carga horária estimada das atividades concluídas':'Entre para ver seus créditos',graph:'⌁'},
  {icon:'▱',title:'Conteúdo adquirido',value:enrolled?String(learning?.completed||0):'—',
   hint:enrolled?(learning?.assigned||0)+' aulas atribuídas':'Aulas finalizadas pelo professor',graph:'▤'},
  {icon:'◎',title:'Eficiência',value:enrolled&&learning?.completionRate!==null?String(learning?.completionRate)+'%':'—',
   hint:'Finalizadas / atribuídas',graph:'◔'},
  {icon:'↗',title:'Eficácia',value:enrolled&&learning?.effectiveness!==null?String(learning?.effectiveness)+'%':'—',
   hint:learning?.reviewCount?'Média de rubricas avaliadas':'Aguardando avaliação',graph:'▥'}
 ];
 const extra=[
  {id:'filmes',title:'Filmes',desc:'Aulões e experiências longas',paths:[d.paths[1],d.paths[0]]},
  {id:'shorts',title:'Shorts',desc:'Dicas e curadoria rápida',paths:[d.paths[2],d.paths[1]]},
  {id:'entrevistas',title:'Entrevistas',desc:'Conversas e experiências',paths:[d.paths[3],d.paths[2]]}
 ];
 return <div className={'stream-course-shell theme-'+slug} id="inicio"><div className="stream-course-width">
  <header className="stream-course-header">
   <Link href="/courses" className="stream-course-brand" aria-label="Escolher curso">
    <span className="stream-course-logo">{d.icon}</span><span><strong>{course.title}</strong><small>{d.subtitle}</small></span>
   </Link>
   <nav className="stream-course-nav" aria-label="Seções do curso">
    {categories.map((x,i)=><a key={x.id} href={'#'+x.id} className={i===0?'selected':''}>
     <span aria-hidden="true">{x.icon}</span>{x.label}</a>)}
   </nav>
   <div className="stream-course-header-tools">
    <form action={'/courses/'+slug} className="stream-course-search" role="search">
     <span aria-hidden="true">⌕</span><input type="search" name="q" placeholder="Buscar conteúdo..." aria-label="Buscar conteúdo" defaultValue={query}/>
     <button type="submit" aria-label="Buscar">↵</button>
    </form>
    <Link href="/courses" className="stream-course-switch">4 cursos ↗</Link>
    <Link href="/dashboard" className="stream-course-avatar" aria-label="Meu perfil">
     {enrolled&&learning?.studentFirstName?learning.studentFirstName.slice(0,2).toUpperCase():'✦'}</Link>
   </div>
  </header>
  {(staff||!enrolled)&&<section className="stream-course-panel" role="status">
   <h2>{staff?'Acesso da equipe':'Conheça este programa'}</h2>
   <p>{staff?'Você pode consultar todos os cursos e conteúdos. Esta consulta não gera progresso de aluno.':
    contentRequired?'Esta aula pertence a um curso que você ainda não contratou. Você pode explorar o catálogo e solicitar sua matrícula.':
    'Sua matrícula permite explorar este catálogo. As aulas completas são liberadas apenas nos cursos contratados.'}</p>
   {!staff&&<a href="#escolher-curso">Solicitar matrícula neste curso →</a>}
  </section>}
  <section className="stream-course-kpis" aria-label="Indicadores de aprendizagem">
   {!staff&&stats.map((s,i)=><div className="stream-course-kpi" key={s.title}>
    <span className="stream-course-kpi-icon" aria-hidden="true">{s.icon}</span>
    <div className="stream-course-kpi-body"><h2>{s.title}</h2><strong>{s.value}</strong><p>{s.hint}</p></div>
    <span className={'stream-course-stat-glyph stat-'+i} aria-hidden="true">{s.graph}</span>
   </div>)}
  </section>
  <div className="stream-course-grid">
   <aside className="stream-course-suggestions">
    <section className="stream-course-panel">
     <div className="stream-course-panel-heading"><h2><span className="stream-course-heading-icon">✦</span> Sugestões para você</h2></div>
     {suggestions.length?suggestions.map((s,i)=><Link href={s.href} key={s.label+s.title} className="stream-course-suggestion">
      <CourseArtwork slug={slug} variant={i}/><span className="stream-course-suggestion-text">
       <small>{s.label}</small><strong>{s.title}</strong><em>{s.sub}</em></span><span className="stream-course-tiny-play">▶</span></Link>):
      <p className="stream-course-empty">Nenhum conteúdo corresponde à busca.</p>}
     <div className="stream-course-side-note">✧ {staff?'Abra as séries para consultar suas aulas e materiais.':enrolled?'Continue suas atividades para receber feedback do professor.':'Explore as séries. As aulas completas dependem da matrícula neste curso.'}</div>
    </section>
   </aside>
   <div className="stream-course-center">
    <section className="stream-course-panel" id="continuar">
     <div className="stream-course-panel-heading"><h2><span className="stream-course-heading-icon">▷</span> Continue aprendendo</h2>
      <a href="#series">Ver séries ↗</a></div>
     {enrolled&&assigned.length?<div className="stream-course-continue-cards">
      {assigned.slice(0,3).map((x,i)=><Link href={'/lessons/'+x.id} key={x.id} className="stream-course-episode">
       <CourseArtwork slug={slug} variant={i} mini/><span className="stream-course-episode-copy">
        <small>Série · {x.level}</small><strong>{x.title}</strong><em>{statusLabel(x.status)}</em>
       </span><span className="stream-course-tiny-play">▶</span></Link>)}
     </div>:<div className="stream-course-empty stream-course-continue-empty"><span className="stream-course-empty-icon">◌</span>
      <div><strong>{staff?'Consulte os conteúdos do curso':enrolled?completed.length?'Aulas atribuídas concluídas':'Sua próxima aula aparecerá aqui':'Seu espaço de aprendizagem'}</strong>
       <p>{staff?'Abra uma série para consultar as aulas, sem matrícula ou atribuição.':enrolled?'As aulas liberadas pelo professor aparecem aqui.':'Após matrícula e atribuição, você poderá continuar suas atividades neste painel.'}</p></div>
      {staff?<a href="#series">Consultar séries ↗</a>:!enrolled&&<a href="#escolher-curso">Escolher curso ↗</a>}</div>}
    </section>
    <section className="stream-course-panel stream-course-library" id="series">
     <div className="stream-course-panel-heading"><h2><span className="stream-course-heading-icon">▣</span> Séries</h2>
      <span className="stream-course-label">{currentSeries.length?currentSeries.length+' módulos no catálogo':'Séries em planejamento'}</span></div>
     {slug==='stark-english'&&starkCatalog.length?<StarkCatalogShelf kind="series" items={starkItems("series")}/>:
     <div className="stream-course-series-grid">
      {filteredSeries.length?filteredSeries.map((s,i)=>{
       const content=<><CourseArtwork slug={slug} variant={i}/><span className="stream-course-series-info">
        <small>{s.planned?'PROPOSTA DE SÉRIE':s.level+' · SÉRIE '+String(i+1).padStart(2,'0')}</small>
        <strong>{s.title}</strong><em>{s.description}</em>
        {!s.planned&&<span className="stream-course-progress-track"><i style={{width:(s.count?s.published/s.count*100:0)+'%'}}/></span>}
       </span><span className="stream-course-tiny-play">{s.seriesId?'▶':'◌'}</span></>;
       return s.seriesId?<Link key={s.title} href={'/series/'+s.seriesId} className="stream-course-series-card">{content}</Link>:
        <article key={s.title} className="stream-course-series-card placeholder">{content}</article>;
      }):<p className="stream-course-empty">Nenhuma série encontrada.</p>}
     </div>}
    </section>
    {extra.map((x,k)=><section className="stream-course-panel stream-course-category" id={x.id} key={x.id}>
     <div className="stream-course-panel-heading"><h2><span className="stream-course-heading-icon">{x.id==='filmes'?'▤':x.id==='shorts'?'▷':'♙'}</span> {x.title}</h2>
      <span className="stream-course-label">{slug==='stark-english'?starkItems(x.id==='filmes'?'movie':x.id==='shorts'?'short':'interview').length+' coleções':'Em desenvolvimento'}</span></div>
     {slug==='stark-english'&&starkCatalog.length?<StarkCatalogShelf
      kind={x.id==='filmes'?'movie':x.id==='shorts'?'short':'interview'}
      items={starkItems(x.id==='filmes'?'movie':x.id==='shorts'?'short':'interview')}/>:
     <div className="stream-course-category-grid">
      {x.paths.map((v,i)=><article className="stream-course-category-card" key={v.title}>
       <CourseArtwork slug={slug} variant={k+i+1}/><span className="stream-course-category-info">
        <strong>{v.title}</strong><small>{x.desc} · Conceito</small></span>
       <span className="stream-course-mini-lock">Em breve</span>
      </article>)}
     </div>}
    </section>)}
   </div>
   <aside className="stream-course-right">
    <section className="stream-course-panel" id="concluidas">
     <div className="stream-course-panel-heading"><h2><span className="stream-course-heading-icon">✓</span> Aulas concluídas</h2></div>
     {enrolled&&completed.length?completed.slice(0,5).map(x=><Link href={'/lessons/'+x.id} key={x.id} className="stream-course-completed">
      <span className="stream-course-check">✓</span><strong>{x.title}</strong><small>{x.level}</small></Link>):
      <p className="stream-course-empty">{enrolled?'Aulas finalizadas pelo professor aparecem aqui.':'Entre para acompanhar suas aulas concluídas.'}</p>}
    </section>
    <section className="stream-course-panel stream-course-cefr">
     <div className="stream-course-panel-heading"><h2><span className="stream-course-heading-icon">▥</span> Expectativa CEFR</h2></div>
     <div className="stream-course-cefr-inner"><small>CEFR confirmado pelo professor</small>
      <h3>Aguardando avaliação</h3>
      <div className="stream-course-cefr-track">{levels.map(l=><div key={l}><span>○</span><small>{l}</small></div>)}</div>
      <div className="stream-course-next"><span>◎</span><div><strong>Próximo objetivo</strong>
       <p>{learning?.nextGoal||'Conclua as atividades atribuídas para receber feedback e definir sua próxima meta.'}</p></div></div>
     </div>
    </section>
    {slug==='stark-english'&&<section className="stream-course-panel stream-course-words">
      <div className="stream-course-panel-heading"><h2><span className="stream-course-heading-icon">◎</span> Meu vocabulário</h2></div>
      <p className="stream-course-word-eyebrow">META SEMANAL · SVO</p>
      <div className="stream-course-word-number"><strong>{learning?.svoVocabulary?.selectedThisWeek??'—'}</strong><span>/ 30 itens</span></div>
      <div className="stream-course-word-meter"><i style={{width:(learning?.svoVocabulary?
        Math.min(100,learning.svoVocabulary.selectedThisWeek/30*100):0)+'%'}}/></div>
      <div className="stream-course-word-details">
       <span>✓ {learning?.svoVocabulary?.masteredThisWeek??'—'} dominados na semana</span>
       <span>◷ {learning?.svoVocabulary?.learningTotal??'—'} em revisão</span>
      </div>
      <p>{enrolled?'Palavras selecionadas não são automaticamente palavras aprendidas. Pratique e recupere da memória.':
        'Entre no seu curso para acompanhar o vocabulário da semana.'}</p>
      <Link href="/courses/stark-english/svo/lesson-1">▶ Treinar na Lição 1</Link>
     </section>}
    <div id="escolher-curso" className="stream-course-choose">
     {enrolled?<section className="stream-course-panel stream-course-my-path">
      <p>✓ SEU CURSO</p><strong>{course.title}</strong>
      <span>{learning?.assigned||0} aulas atribuídas · {completed.length} finalizadas</span>
      <Link href="/courses">Conheça os outros cursos ↗</Link></section>:
      staff?<section className="stream-course-panel"><strong>Consulta da equipe</strong><p>Conteúdos disponíveis sem matrícula ou atribuição.</p></section>:
      <CourseChooseButton course={course} status={status}/>}
    </div>
   </aside>
  </div>
  <footer className="stream-course-footer">Stark Learning · O contexto aponta o caminho <Link href="/courses">Explorar os quatro portais ↗</Link></footer>
 </div></div>;
}
