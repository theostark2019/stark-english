import {PORTALS, PORTAL_ORDER, type PortalSlug, type CoursePreview, type CourseStatus} from './course-portals';
import {activeCourses, type Person, type Workspace} from './management-preview';
import {safeLearningHref} from './student-dashboard';
import {publicLibraryItems, type LibraryItem} from './course-library';

export function previewLibraryItems(state: Workspace, person: Person) {
  const forProgram = (slug: PortalSlug) => ({'stark-english': 'Stark English', agroenglish: 'AgroEnglish', 'business-english': 'Business English', 'med-english': 'Med-English'}[slug]);
  const owned = activeCourses(state, person.id);
  const catalog: CoursePreview[] = PORTAL_ORDER.map(slug => {
    const courses = state.courses.filter(c => c.source && c.program === forProgram(slug));
    const units = [...new Map(courses.flatMap(c => c.modules.flatMap(m => m.lessons)).filter(l => l.source).map(l => [l.source!.code, l])).values()];
    return {id: slug, slug, title: forProgram(slug), description: PORTALS[slug].description,
      seriesCount: courses.length, episodeCount: units.length, publishedCount: units.filter(l => l.source?.status === 'published').length,
      series: courses.map(c => ({name: c.title, count: c.modules.reduce((n, m) => n + m.lessons.length, 0), published: c.source?.published || 0, levels: [c.level]})), publishedEpisodes: []};
  });
  const status: CourseStatus = {signedIn: true, enrolled: PORTAL_ORDER.filter(slug => owned.some(c => c.program === forProgram(slug))), pending: null};
  const mine: LibraryItem[] = owned.map(c => {
    const slug = PORTAL_ORDER.find(slug => c.program === forProgram(slug)) || 'stark-english';
    return {id: c.id, slug, title: c.title, description: c.description, href: safeLearningHref(c.source?.route),
      count: c.modules.reduce((n, m) => n + m.lessons.length, 0), published: c.source?.published || 0, level: c.level, owned: true, pending: false};
  });
  return {mine, explore: publicLibraryItems(catalog, status)};
}
