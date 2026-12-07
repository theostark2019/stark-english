import snapshotData from '@/data/existing-learning-catalog.json';
import {AGRO_EPISODES, AGRO_SERIES, type AgroLevel} from './agro02';
import {SVO_LESSONS, SVO_REVIEWS, SVO_LESSON_ORDER} from './svo-curriculum';
import {SVO_L01} from './svo-lesson-content';
import {AGRO_A1_TEXT, AGRO_A2_TEXT} from './agro-media';
import type {CatalogCourseSource, CatalogLessonSource, CatalogStage} from './catalog-types';
import type {CourseLesson, CourseModule, ManagedCourse, Workspace} from './management-preview';

type ProgramRow = {id: string; slug: string; title: string; description: string};
type SeriesRow = {id: string; course_id: string; slug: string; name: string};
type EpisodeRow = {id: string; series_id: string; code: string; title: string; level: string; status: string; minutes: number; has_body: boolean; activity_count: number};
type CollectionRow = {id: string; course_id: string; slug: string; title: string; kind: CatalogCourseSource['kind']; cefr: string; description: string; expected_lessons: number | null; expected_reviews: number; source_record_count: number; status: CatalogStage; series_id: string | null; sort_order: number};
type UnitRow = {id: string; collection_id: string; code: string; sequence_no: number; block_number: number | null; kind: 'lesson' | 'review'; cefr: string; stage: string; working_title: string; proposed_outcome: string; episode_id: string | null; status: CatalogStage};
type Snapshot = {revision: string; capturedAt: string; verified: boolean; programs: ProgramRow[]; series: SeriesRow[]; episodes: EpisodeRow[]; collections: CollectionRow[]; units: UnitRow[]};
const snapshot = snapshotData as Snapshot;
const programLabels: Record<string, string> = {'stark-english': 'Stark English', agroenglish: 'AgroEnglish', 'business-english': 'Business English', 'med-english': 'Med-English'};
const programOrder = Object.values(programLabels);
const byEpisodeCode = new Map(snapshot.episodes.map(e => [e.code, e]));
const nativeAgro = new Map(AGRO_EPISODES.map(e => [e.code, e]));
export const CATALOG_REVISION = snapshot.revision;
export const CATALOG_CAPTURED_AT = snapshot.capturedAt;
export const CATALOG_DATABASE_VERIFIED = snapshot.verified;

