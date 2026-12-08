import {browserClient} from '@/lib/supabase/browser';
import type {AuthoringDocument,AuthoringRecord,AuthoringLessonRef} from './authoring';
import type {LessonReferenceSummary} from './authoring-editor';
export type AuthoringSaveResult={revision:number;record:AuthoringRecord|null};
export type AuthoringSearchResult={items:LessonReferenceSummary[];total:number;offset:number;limit:number};
export type AuthoringGateway={save:(record:AuthoringRecord,document:AuthoringDocument)=>Promise<AuthoringSaveResult>;
 search:(source:'authored'|'legacy',query:string,offset:number)=>Promise<AuthoringSearchResult>;
 resolve:(refs:AuthoringLessonRef[])=>Promise<LessonReferenceSummary[]>};
export function realAuthoringGateway():AuthoringGateway{
 return {
  async save(record,document){
   const {data,error}=await browserClient().rpc('authoring_command',{p_action:'save',p_payload:{id:record.id,expectedRevision:record.currentRevision,document}});
   if(error)throw error;if(!data||!Number.isInteger(data.revision))throw Error('Resposta inválida.');
   // A committed save must not be reported as a failure just because refreshing
   // the history failed. The caller keeps the returned revision in that case.
   try{const next=await browserClient().rpc('authoring_document',{p_id:record.id,p_revision:data.revision});
    return {revision:data.revision,record:next.error?null:next.data as AuthoringRecord|null};
   }catch{return {revision:data.revision,record:null};}
  },
  async search(source,query,offset){
   const {data,error}=await browserClient().rpc('authoring_catalog',{p_kind:source==='legacy'?'existing':'lesson',p_search:query,p_offset:offset,p_limit:30});
   if(error)throw error;if(!data?.items)throw Error('Acervo indisponível.');
   return {items:data.items.map((x:{id:string;title:string;level:string;revision:number|null;state:string;code?:string;programTitle?:string})=>({...x,source})),total:data.total,offset:data.offset,limit:data.limit};
  },
  async resolve(refs){
   if(!refs.length)return [];
   const {data,error}=await browserClient().rpc('authoring_references',{p_refs:refs});
   if(error)throw error;if(!Array.isArray(data))throw Error('Referências indisponíveis.');return data as LessonReferenceSummary[];
  }
 };
}
