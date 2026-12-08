import {notFound} from 'next/navigation';
import {requireSupervisor} from '@/lib/auth';
import {isUuid} from '@/lib/authoring';
import {getAuthoringRecord,getAuthoringReferences} from '@/lib/authoring-data';
import {courseReferences} from '@/lib/authoring-editor';
import {lessonPlayer} from '@/lib/publication-data';
import {StructuredLessonPlayer} from '@/components/StructuredLessonPlayer';
import {PublishedCourseOutline} from '@/components/PublishedCourseOutline';
export const dynamic='force-dynamic';
export default async function Preview({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{revision?:string}>}){const {sb}=await requireSupervisor(),{id}=await params,{revision}=await searchParams;if(!isUuid(id)||revision&&!/^[1-9]\d{0,5}$/.test(revision))notFound();const record=await getAuthoringRecord(sb,id,revision?Number(revision):undefined);if(!record)notFound();if(record.kind==='lesson'){const data=await lessonPlayer(sb,{id,revision:record.revision},true);if(!data)notFound();return <StructuredLessonPlayer initialContext={data} preview/>;}if(!('modules' in record.document))notFound();const refs=await getAuthoringReferences(sb,courseReferences(record.document));return <PublishedCourseOutline preview staff course={{id,revision:record.revision,programId:record.programId,programSlug:'stark-english',title:record.document.title,description:record.document.description,level:record.document.level,minutes:record.document.minutes,category:'series',coverUrl:'',owned:true,document:record.document,lessons:'modules' in record.document?record.document.modules.flatMap(m=>m.lessons.map((r,i)=>({id:r.id,revision:r.revision??null,moduleId:m.id,position:i,title:refs.find(x=>x.id===r.id)?.title||'Aula',level:record.document.level,source:refs.find(x=>x.id===r.id)?.source||'authored'}))):[]}}/>;}
