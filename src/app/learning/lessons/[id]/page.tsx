import {notFound} from 'next/navigation';
import {requireInternalCatalog} from '@/lib/learning-access';
import {isUuid} from '@/lib/authoring';
import {lessonPlayer} from '@/lib/publication-data';
import {StructuredLessonPlayer} from '@/components/StructuredLessonPlayer';
export const dynamic='force-dynamic';
export default async function Lesson({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{course?:string}>}){const {id}=await params,{course}=await searchParams;if(!isUuid(id)||course&&!isUuid(course))notFound();const {sb}=await requireInternalCatalog();let data;try{data=await lessonPlayer(sb,{id,...(course?{courseId:course}:{})});}catch{return <main className="au-page"><h1>Aula bloqueada</h1><p>Esta aula exige matrícula liberada no curso que a inclui.</p><a href="/offers">Ver ofertas e acessos →</a></main>;}if(!data)notFound();return <StructuredLessonPlayer key={id+':'+data.revision} initialContext={data} preview={data.staff&&!data.canStudy}/>;}
