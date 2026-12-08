export const dynamic='force-dynamic';
import {redirect} from 'next/navigation';
import {requireEpisodeContent} from '@/lib/learning-access';
import {SVO_L01} from '@/lib/svo-lesson-data';
import {SvoLessonOne} from '@/components/SvoLessonOne';

export default async function SvoFirstLesson(){
 const {sb,user,access}=await requireEpisodeContent('stark-english','SVO-L01');
 // Students with an actual teacher assignment always use the persistent workspace.
 if(user&&!access.staff){
  const {data:ep}=await sb.from('episodes').select('id').eq('code','SVO-L01').maybeSingle();
  if(ep){
   const {data:assigned}=await sb.from('lesson_assignments')
    .select('id').eq('episode_id',ep.id).eq('student_id',user.id).limit(1).maybeSingle();
   if(assigned)redirect('/lessons/'+assigned.id);
  }
 }
 // Authorized content practice preserves the original exercises without creating a student record.
 return <SvoLessonOne content={SVO_L01}/>;
}
