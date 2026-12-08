-- Structured exercise editing. No legacy lessons or student records are modified.
begin;
create function authoring_private.block_schema() returns jsonb language sql immutable set search_path='' as $schema$
 select '{"vocabulary":{"type":"object","fields":{"items":{"type":"array","maxItems":200,"item":{"type":"object","fields":{"term":{"type":"string","maxLength":200},"translation":{"type":"string","maxLength":500},"example":{"type":"string","maxLength":2000},"audioUrl":{"type":"url","maxLength":2000},"imageUrl":{"type":"url","maxLength":2000}}}}}},"flashcards":{"type":"object","fields":{"sourceBlockId":{"type":"reference"},"includeCumulative":{"type":"boolean"},"items":{"type":"array","maxItems":200,"item":{"type":"object","fields":{"front":{"type":"string","maxLength":1000},"back":{"type":"string","maxLength":1000},"example":{"type":"string","maxLength":2000},"audioUrl":{"type":"url","maxLength":2000},"imageUrl":{"type":"url","maxLength":2000}}}}}},"context":{"type":"object","fields":{"text":{"type":"string","maxLength":10000},"audioUrl":{"type":"url","maxLength":2000},"imageUrl":{"type":"url","maxLength":2000},"examples":{"type":"array","maxItems":100,"item":{"type":"object","fields":{"text":{"type":"string","maxLength":2000},"translation":{"type":"string","maxLength":2000},"audioUrl":{"type":"url","maxLength":2000}}}}}},"translation":{"type":"object","fields":{"items":{"type":"array","maxItems":100,"item":{"type":"object","fields":{"prompt":{"type":"string","maxLength":3000},"model":{"type":"string","maxLength":3000},"alternatives":{"type":"array","maxItems":20,"item":{"type":"string","maxLength":3000}}}}}}},"substitution":{"type":"object","fields":{"model":{"type":"string","maxLength":3000},"subjects":{"type":"array","maxItems":50,"item":{"type":"string","maxLength":300}},"verbs":{"type":"array","maxItems":50,"item":{"type":"string","maxLength":300}},"objects":{"type":"array","maxItems":50,"item":{"type":"string","maxLength":500}},"minimumResponses":{"type":"integer","min":1,"max":20},"prompts":{"type":"array","maxItems":50,"item":{"type":"object","fields":{"prompt":{"type":"string","maxLength":3000},"model":{"type":"string","maxLength":3000}}}}}},"grammar":{"type":"object","fields":{"explanation":{"type":"string","maxLength":10000},"imageUrl":{"type":"url","maxLength":2000},"examples":{"type":"array","maxItems":100,"item":{"type":"object","fields":{"text":{"type":"string","maxLength":2000},"translation":{"type":"string","maxLength":2000}}}}}},"chunks":{"type":"object","fields":{"items":{"type":"array","maxItems":100,"item":{"type":"object","fields":{"text":{"type":"string","maxLength":1000},"meaning":{"type":"string","maxLength":2000},"audioUrl":{"type":"url","maxLength":2000}}}}}},"practice_choice":{"type":"object","fields":{"items":{"type":"array","maxItems":100,"item":{"type":"object","fields":{"question":{"type":"string","maxLength":3000},"options":{"type":"array","maxItems":8,"item":{"type":"string","maxLength":1000}},"correctIndex":{"type":"integer","min":0,"max":7,"nullable":true},"explanation":{"type":"string","maxLength":3000}}}}}},"practice_gap":{"type":"object","fields":{"items":{"type":"array","maxItems":100,"item":{"type":"object","fields":{"prompt":{"type":"string","maxLength":3000},"answer":{"type":"string","maxLength":1000},"alternatives":{"type":"array","maxItems":20,"item":{"type":"string","maxLength":1000}},"hint":{"type":"string","maxLength":1000},"explanation":{"type":"string","maxLength":3000}}}}}},"dictation":{"type":"object","fields":{"items":{"type":"array","maxItems":30,"item":{"type":"object","fields":{"text":{"type":"string","maxLength":3000},"audioUrl":{"type":"url","maxLength":2000},"hint":{"type":"string","maxLength":1000},"accepted":{"type":"array","maxItems":20,"item":{"type":"string","maxLength":3000}}}}}}},"outcome":{"type":"object","fields":{"situation":{"type":"string","maxLength":5000},"task":{"type":"string","maxLength":5000},"successCriteria":{"type":"array","maxItems":30,"item":{"type":"string","maxLength":1000}},"modality":{"type":"enum","choices":["speaking","writing","interaction","reading","listening","mixed"]}}},"reading":{"type":"object","fields":{"text":{"type":"string","maxLength":20000},"level":{"type":"enum","choices":["A1","A2","B1","B1+","B2","B2+","C1","C2"]},"audioUrl":{"type":"url","maxLength":2000},"imageUrl":{"type":"url","maxLength":2000},"caption":{"type":"string","maxLength":500},"questions":{"type":"array","maxItems":50,"item":{"type":"object","fields":{"question":{"type":"string","maxLength":3000},"modelAnswer":{"type":"string","maxLength":3000}}}}}},"language_notice":{"type":"object","fields":{"explanation":{"type":"string","maxLength":10000},"examples":{"type":"array","maxItems":100,"item":{"type":"object","fields":{"text":{"type":"string","maxLength":2000},"focus":{"type":"string","maxLength":500},"explanation":{"type":"string","maxLength":3000}}}}}},"rehearsal":{"type":"object","fields":{"model":{"type":"string","maxLength":10000},"steps":{"type":"array","maxItems":30,"item":{"type":"string","maxLength":2000}},"minimumResponses":{"type":"integer","min":1,"max":20},"prompts":{"type":"array","maxItems":50,"item":{"type":"object","fields":{"prompt":{"type":"string","maxLength":3000},"model":{"type":"string","maxLength":3000}}}}}},"production":{"type":"object","fields":{"prompt":{"type":"string","maxLength":10000},"context":{"type":"string","maxLength":5000},"minimumWords":{"type":"integer","min":0,"max":2000},"maximumWords":{"type":"integer","min":0,"max":5000},"allowText":{"type":"boolean"},"allowAudio":{"type":"boolean"},"minimumAudioSeconds":{"type":"integer","min":0,"max":3600},"checklist":{"type":"array","maxItems":30,"item":{"type":"string","maxLength":1000}},"modelAnswer":{"type":"string","maxLength":10000},"rubric":{"type":"array","maxItems":20,"item":{"type":"object","fields":{"criterion":{"type":"string","maxLength":150},"description":{"type":"string","maxLength":2000},"maxScore":{"type":"integer","min":1,"max":100}}}}}},"transfer":{"type":"object","fields":{"prompt":{"type":"string","maxLength":10000},"context":{"type":"string","maxLength":5000},"minimumWords":{"type":"integer","min":0,"max":2000},"maximumWords":{"type":"integer","min":0,"max":5000},"allowText":{"type":"boolean"},"allowAudio":{"type":"boolean"},"minimumAudioSeconds":{"type":"integer","min":0,"max":3600},"checklist":{"type":"array","maxItems":30,"item":{"type":"string","maxLength":1000}},"modelAnswer":{"type":"string","maxLength":10000},"rubric":{"type":"array","maxItems":20,"item":{"type":"object","fields":{"criterion":{"type":"string","maxLength":150},"description":{"type":"string","maxLength":2000},"maxScore":{"type":"integer","min":1,"max":100}}}}}},"feedback":{"type":"object","fields":{"guidance":{"type":"string","maxLength":10000},"questions":{"type":"array","maxItems":30,"item":{"type":"string","maxLength":2000}},"reflectionPrompt":{"type":"string","maxLength":5000},"rubric":{"type":"array","maxItems":20,"item":{"type":"object","fields":{"criterion":{"type":"string","maxLength":150},"description":{"type":"string","maxLength":2000},"maxScore":{"type":"integer","min":1,"max":100}}}}}}}'::jsonb
