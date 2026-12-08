import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {PublishedCourse,PlayerContext} from './authoring-publication';
export async function learningQuery<T>(sb:SupabaseClient,action:string,data:Record<string,unknown>):Promise<T>{const result=await sb.rpc('authoring_learning',{p_action:action,p_data:data});if(result.error)throw new Error('Não foi possível carregar o conteúdo ou confirmar seu acesso.');return result.data as T;}
export const publishedCourses=(sb:SupabaseClient,programId?:string)=>learningQuery<PublishedCourse[]>(sb,'catalog',programId?{programId}:{});
export const lessonPlayer=(sb:SupabaseClient,data:Record<string,unknown>,preview=false)=>learningQuery<PlayerContext|null>(sb,preview?'preview':'player',data);
