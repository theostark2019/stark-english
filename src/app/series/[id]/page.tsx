export const dynamic='force-dynamic';
import {notFound} from 'next/navigation';
import {requireInternalCatalog} from '@/lib/learning-access';
import {canReadCourse} from '@/lib/learning-access-policy';
import {StreamingSeriesDetail,type StreamingSeriesEpisode} from '@/components/StreamingSeriesDetail';
import {isPortalSlug} from '@/lib/course-portals';

export default async function Series({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[0-9a-f-]{36}$/i.test(id))notFound();
 const {sb,user,access}=await requireInternalCatalog();
 // This RPC returns metadata only. Cross-program discovery never grants episode SELECT.
 const {data:series,error}=await sb.rpc('internal_series_catalog',{p_series:id});
 if(error)throw new Error('Não foi possível carregar a série.');
 if(!series)notFound();
 if(!user||!isPortalSlug(series.courseSlug))notFound();
 const slug=series.courseSlug;
 const visible=(series.episodes||[]) as {id:string;code:string;title:string;level:string;status:string;minutes:number}[];
 const ids=visible.map(e=>e.id);
 const {data:assignments}=ids.length?await sb.from('lesson_assignments')
  .select('id,episode_id,created_at').eq('student_id',user.id).in('episode_id',ids)
  .order('created_at',{ascending:false}):{data:[]};
 const assignmentMap=new Map<string,string>();
 for(const a of assignments||[])if(!assignmentMap.has(a.episode_id))assignmentMap.set(a.episode_id,a.id);
 const assignmentIds=[...assignmentMap.values()];
 const {data:attempts}=assignmentIds.length?await sb.from('lesson_attempts')
  .select('assignment_id,status,created_at').in('assignment_id',assignmentIds)
  .order('created_at',{ascending:false}):{data:[]};
 const statuses=new Map<string,string>();
 for(const a of attempts||[])if(!statuses.has(a.assignment_id))statuses.set(a.assignment_id,a.status);
 const {data:credits}=ids.length?await sb.from('lesson_completion_credits')
  .select('episode_id').eq('student_id',user.id).in('episode_id',ids):{data:[]};
 const credited=new Set((credits||[]).map(x=>x.episode_id));
 const rows:StreamingSeriesEpisode[]=visible.map(e=>{
  const assignmentId=assignmentMap.get(e.id)||null;
  const status=credited.has(e.id)?'finalized':
   assignmentId?statuses.get(assignmentId)||'assigned':'not_assigned';
  return {
   episode_id:e.id,episode_code:e.code,episode_title:e.title,episode_level:e.level,
   episode_status:e.status,episode_minutes:e.minutes,assignmentId,status
  };
 });
 return <StreamingSeriesDetail slug={slug} name={series.name} episodes={rows}
  staff={access.staff} contentAccess={canReadCourse(access,slug)}/>;
}