$schema$;
create function authoring_private.validate_block_value(p_value jsonb,p_rule jsonb,p_depth integer default 0) returns void
language plpgsql immutable set search_path='' as $$
declare t text:=p_rule->>'type';k text;v jsonb;s text;authority text;begin
 if p_depth>12 then raise exception 'Block data structure too deep' using errcode='22023';end if;
 if p_value='null'::jsonb and p_rule->'nullable'='true'::jsonb then return;end if;
 if t='object' then
  if jsonb_typeof(p_value) is distinct from 'object' then raise exception 'Invalid block object' using errcode='22023';end if;
  for k,v in select key,value from jsonb_each(p_value) loop
   if not (p_rule->'fields')?k then raise exception 'Unknown block field: %',k using errcode='22023';end if;
   perform authoring_private.validate_block_value(v,p_rule->'fields'->k,p_depth+1);
  end loop;return;
 elsif t='array' then
  if jsonb_typeof(p_value) is distinct from 'array' then raise exception 'Invalid block array' using errcode='22023';end if;
  if jsonb_array_length(p_value)>coalesce((p_rule->>'maxItems')::integer,100) then raise exception 'Too many exercise items' using errcode='22023';end if;
  for v in select value from jsonb_array_elements(p_value) loop perform authoring_private.validate_block_value(v,p_rule->'item',p_depth+1);end loop;return;
 elsif t='boolean' then
  if jsonb_typeof(p_value) is distinct from 'boolean' then raise exception 'Invalid block boolean' using errcode='22023';end if;return;
 elsif t='integer' then
  if jsonb_typeof(p_value) is distinct from 'number' then raise exception 'Invalid block number' using errcode='22023';end if;
  if (p_value#>>'{}')::numeric<>trunc((p_value#>>'{}')::numeric) or (p_value#>>'{}')::numeric<(p_rule->>'min')::numeric or (p_value#>>'{}')::numeric>(p_rule->>'max')::numeric
  then raise exception 'Exercise number outside limits' using errcode='22023';end if;return;
 end if;
 if jsonb_typeof(p_value) is distinct from 'string' then raise exception 'Invalid block string' using errcode='22023';end if;
 s:=p_value#>>'{}';
 if t='enum' then
  if not (p_rule->'choices')?s then raise exception 'Invalid block option' using errcode='22023';end if;return;
 elsif t='reference' then
  if s!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'Invalid block reference' using errcode='22023';end if;return;
 end if;
 if length(s)>coalesce((p_rule->>'maxLength')::integer,2000) then raise exception 'Exercise text too long' using errcode='22023';end if;
 if t='url' and s<>'' then
  if s!~'^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:]]*)?$'
  then raise exception 'Media URL must use HTTPS without credentials' using errcode='22023';end if;
 end if;
end$$;
create function authoring_private.validate_block_data(p_type text,p_data jsonb,p_blocks jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare rule jsonb:=authoring_private.block_schema()->p_type;item jsonb;idx integer;begin
 if rule is null then raise exception 'Unknown exercise type' using errcode='22023';end if;
 perform authoring_private.validate_block_value(p_data,rule,0);
 if p_type='flashcards' and p_data?'sourceBlockId' then
  if not exists(select 1 from jsonb_array_elements(p_blocks) b where b->>'type'='vocabulary' and lower(b->>'id')=lower(p_data->>'sourceBlockId'))
  then raise exception 'Vocabulary source must belong to this lesson' using errcode='22023';end if;
 elsif p_type='practice_choice' then
  for item in select value from jsonb_array_elements(coalesce(p_data->'items','[]'::jsonb)) loop
   if item?'correctIndex' and item->'correctIndex'<>'null'::jsonb then
    idx:=(item->>'correctIndex')::integer;
    if idx>=jsonb_array_length(coalesce(item->'options','[]'::jsonb)) then raise exception 'Answer key is outside the options' using errcode='22023';end if;
   end if;
   if exists(select 1 from jsonb_array_elements(coalesce(item->'options','[]'::jsonb)) v where btrim(v#>>'{}')<>'' group by btrim(v#>>'{}') having count(*)>1)
   then raise exception 'Duplicate choice options' using errcode='22023';end if;
  end loop;
 elsif p_type in ('production','transfer') then
  if coalesce((p_data->>'maximumWords')::integer,0)>0 and coalesce((p_data->>'minimumWords')::integer,0)>(p_data->>'maximumWords')::integer
  then raise exception 'Minimum words exceed maximum words' using errcode='22023';end if;
  if p_data->'allowText'='false'::jsonb and p_data->'allowAudio'='false'::jsonb then raise exception 'Enable text or audio response' using errcode='22023';end if;
 end if;
end$$;
create or replace function authoring_private.validate_document(p_kind text,p_doc jsonb) returns void
language plpgsql stable security definer set search_path='' as $$
declare b jsonb;m jsonb;ref jsonb;v jsonb;k text;ids uuid[]:='{}';block_ids uuid[]:='{}';module_ids uuid[]:='{}';
 ref_id uuid;chosen integer;allowed text[];
begin
 if not authoring_private.active_staff() then raise exception 'Staff access required' using errcode='42501';end if;
 if p_kind not in ('course','lesson') or jsonb_typeof(p_doc) is distinct from 'object'
 or octet_length(p_doc::text)>262144 or p_doc->'schemaVersion' is distinct from '1'::jsonb
 then raise exception 'Invalid document format' using errcode='22023';end if;
 allowed:=array['schemaVersion','title','description','level','template','objectives','minutes',case when p_kind='course' then 'modules' else 'blocks' end];
 if exists(select 1 from jsonb_object_keys(p_doc) key where not key=any(allowed))
 or exists(select 1 from unnest(allowed) key where not p_doc?key)
 then raise exception 'Invalid document fields' using errcode='22023';end if;
 if jsonb_typeof(p_doc->'title') is distinct from 'string' or length(btrim(p_doc->>'title')) not between 2 and 150
 or jsonb_typeof(p_doc->'description') is distinct from 'string' or length(p_doc->>'description')>10000
 or jsonb_typeof(p_doc->'level') is distinct from 'string' or (p_doc->>'level') not in ('A1','A2','B1','B1+','B2','B2+','C1','C2')
 or jsonb_typeof(p_doc->'template') is distinct from 'string' or (p_doc->>'template') not in ('svo','applied','custom')
 or jsonb_typeof(p_doc->'minutes') is distinct from 'number' or (p_doc->>'minutes')!~'^[0-9]{1,5}$'
 then raise exception 'Invalid document metadata' using errcode='22023';end if;
 if (p_doc->>'minutes')::integer not between (case when p_kind='course' then 0 else 1 end) and (case when p_kind='course' then 60000 else 600 end)
 then raise exception 'Invalid duration' using errcode='22023';end if;
 if jsonb_typeof(p_doc->'objectives') is distinct from 'array' then raise exception 'Invalid objectives' using errcode='22023';end if;
 if jsonb_array_length(p_doc->'objectives')>20 then raise exception 'Too many objectives' using errcode='22023';end if;
 for v in select value from jsonb_array_elements(p_doc->'objectives') loop
  if jsonb_typeof(v) is distinct from 'string' or length(btrim(v#>>'{}')) not between 2 and 600
  then raise exception 'Invalid objective' using errcode='22023';end if;
 end loop;
 if p_kind='lesson' then
  if jsonb_typeof(p_doc->'blocks') is distinct from 'array' then raise exception 'Invalid blocks' using errcode='22023';end if;
  if jsonb_array_length(p_doc->'blocks')>40 then raise exception 'Too many blocks' using errcode='22023';end if;
  for b in select value from jsonb_array_elements(p_doc->'blocks') loop
   if jsonb_typeof(b) is distinct from 'object' then raise exception 'Invalid block' using errcode='22023';end if;
   if exists(select 1 from jsonb_object_keys(b) key where key not in ('id','type','title','instructions','data'))
   or not b?&array['id','type','title','instructions','data']
   or jsonb_typeof(b->'id') is distinct from 'string' or (b->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   or jsonb_typeof(b->'type') is distinct from 'string' or (b->>'type') not in ('vocabulary','flashcards','context','translation','substitution','grammar','chunks','practice_choice','practice_gap','dictation','outcome','reading','language_notice','rehearsal','production','transfer','feedback')
   or jsonb_typeof(b->'title') is distinct from 'string' or length(btrim(b->>'title')) not between 2 and 100
   or jsonb_typeof(b->'instructions') is distinct from 'string' or length(b->>'instructions')>5000
   or jsonb_typeof(b->'data') is distinct from 'object' or octet_length((b->'data')::text)>65536
   then raise exception 'Invalid block fields' using errcode='22023';end if;
   ref_id:=(b->>'id')::uuid;
   if ref_id=any(block_ids) then raise exception 'Duplicate block identity' using errcode='22023';end if;
   block_ids:=array_append(block_ids,ref_id);
   perform authoring_private.validate_block_data(b->>'type',b->'data',p_doc->'blocks');
  end loop;
 else
  if jsonb_typeof(p_doc->'modules') is distinct from 'array' then raise exception 'Invalid modules' using errcode='22023';end if;
  if jsonb_array_length(p_doc->'modules')>100 then raise exception 'Too many modules' using errcode='22023';end if;
  for m in select value from jsonb_array_elements(p_doc->'modules') loop
   if jsonb_typeof(m) is distinct from 'object' then raise exception 'Invalid module' using errcode='22023';end if;
   if exists(select 1 from jsonb_object_keys(m) key where key not in ('id','title','description','lessons'))
   or not m?&array['id','title','description','lessons']
   or jsonb_typeof(m->'id') is distinct from 'string' or (m->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   or jsonb_typeof(m->'title') is distinct from 'string' or length(btrim(m->>'title')) not between 2 and 150
   or jsonb_typeof(m->'description') is distinct from 'string' or length(m->>'description')>5000
   or jsonb_typeof(m->'lessons') is distinct from 'array'
   then raise exception 'Invalid module fields' using errcode='22023';end if;
   ref_id:=(m->>'id')::uuid;
   if ref_id=any(module_ids) then raise exception 'Duplicate module identity' using errcode='22023';end if;
   module_ids:=array_append(module_ids,ref_id);
   if jsonb_array_length(m->'lessons')>200 then raise exception 'Too many lesson references' using errcode='22023';end if;
   for ref in select value from jsonb_array_elements(m->'lessons') loop
    if jsonb_typeof(ref) is distinct from 'object' then raise exception 'Invalid lesson reference' using errcode='22023';end if;
    if exists(select 1 from jsonb_object_keys(ref) key where key not in ('id','revision')) or not ref?'id'
    or jsonb_typeof(ref->'id') is distinct from 'string' or (ref->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then raise exception 'Invalid lesson reference fields' using errcode='22023';end if;
    ref_id:=(ref->>'id')::uuid;
    if ref_id=any(ids) then raise exception 'Duplicate lesson identity in course' using errcode='22023';end if;
    ids:=array_append(ids,ref_id);
    if cardinality(ids)>1000 then raise exception 'Too many course lessons' using errcode='22023';end if;
    if ref?'revision' and ref->'revision'<>'null'::jsonb then
     if jsonb_typeof(ref->'revision') is distinct from 'number' or (ref->>'revision')!~'^[1-9][0-9]{0,5}$'
     then raise exception 'Invalid referenced revision' using errcode='22023';end if;
     chosen:=(ref->>'revision')::integer;
    else chosen:=null;end if;
    if not exists(select 1 from public.authoring_items i where i.id=ref_id and i.kind='lesson'
     and (chosen is null or exists(select 1 from public.authoring_revisions r where r.item_id=i.id and r.revision=chosen)))
    and not (chosen is null and exists(select 1 from public.episodes e where e.id=ref_id))
    then raise exception 'Unknown lesson or revision' using errcode='22023';end if;
   end loop;
  end loop;
 end if;
end$$;

create function authoring_private.reference_catalog(p_refs jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare ref jsonb;result jsonb;begin
 if not authoring_private.active_staff() then raise exception 'Staff access required' using errcode='42501';end if;
 if jsonb_typeof(p_refs) is distinct from 'array' then raise exception 'Invalid references' using errcode='22023';end if;
 if jsonb_array_length(p_refs)>1000 or octet_length(p_refs::text)>150000 then raise exception 'Too many references' using errcode='22023';end if;
 for ref in select value from jsonb_array_elements(p_refs) loop
  if jsonb_typeof(ref) is distinct from 'object' then raise exception 'Invalid reference object' using errcode='22023';end if;
  if exists(select 1 from jsonb_object_keys(ref) k where k not in ('id','revision')) or jsonb_typeof(ref->'id') is distinct from 'string'
  or (ref->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then raise exception 'Invalid reference identity' using errcode='22023';end if;
  if ref?'revision' and ref->'revision'<>'null'::jsonb then
   if jsonb_typeof(ref->'revision') is distinct from 'number' or (ref->>'revision')!~'^[1-9][0-9]{0,5}$' then raise exception 'Invalid reference revision' using errcode='22023';end if;
  end if;
 end loop;
 with requested as (select distinct id,revision from jsonb_to_recordset(p_refs) as x(id uuid,revision integer)), records as (
  select i.id,r.document->>'title' title,'authored'::text source,r.revision,r.document->>'level' level,i.state,null::text code,c.title program
  from requested req join public.authoring_items i on i.id=req.id and i.kind='lesson'
  join public.authoring_revisions r on r.item_id=i.id and r.revision=coalesce(req.revision,i.current_revision) join public.courses c on c.id=i.program_id
  union all
  select e.id,e.title,'legacy',null,e.level,e.status,e.code,c.title
  from requested req join public.episodes e on e.id=req.id join public.series s on s.id=e.series_id join public.courses c on c.id=s.course_id
  where req.revision is null and not exists(select 1 from public.authoring_items i where i.id=e.id and i.kind='lesson')
 ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'source',source,'revision',revision,'level',level,'state',state,'code',code,'programTitle',program) order by title,id),'[]'::jsonb) into result from records;
 return result;
end$$;
create function public.authoring_references(p_refs jsonb) returns jsonb language sql stable security invoker set search_path='' as $$select authoring_private.reference_catalog(p_refs)$$;
revoke all on function authoring_private.block_schema(),authoring_private.validate_block_value(jsonb,jsonb,integer),authoring_private.validate_block_data(text,jsonb,jsonb),authoring_private.reference_catalog(jsonb) from public,anon,authenticated;
grant execute on function authoring_private.reference_catalog(jsonb) to authenticated;
revoke all on function public.authoring_references(jsonb) from public,anon;
grant execute on function public.authoring_references(jsonb) to authenticated;
commit;
