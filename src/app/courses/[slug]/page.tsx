export const dynamic='force-dynamic';
import {notFound} from 'next/navigation';
import {getLearningAccess} from '@/lib/learning-access';
import {canBrowseCourses} from '@/lib/learning-access-policy';
import {CourseIntroduction} from '@/components/CourseIntroduction';
import {StreamingCourseDashboard} from '@/components/StreamingCourseDashboard';
import {PublishedCourseShelf} from '@/components/PublishedCourseShelf';
import {publishedCourses} from '@/lib/publication-data';

import {getCourseStreamLearning,type StreamLearning} from '@/lib/course-stream-data';
import {isPortalSlug,type CoursePreview,type CourseStatus} from '@/lib/course-portals';
import type {StarkCatalogCollection} from '@/lib/stark-catalog';
export default async function CoursePortal({params,searchParams}:{
 params:Promise<{slug:string}>;searchParams:Promise<{q?:string;access?:string}>
}){
 const {slug}=await params;
 if(!isPortalSlug(slug))notFound();
 const search=await searchParams;
 const query=(search.q||'').trim().slice(0,120);
 const {sb,user,access}=await getLearningAccess();
 const [{data:catalog,error},{data:status}]=await Promise.all([
  sb.rpc('course_preview_catalog'),sb.rpc('student_course_status')
 ]);
 if(error||!Array.isArray(catalog))return <section className="panel"><h1>Course dashboard unavailable</h1>
  <p role="alert">The course catalog could not be loaded. {error?.message||'Please try again.'}</p></section>;
 const course=(catalog as CoursePreview[]).find(c=>c.slug===slug);
 if(!course)notFound();
 const account={...(status||{pending:null}),signedIn:access.signedIn,enrolled:access.enrolled} as CourseStatus;
 if(!canBrowseCourses(access))return <CourseIntroduction slug={slug} course={course} status={account}/>;
 const {data:curriculum,error:curriculumError}=await sb.rpc('course_catalog',{p_course_slug:slug});
 if(curriculumError)throw new Error('Não foi possível carregar o catálogo interno.');
 const seriesIds=Object.fromEntries((curriculum||[]).map((row:{series_name:string;series_id:string})=>[row.series_name,row.series_id]));
 const {data:starkData,error:catalogError}=slug==='stark-english'
  ?await sb.rpc('stark_english_catalog')
  :{data:[] as StarkCatalogCollection[],error:null};
 const starkCatalog=slug==='stark-english'&&!catalogError&&Array.isArray(starkData)
  ?starkData as StarkCatalogCollection[]:[];
 let learning:StreamLearning|null=null;
 if(user&&!access.staff&&account.enrolled.includes(slug)){
  try{learning=await getCourseStreamLearning(sb,user.id,slug,course)}
  catch(e){return <section className="panel"><h1>Unable to load student dashboard</h1>
   <p role="alert">Your course is enrolled, but the learning record could not be loaded. Please try again.</p>
   <p><a href="/courses">Back to the course selector</a></p></section>}
 }
 const published=await publishedCourses(sb,course.id);
 const filteredPublished=published.filter(c=>!query||[c.title,c.description,c.level].join(' ').toLocaleLowerCase().includes(query.toLocaleLowerCase()));
 const legacyCourse={...course,series:course.series.filter(s=>s.name!=='Acervo do criador'),publishedEpisodes:course.publishedEpisodes.filter(e=>!e.code.startsWith('AUTH-'))};
 return <><StreamingCourseDashboard staff={access.staff} seriesIds={seriesIds} contentRequired={search.access==='required'} slug={slug} course={legacyCourse} status={account} learning={learning} query={query} starkCatalog={starkCatalog}/><PublishedCourseShelf courses={filteredPublished} title="Séries, filmes e aulas publicados"/></>;
}
