export const dynamic='force-dynamic';
import {serverClient} from '@/lib/supabase/server';
import Link from 'next/link';
import {CourseExplorer} from '@/components/CourseExplorer';
import {libraryView} from '@/lib/course-library';
import type {CoursePreview,CourseStatus} from '@/lib/course-portals';
import {getLearningAccess} from '@/lib/learning-access';
import {canBrowseCourses} from '@/lib/learning-access-policy';
import {publishedCourses} from '@/lib/publication-data';
import type {LibraryItem} from '@/lib/course-library';
import {isPortalSlug} from '@/lib/course-portals';
export const metadata={title:'Stark Learning · Biblioteca de cursos'};
export default async function ChooseCoursePage({searchParams}:{searchParams:Promise<{view?:string}>}){
 const view=libraryView((await searchParams).view);
 const sb=await serverClient();
 const [{data:catalog,error},{data:status,error:statusError}]=await Promise.all([
  sb.rpc('course_preview_catalog'),sb.rpc('student_course_status')
 ]);
 if(error||!Array.isArray(catalog))return <section className="panel"><h1>Catálogo indisponível</h1>
   <p role="alert">Não foi possível carregar os cursos. Tente atualizar a página.</p></section>;
 if(statusError)return <section className="panel"><h1>Biblioteca indisponível</h1><p role="alert">Não foi possível conferir seus acessos. Atualize a página.</p><Link href="/dashboard">Voltar ao dashboard</Link></section>;
 const {access}=await getLearningAccess();const published=canBrowseCourses(access)?await publishedCourses(sb):[];
 const additionalItems:LibraryItem[]=published.map(c=>({id:c.id,slug:isPortalSlug(c.programSlug)?c.programSlug:'stark-english',title:c.title,description:c.description,level:c.level,owned:c.owned,pending:false,count:c.lessonCount||0,published:c.lessonCount||0,href:'/learning/courses/'+c.id}));
 return <CourseExplorer view={view} catalog={catalog as CoursePreview[]}
   additionalItems={additionalItems}
   status={(status||{signedIn:false,enrolled:[],pending:null}) as CourseStatus}/>;
}
