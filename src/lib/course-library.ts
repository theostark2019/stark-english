import {PORTALS, PORTAL_ORDER, type PortalSlug, type CoursePreview, type CourseStatus} from './course-portals';

export type LibraryView = 'mine' | 'explore';
export type LibraryItem = {
  id: string; slug: PortalSlug; title: string; description: string; href: string | null;
  count: number; published: number; level: string; owned: boolean; pending: boolean;
};
export const libraryView = (value: unknown): LibraryView => value === 'mine' ? 'mine' : 'explore';
export const dashboardLibraryLinks = {mine: '/courses?view=mine', explore: '/courses?view=explore'};
export function previewLibraryLinks(personId: string) {
  const base = `/gestao/portal/${encodeURIComponent(personId)}`;
  return {dashboard: base, mine: `${base}?library=mine`, explore: `${base}?library=explore`};
}
export function publicLibraryItems(catalog: CoursePreview[], status: CourseStatus): LibraryItem[] {
  return PORTAL_ORDER.flatMap(slug => {
    const c = catalog.find(c => c.slug === slug);
    if (!c) return [];
    return [{id: c.id, slug, title: c.title, description: c.description || PORTALS[slug].description,
      href: `/courses/${slug}`, count: c.episodeCount, published: c.publishedCount,
      level: [...new Set(c.series.flatMap(s => s.levels))].join(' · '),
      owned: status.signedIn && status.enrolled.includes(slug), pending: status.signedIn && status.pending?.slug === slug}];
  });
}
