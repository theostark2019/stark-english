export const dynamic='force-dynamic';
import {notFound} from 'next/navigation';
import {requireUser} from '@/lib/auth';
import {requireEpisodeContent} from '@/lib/learning-access';
import {lessonPlayer} from '@/lib/publication-data';
import {StructuredLessonPlayer} from '@/components/StructuredLessonPlayer';
import {isPortalSlug} from '@/lib/course-portals';
import {getLessonContent} from '@/lib/lesson-content';
import {LessonWorkspace} from '@/components/LessonWorkspace';
export default async function Lesson({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const {sb,user}=await requireUser();
 const {data:assignment}=await sb.from('lesson_assignments').select('id,episode_id,authoring_revision').eq('id',id).eq('student_id',user.id).maybeSingle();
 if(!assignment)notFound();
 if(assignment.authoring_revision){let context;try{context=await lessonPlayer(sb,{assignmentId:id})}catch{return <main className="au-page"><h1>Acesso indisponível</h1><p>Confira a situação da sua matrícula com a equipe.</p><a href="/dashboard">Voltar ao dashboard</a></main>;}if(!context)notFound();return <StructuredLessonPlayer initialContext={context}/>;}
 const [{data:episode},{data:attempts},{data:activities}]=await Promise.all([
  sb.from('episodes').select('title,code,level,description,lesson_body,series_id').eq('id',assignment.episode_id).maybeSingle(),
  sb.from('lesson_attempts').select('id,assignment_id,student_id,episode_id,status,created_at').eq('assignment_id',id).order('created_at',{ascending:false}).limit(1),
  sb.from('lesson_activity_definitions').select('activity_key,activity_type,position,config').eq('episode_id',assignment.episode_id).order('position')
 ]);
 const {data:series}=episode?.series_id?await sb.from('series').select('id,name,course_id')
  .eq('id',episode.series_id).maybeSingle():{data:null};
 const {data:course}=series?.course_id?await sb.from('courses').select('slug')
  .eq('id',series.course_id).maybeSingle():{data:null};
 if(!episode||!course||!isPortalSlug(course.slug))notFound();
 await requireEpisodeContent(course.slug,assignment.episode_id);
 const content=getLessonContent(episode.code);
 const attempt=attempts?.[0]||null;
 const [{data:responses},{data:files},{data:reviews}]=attempt?await Promise.all([
  sb.from('lesson_responses').select('activity_key,field_key,response').eq('attempt_id',attempt.id),
  sb.from('lesson_submission_files').select('id,activity_key,storage_path,mime_type,bytes').eq('attempt_id',attempt.id),
  sb.from('lesson_reviews').select('id,feedback,outcome,created_at,rubric_scores').eq('attempt_id',attempt.id).order('created_at')
 ]):[{data:[]},{data:[]},{data:[]}];
 return <LessonWorkspace key={id} assignment={assignment} studentId={user.id}
  content={content} episode={episode} courseSlug={course?.slug||null} seriesName={series?.name||null}
  seriesId={series?.id||null} initialAttempt={attempt} activities={activities||[]}
  responses={responses||[]} files={files||[]} reviews={reviews||[]}/>;
}