function nativeSvo(code: string): {title: string; level: string; content: string} | null {
  if (code === 'SVO-L01') return {title: SVO_L01.heading, level: SVO_L01.cefr, content: `Vocabulário\n${SVO_L01.lexicon.map(w => `${w.en} — ${w.pt}`).join(' · ')}\n\nModelos da aula\n${SVO_L01.contexts.join('\n')}\n\nExpress it\n${SVO_L01.translations.map(t => t.pt).join('\n')}`};
  const lesson = SVO_LESSONS[code];
  if (lesson) return {title: lesson.title, level: lesson.level, content: `Vocabulário\n${lesson.vocab.split('|').join(' · ')}\n\nContexto\n${lesson.context.join('\n')}\n\nGramática\n${lesson.grammar}\n${lesson.grammarExamples.join('\n')}\n\nChunks\n${lesson.chunks.join('\n')}\n\nExpress it\n${lesson.express.map(([pt]) => pt).join('\n')}`};
  const review = SVO_REVIEWS[code];
  if (review) return {title: review.title, level: review.level, content: `${review.reviewGuidance}\n\nChange it\n${review.change}\n\nAnswer it\n${review.questions.join('\n')}\n\nCreate sentences\n${review.fill.join('\n')}\n\nExpress it+\n${review.express}`};
  return null;
}
function stage(value: string | undefined): CatalogStage {return value === 'published' || value === 'approved' || value === 'source_records' || value === 'concept' ? value : 'draft';}
function lessonFrom(code: string, unit?: UnitRow, episode?: EpisodeRow): CourseLesson {
  const svo = nativeSvo(code); const agro = nativeAgro.get(code);
  const native = Boolean(svo || agro || code === 'AGRO-A1-01');
  const title = svo?.title || agro?.title || episode?.title || unit?.working_title || code;
  const status = stage(episode?.status || unit?.status);
  let route: string | null = episode ? `/episodes/${episode.id}` : null;
  if (svo) route = code === 'SVO-L01' ? '/courses/stark-english/svo/lesson-1' : `/courses/stark-english/svo/${code}`;
  if (agro) route = `/courses/agroenglish/series/${agro.level.toLowerCase()}/${agro.episode}`;
  if (code === 'AGRO-A1-01') route = '/courses/agroenglish/agriculture-101';
  let content = svo?.content || '';
  if (code === 'AGRO-A1-01') content = `Agriculture 101 · leitura A1\n\n${AGRO_A1_TEXT}\n\nLeitura A2\n\n${AGRO_A2_TEXT}`;
  if (agro) content = `${agro.task}\n\nModelo da aula\n${agro.model}\n\nVocabulário\n${agro.words.map(w => `${w.en} — ${w.pt}`).join(' · ')}\n\nPrática de tradução\n${agro.translation}\n\nEvidência esperada\n${agro.evidence}`;
  if (!content) content = [unit?.proposed_outcome, `Registro existente: ${code}.`, episode?.has_body ? 'O conteúdo completo e as atividades estão na aula original da plataforma.' : 'Este item possui estrutura ou material de referência identificado. A aula digital completa ainda precisa ser preparada.'].filter(Boolean).join('\n\n');
  const source: CatalogLessonSource = {code, status, kind: unit?.kind || (code.includes('-R') ? 'review' : 'lesson'), level: svo?.level || agro?.level || episode?.level || unit?.cefr || '', route, native, hasBody: Boolean(episode?.has_body), activityCount: episode?.activity_count || 0};
  return {id: `existing-${code}`, title, minutes: episode?.minutes || agro?.minutes || 0, kind: source.kind === 'review' || agro ? 'Atividade' : 'Texto', content, videoUrl: '', source};
}
function sourceFor(key: string, options: Partial<CatalogCourseSource> & {route: string}): CatalogCourseSource {
  return {key, kind: 'series', status: 'draft', expectedLessons: null, expectedReviews: 0, sourceRecords: 0, snapshotAt: snapshot.capturedAt, published: 0, ...options};
}
function fromCollection(collection: CollectionRow): ManagedCourse {
  const program = snapshot.programs.find(p => p.id === collection.course_id)!;
  const units = snapshot.units.filter(u => u.collection_id === collection.id).sort((a, b) => a.sequence_no - b.sequence_no);
  // The 20 SVO units have a working native interface; use its verified source titles.
  const ordered = collection.slug === 'svo' ? SVO_LESSON_ORDER.map(code => ({code, unit: units.find(u => u.code === code)})) : units.map(unit => ({code: unit.code, unit}));
  const modules: CourseModule[] = [];
  for (const {code, unit} of ordered) {
    const block = unit?.block_number || (collection.slug === 'svo' ? Math.floor(SVO_LESSON_ORDER.indexOf(code) / 4) + 1 : 1);
    const key = `collection-${collection.id}-block-${block}`;
    let moduleRow = modules.find(m => m.sourceKey === key);
    if (!moduleRow) {moduleRow = {id: key, sourceKey: key, title: collection.slug === 'svo' || collection.slug === 'dvc' ? `Bloco ${block} · aulas e revisão` : 'Unidades cadastradas', lessons: []}; modules.push(moduleRow);}
    moduleRow.lessons.push(lessonFrom(code, unit, byEpisodeCode.get(code)));
  }
  const published = modules.flatMap(m => m.lessons).filter(l => l.source?.status === 'published').length;
  return {id: collection.slug === 'svo' ? 'c-stark' : `catalog-collection-${collection.slug}`, title: collection.title, program: programLabels[program.slug] || program.title, level: collection.cefr, description: collection.description, status: published ? 'Publicado' : 'Rascunho', modules,
    source: sourceFor(`collection:${collection.id}`, {kind: collection.kind, status: collection.status, route: `/courses/${program.slug}/catalog/${collection.slug}`, expectedLessons: collection.expected_lessons, expectedReviews: collection.expected_reviews, sourceRecords: collection.source_record_count, published})};
}
function fromSeries(series: SeriesRow): ManagedCourse {
  const program = snapshot.programs.find(p => p.id === series.course_id)!;
  const episodes = snapshot.episodes.filter(e => e.series_id === series.id).sort((a, b) => a.code.localeCompare(b.code, 'en', {numeric: true}));
  const lessons = episodes.map(e => lessonFrom(e.code, undefined, e));
  const levels = [...new Set(episodes.map(e => e.level))];
  const firstAgro = episodes.length ? nativeAgro.get(episodes[0].code) : undefined;
  const title = firstAgro ? AGRO_SERIES[firstAgro.level].title : series.name;
  const published = episodes.filter(e => e.status === 'published').length;
  const isFoundation = episodes.some(e => e.code === 'AGRO-A1-01');
  return {id: isFoundation ? 'c-agro' : `catalog-series-${series.id}`, title, program: programLabels[program.slug] || program.title, level: levels.length === 1 ? levels[0] : levels.length ? `${levels[0]}–${levels.at(-1)}` : 'A1', description: firstAgro ? AGRO_SERIES[firstAgro.level].description : `${series.name} · ${episodes.length} unidades registradas no programa ${programLabels[program.slug] || program.title}.`, status: published ? 'Publicado' : 'Rascunho',
    modules: lessons.length ? [{id: `series-${series.id}`, sourceKey: `series:${series.id}`, title: firstAgro ? `24 habilidades · ${firstAgro.level}` : series.name, lessons}] : [],
    source: sourceFor(`series:${series.id}`, {route: firstAgro ? `/courses/agroenglish/series/${firstAgro.level.toLowerCase()}` : `/series/${series.id}`, status: published ? 'published' : 'draft', expectedLessons: episodes.length, published})};
}

