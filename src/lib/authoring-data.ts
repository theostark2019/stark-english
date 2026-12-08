import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {AuthoringCatalog,AuthoringRecord,CatalogKind} from './authoring';

export async function getAuthoringCatalog(sb:SupabaseClient,kind:CatalogKind='course',search='',offset=0):Promise<AuthoringCatalog>{
 const {data,error}=await sb.rpc('authoring_catalog',{p_kind:kind,p_search:search,p_offset:offset,p_limit:30});
 if(error||!data||!Array.isArray(data.items)||!Array.isArray(data.programs))throw new Error('Não foi possível carregar o acervo.');
 return data as AuthoringCatalog;
}
export async function getAuthoringRecord(sb:SupabaseClient,id:string,revision?:number):Promise<AuthoringRecord|null>{
 const {data,error}=await sb.rpc('authoring_document',{p_id:id,p_revision:revision??null});
 if(error)throw new Error('Não foi possível carregar o documento.');
 return data as AuthoringRecord|null;
}
