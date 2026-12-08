export const dynamic='force-dynamic';
import {notFound} from 'next/navigation';
import {canReadCourse} from '@/lib/learning-access-policy';
import {requireInternalCatalog} from '@/lib/learning-access';
import {CinematicCollectionDetail} from '@/components/CinematicCollectionDetail';
import type {CollectionProgress,StarkCatalogSource,StarkCollectionDetail} from '@/lib/stark-catalog';

export default async function StarkCollection({params}:{
 params:Promise<{collection:string}>}){
 const {collection}=await params;
 if(!/^[a-z0-9-]{2,80}$/.test(collection))notFound();
 const {sb,access}=await requireInternalCatalog('stark-english');
 const canRead=canReadCourse(access,'stark-english');
 const [{data:detail,error},{data:progressData},{data:sourceData},{data:catalogData}]=await Promise.all([
  sb.rpc('stark_english_collection',{p_slug:collection}),
  access.staff?Promise.resolve({data:null}):sb.rpc('stark_collection_progress',{p_slug:collection}),
  canRead?sb.rpc('stark_english_collection_sources',{p_slug:collection}):Promise.resolve({data:[]}),
  sb.rpc('course_catalog',{p_course_slug:'stark-english'})
 ]);
 if(error||!detail||detail==='null')notFound();
 const c=detail as StarkCollectionDetail;
 if(!c.slug||c.slug!==collection||!c.kind)notFound();
 const progress=(progressData||{
  signedIn:access.signedIn,enrolled:false,totalUnits:(c.units||[]).length,
  assignedUnits:0,completedUnits:0,expectedMinutes:0,earnedMinutes:0,units:[],skills:[]
 }) as CollectionProgress;
 const episodeIds=Object.fromEntries((catalogData||[]).filter((e:{episode_status:string})=>access.staff||e.episode_status==='published')
  .map((e:{episode_code:string;episode_id:string})=>[e.episode_code,e.episode_id]));
 return <CinematicCollectionDetail episodeIds={episodeIds} canReadContent={canRead} staff={access.staff} c={c} progress={progress}
  sources={(sourceData||[]) as StarkCatalogSource[]}/>;
}
