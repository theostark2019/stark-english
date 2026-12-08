export const dynamic='force-dynamic';
import {notFound,redirect} from 'next/navigation';
import Link from 'next/link';
import {requireInternalCatalog,requireEpisodeContent} from '@/lib/learning-access';
import {isPortalSlug} from '@/lib/course-portals';
import {canonicalLessonPath} from '@/lib/existing-learning-catalog';
import {MarkdownLesson} from '@/components/StudentSubmission';
import {StreamingLessonFrame} from '@/components/StreamingLessonFrame';

export default async function Episode({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[0-9a-f-]{36}$/i.test(id))notFound();
 const {sb,user,access}=await requireInternalCatalog();
 const {data:e}=await sb.from('episodes').select('id,title,code,level,status,series_id').eq('id',id).maybeSingle();
 if(!e)notFound();
 const {data:series}=await sb.from('series').select('id,name,course_id').eq('id',e.series_id).maybeSingle();
 const {data:course}=series?await sb.from('courses').select('slug').eq('id',series.course_id).maybeSingle():{data:null};
 if(!user||!course||!series||!isPortalSlug(course.slug))notFound();
 if(e.code.startsWith('AUTH-'))redirect('/learning/lessons/'+id);
 await requireEpisodeContent(course.slug,id);
 if(!access.staff){
  const {data:assignment}=await sb.from('lesson_assignments').select('id').eq('episode_id',id).eq('student_id',user.id).order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(assignment)redirect('/lessons/'+assignment.id);
 }
 const original=canonicalLessonPath(e.code,id);
 if(original&&original!=='/episodes/'+id)redirect(original);
 const {data:content}=await sb.from('episodes').select('description,lesson_body').eq('id',id).maybeSingle();
 if(!content)notFound();
 return <StreamingLessonFrame slug={course.slug} title={e.title} code={e.code} level={e.level}
  seriesName={series.name} seriesId={series.id} status="content">
  <section className="unified-panel"><p>{access.staff?'Consulta da equipe.':'Conheça o conteúdo do seu curso.'} Atividades atribuídas pelo professor salvam o progresso do aluno.</p>
   {e.code==='AGRO-A1-02'?<iframe className="agrs-preview-iframe" src="/lessons/agribiology.html?preview=1" title="Agribiology · atividades originais" allow="microphone"/>:
    content.lesson_body?<MarkdownLesson source={content.lesson_body} reveal={access.staff}/>:
    <p>{content.description||'O conteúdo desta aula está em preparação.'}</p>}
   <Link href={'/series/'+series.id}>← Voltar à série</Link>
  </section>
 </StreamingLessonFrame>;
}
