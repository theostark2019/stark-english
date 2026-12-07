export type CatalogStage = 'published' | 'draft' | 'approved' | 'source_records' | 'concept';
export type CatalogLessonSource = {
  code: string;
  status: CatalogStage;
  kind: 'lesson' | 'review';
  level: string;
  route: string | null;
  native: boolean;
  hasBody: boolean;
  activityCount: number;
};
export type CatalogCourseSource = {
  key: string;
  kind: 'series' | 'movie' | 'short' | 'interview' | 'program';
  status: CatalogStage;
  route: string;
  expectedLessons: number | null;
  expectedReviews: number;
  sourceRecords: number;
  snapshotAt: string;
  published: number;
};
export const catalogStageLabel = (stage: CatalogStage) => ({published: 'Publicado', draft: 'Em preparação', approved: 'Estrutura aprovada', source_records: 'Materiais identificados', concept: 'Planejado'}[stage]);
export const catalogKindLabel = (kind: CatalogCourseSource['kind']) => ({series: 'Série', movie: 'Curso curto', short: 'Short', interview: 'Entrevistas', program: 'Programa'}[kind]);