export function existingCourses(): ManagedCourse[] {
  const collectionSeries = new Set(snapshot.collections.flatMap(c => c.series_id ? [c.series_id] : []));
  const courses = snapshot.collections.map(fromCollection);
  for (const series of snapshot.series) {
    if (collectionSeries.has(series.id)) continue;
    const episodes = snapshot.episodes.filter(e => e.series_id === series.id);
    // Do not duplicate a curated collection's episodes under its original series.
    if (episodes.length && episodes.every(e => snapshot.units.some(u => u.code === e.code))) continue;
    courses.push(fromSeries(series));
  }
  // Source-authored AGRO02 units are retained even if a database import is pending.
  for (const level of ['A1', 'A2', 'B1', 'B2'] as AgroLevel[]) {
    const missing = AGRO_EPISODES.filter(e => e.level === level && !courses.some(c => c.modules.some(m => m.lessons.some(l => l.source?.code === e.code))));
    if (!missing.length) continue;
    courses.push({id: `catalog-agro02-${level.toLowerCase()}`, title: AGRO_SERIES[level].title, program: 'AgroEnglish', level, description: AGRO_SERIES[level].description, status: 'Rascunho', modules: [{id: `agro02-${level}`, sourceKey: `code:agro02:${level}`, title: `24 habilidades · ${level}`, lessons: missing.map(e => lessonFrom(e.code))}], source: sourceFor(`code:agro02:${level}`, {route: `/courses/agroenglish/series/${level.toLowerCase()}`, expectedLessons: 24})});
  }
  for (const [slug, primaryId] of [['agroenglish', 'c-agro'], ['business-english', 'c-business'], ['med-english', 'c-med']] as const) {
    const program = snapshot.programs.find(p => p.slug === slug);
    if (!program || courses.some(c => c.id === primaryId)) continue;
    const first = courses.find(c => c.program === programLabels[slug]);
    if (first) first.id = primaryId;
    else courses.push({id: primaryId, title: program.title, program: programLabels[slug], level: 'A1', description: program.description, status: 'Rascunho', modules: [], source: sourceFor(`program:${program.id}`, {kind: 'program', status: 'concept', route: `/courses/${slug}`})});
  }
  return courses.sort((a, b) => {
    const aUnits = a.modules.reduce((n, m) => n + m.lessons.length, 0), bUnits = b.modules.reduce((n, m) => n + m.lessons.length, 0);
    return Number(!aUnits) - Number(!bUnits) || programOrder.indexOf(a.program) - programOrder.indexOf(b.program) || Number(b.id === 'c-stark') - Number(a.id === 'c-stark');
  });
}

/** Add real catalog content without replacing locally authored courses or test people. */
export function integrateExistingCatalog(input: Workspace): Workspace {
  if (input.catalogRevision === CATALOG_REVISION) return input;
  const incoming = existingCourses();
  const byId = new Map(input.courses.map(c => [c.id, c]));
  const mapped = incoming.map(course => {
    const current = byId.get(course.id);
    if (!current) return course;
    const oldSeedModules = new Set(['m-agro-1', 'm-agro-2', 'm-stark-1', 'm-business-1', 'm-med-1']);
    const oldSeedLessons = new Set(['l-agro-1','l-agro-2','l-agro-3','l-stark-1','l-stark-2','l-business-1','l-business-2','l-med-1']);
    const extraModules = current.modules.filter(m => !m.sourceKey).flatMap(m => {
      if (current.source || !oldSeedModules.has(m.id)) return [m];
      const localLessons = m.lessons.filter(l => !oldSeedLessons.has(l.id));
      return localLessons.length ? [{...m, lessons: localLessons}] : [];
    });
    const modules = course.modules.map(m => {
      const previous = current.modules.find(p => p.sourceKey === m.sourceKey);
      return {...m, lessons: [...m.lessons, ...(previous?.lessons.filter(l => !l.source) || [])]};
    });
    return {...course, ...(current.source && current.locallyEdited ? {title: current.title, program: current.program, description: current.description, level: current.level, status: current.status, locallyEdited: true} : {}), modules: [...modules, ...extraModules]};
  });
  const importedIds = new Set(incoming.map(c => c.id));
  const localCourses = input.courses.filter(c => !importedIds.has(c.id) && !c.source && !['c-stark', 'c-agro', 'c-business', 'c-med'].includes(c.id));
  return {...input, catalogRevision: CATALOG_REVISION, courses: [...mapped, ...localCourses]};
}

export function catalogMetrics(courses: ManagedCourse[]) {
  const imported = courses.filter(c => c.source);
  const lessons = imported.flatMap(c => c.modules.flatMap(m => m.lessons)).filter(l => l.source);
  return {courses: imported.filter(c => c.source?.kind !== 'program').length, units: lessons.length, published: lessons.filter(l => l.source?.status === 'published').length, native: lessons.filter(l => l.source?.native).length, planned: imported.filter(c => !c.modules.some(m => m.lessons.length)).length, references: imported.reduce((n, c) => n + (c.source?.sourceRecords || 0), 0)};
}
