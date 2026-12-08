import type {SupabaseClient} from '@supabase/supabase-js';
export const AGRO_MEDIA_BUCKET='agro-course-media';
export const AGRO_MEDIA_EPISODE='AGRO-A1-01';
export type AgroMediaSlot='hero'|'a1-coffee'|'a1-farmwork'|'a1-visual-story'|
 'a2-mixed-farms'|'a2-photo-story'|'a2-field-notes'|'a1-audio'|'a2-audio';
export type AgroMediaManifest=Partial<Record<AgroMediaSlot,string>>;
export const AGRO_MEDIA_LABELS:Record<AgroMediaSlot,string>={
 hero:'Hero · Marina meets the farm team',
 'a1-coffee':'A1 · coffee farm conversation',
 'a1-farmwork':'A1 · farm work collage',
 'a1-visual-story':'A1 · visual story and field notes',
 'a2-mixed-farms':'A2 · mixed crops and farm visit',
 'a2-photo-story':'A2 · six-scene farm storyboard',
 'a2-field-notes':'A2 · farm visit photo journal',
 'a1-audio':'A1 · Marina reading narration (MP3)',
 'a2-audio':'A2 · agricultural training narration (MP3)'
};
export const AGRO_MEDIA_SLOTS=Object.keys(AGRO_MEDIA_LABELS) as AgroMediaSlot[];
export async function agroMediaManifest(sb:SupabaseClient):Promise<AgroMediaManifest>{
 const {data,error}=await sb.from('agro_course_media')
  .select('slot,storage_path').eq('episode_code',AGRO_MEDIA_EPISODE);
 if(error)return {};
 const results:AgroMediaManifest={};
 for(const item of data||[]){
  if(!AGRO_MEDIA_SLOTS.includes(item.slot as AgroMediaSlot))continue;
  results[item.slot as AgroMediaSlot]=sb.storage.from(AGRO_MEDIA_BUCKET).getPublicUrl(item.storage_path).data.publicUrl;
 }
 return results;
}
