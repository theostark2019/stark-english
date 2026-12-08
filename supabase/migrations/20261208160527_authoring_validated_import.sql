-- Transactional draft imports. No legacy/player/student writes and no new tables.
begin;

create function authoring_private.assert_import_bundle(p_bundle jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare item jsonb;seen uuid[]:='{}';target uuid;allowed text[];begin
 if jsonb_typeof(p_bundle) is distinct from 'object' or octet_length(p_bundle::text)>786432
 or p_bundle->'format' is distinct from '"stark-learning.import"'::jsonb or p_bundle->'version' is distinct from '1'::jsonb
 then raise exception 'Invalid import envelope' using errcode='22023';end if;
 if exists(select 1 from jsonb_object_keys(p_bundle) k where k not in ('format','version','items'))
 or jsonb_typeof(p_bundle->'items') is distinct from 'array' then raise exception 'Invalid import items' using errcode='22023';end if;
 if jsonb_array_length(p_bundle->'items') not between 1 and 30 then raise exception 'Import item limit exceeded' using errcode='22023';end if;
 for item in select value from jsonb_array_elements(p_bundle->'items') loop
  if jsonb_typeof(item) is distinct from 'object' then raise exception 'Invalid import item' using errcode='22023';end if;
  if jsonb_typeof(item->'id') is distinct from 'string' or (item->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  or jsonb_typeof(item->'kind') is distinct from 'string' or (item->>'kind') not in ('course','lesson','reference')
  then raise exception 'Invalid import identity' using errcode='22023';end if;
  target:=(item->>'id')::uuid;
  if target=any(seen) then raise exception 'Duplicate import identity' using errcode='22023';end if;seen:=array_append(seen,target);
  if item->>'kind'='reference' then
   allowed:=array['id','kind','revision'];
   if item?'revision' and item->'revision'<>'null'::jsonb and
    (jsonb_typeof(item->'revision') is distinct from 'number' or (item->>'revision')!~'^[1-9][0-9]{0,5}$')
   then raise exception 'Invalid import reference version' using errcode='22023';end if;
  else
   allowed:=array['id','kind','programId','expectedRevision','document'];
   if not item?&allowed or jsonb_typeof(item->'programId') is distinct from 'string'
   or (item->>'programId')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   or jsonb_typeof(item->'expectedRevision') is distinct from 'number' or (item->>'expectedRevision')!~'^(0|[1-9][0-9]{0,5})$'
   or jsonb_typeof(item->'document') is distinct from 'object'
   then raise exception 'Invalid draft import fields' using errcode='22023';end if;
  end if;
  if exists(select 1 from jsonb_object_keys(item) k where not k=any(allowed)) then raise exception 'Unknown import fields' using errcode='22023';end if;
 end loop;
end$$;

create function authoring_private.inspect_import(p_bundle jsonb,p_lock boolean) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare item jsonb;doc jsonb;candidate jsonb;rowdata jsonb;rows jsonb:='[]';issues jsonb;matches jsonb;changes jsonb;deps jsonb;ref jsonb;resolved jsonb;planned jsonb;
 head public.authoring_items%rowtype;original jsonb;target uuid;v_program uuid;v_program_title text;v_title text;v_kind text;status text;
 current_rev integer;next_rev integer;idx integer:=-1;ref_id uuid;chosen integer;seen uuid[];total_refs integer:=0;valid_doc boolean;
 counts jsonb;token text;begin
 if not authoring_private.can_author() then raise exception 'Authoring permission required' using errcode='42501';end if;
 perform authoring_private.assert_import_bundle(p_bundle);
 -- Acquire existing heads in a consistent order before evaluating an apply plan.
 -- Preview has no row locks and never writes. New-identity races are checked again below.
 if p_lock then
  perform 1 from public.authoring_items i
  where i.id in (select (x->>'id')::uuid from jsonb_array_elements(p_bundle->'items') x)
  order by i.id for update;
 end if;
 for item in select value from jsonb_array_elements(p_bundle->'items') loop
  idx:=idx+1;target:=(item->>'id')::uuid;v_kind:=item->>'kind';doc:=item->'document';
  issues:='[]';matches:='[]';changes:='[]';deps:='[]';status:='create';next_rev:=null;current_rev:=null;v_program_title:='';
  select * into head from public.authoring_items where id=target;
  if found then current_rev:=head.current_revision;end if;
  if v_kind='reference' then
   resolved:=authoring_private.reference_catalog(jsonb_build_array(item-'kind'))->0;
   v_title:=coalesce(resolved->>'title','Referência de aula');status:='reference';
   if resolved is null then issues:=issues||'"missing_reference"'::jsonb;
   else v_program_title:=resolved->>'programTitle';next_rev:=(resolved->>'revision')::integer;deps:=jsonb_build_array(resolved);end if;
  else
   v_title:=coalesce(doc->>'title','Documento inválido');v_program:=(item->>'programId')::uuid;
   select c.title into v_program_title from public.courses c where c.id=v_program;
   if not found then issues:=issues||'"invalid_program"'::jsonb;v_program_title:='';end if;
   valid_doc:=true;
   begin
    if v_kind='course' and jsonb_typeof(doc->'modules')='array' then
     -- Validate all module/metadata fields now; references are checked against
     -- both the real catalog and the proposed lessons in a second pass.
     select jsonb_set(doc,'{modules}',coalesce(jsonb_agg(case when jsonb_typeof(m)='object' then m||jsonb_build_object('lessons','[]'::jsonb) else m end),'[]'::jsonb))
     into candidate from jsonb_array_elements(doc->'modules') m;
    else candidate:=doc;end if;
    perform authoring_private.validate_document(v_kind,candidate);
   exception when invalid_parameter_value then issues:=issues||'"invalid_document"'::jsonb;valid_doc:=false;
   end;
   if exists(select 1 from public.episodes e where e.id=target) and current_rev is null then
    issues:=issues||'"legacy_identity"'::jsonb;
    matches:=authoring_private.reference_catalog(jsonb_build_array(jsonb_build_object('id',target)));
   elsif current_rev is not null then
    if head.kind<>v_kind or head.program_id<>v_program then issues:=issues||'"identity_mismatch"'::jsonb;end if;
    if head.owner_id<>auth.uid() and not authoring_private.principal() then issues:=issues||'"ownership"'::jsonb;end if;
    if head.state<>'draft' then issues:=issues||'"not_draft"'::jsonb;end if;
    select r.document into original from public.authoring_revisions r where r.item_id=target and r.revision=current_rev;
    if original=doc then status:='unchanged';next_rev:=current_rev;
    else
     status:='update';next_rev:=current_rev+1;
     if (item->>'expectedRevision')::integer<>current_rev then issues:=issues||'"version_conflict"'::jsonb;end if;
    end if;
    select coalesce(jsonb_agg(k order by k),'[]'::jsonb) into changes from jsonb_object_keys(doc) k where doc->k is distinct from original->k;
    if head.kind='lesson' and (issues?'ownership' or issues?'not_draft') then matches:=authoring_private.reference_catalog(jsonb_build_array(jsonb_build_object('id',target)));end if;
   else
    next_rev:=1;
    if (item->>'expectedRevision')::integer<>0 then issues:=issues||'"missing_identity"'::jsonb;end if;
    if valid_doc then
     with same_title(id,match_title,source,revision,level,state,code,match_program,match_kind) as (
      select i.id,r.document->>'title' v_title,'authored'::text source,i.current_revision revision,r.document->>'level' level,i.state,null::text code,c.title v_program_title,i.kind
      from public.authoring_items i join public.authoring_revisions r on r.item_id=i.id and r.revision=i.current_revision join public.courses c on c.id=i.program_id
      where i.program_id=v_program and i.kind=v_kind and r.document->>'level'=doc->>'level'
      and lower(regexp_replace(btrim(r.document->>'title'),'\s+',' ','g'))=lower(regexp_replace(btrim(v_title),'\s+',' ','g'))
      union all
      select e.id,e.title,'legacy',null,e.level,e.status,e.code,c.title,'lesson'
      from public.episodes e join public.series s on s.id=e.series_id join public.courses c on c.id=s.course_id
      where v_kind='lesson' and s.course_id=v_program and e.level=doc->>'level'
      and lower(regexp_replace(btrim(e.title),'\s+',' ','g'))=lower(regexp_replace(btrim(v_title),'\s+',' ','g'))
     ) select coalesce(jsonb_agg(x.meta order by x.id),'[]'::jsonb) into matches from (
      select s.id,jsonb_build_object('id',s.id,'title',s.match_title,'source',s.source,'revision',s.revision,'level',s.level,'state',s.state,'code',s.code,'programTitle',s.match_program,'kind',s.match_kind) meta
      from same_title s order by s.id limit 5
     ) x;
     if jsonb_array_length(matches)>0 or exists(
      select 1 from jsonb_array_elements(p_bundle->'items') other
      where other->>'kind'=v_kind and (other->>'id')::uuid<>target and (other->>'programId')::uuid=v_program
      and other->'document'->>'level'=doc->>'level'
      and lower(regexp_replace(btrim(other->'document'->>'title'),'\s+',' ','g'))=lower(regexp_replace(btrim(v_title),'\s+',' ','g'))
     ) then issues:=issues||'"duplicate_title"'::jsonb;end if;
    end if;
   end if;
  end if;
  if jsonb_array_length(issues)>0 then status:='blocked';end if;
  rowdata:=jsonb_build_object('index',idx,'id',target,'kind',v_kind,'title',v_title,'programTitle',v_program_title,'status',status,'currentRevision',current_rev,'nextRevision',next_rev,'changes',changes,'issues',issues,'matches',matches,'dependencies',deps);
  rows:=rows||jsonb_build_array(rowdata);
 end loop;
 -- Validate course references without inserting placeholders or touching the old LMS.
 for rowdata in select value from jsonb_array_elements(rows) loop
  if rowdata->>'kind'<>'course' or rowdata->'issues'?'invalid_document' then continue;end if;
  idx:=(rowdata->>'index')::integer;doc:=p_bundle->'items'->idx->'document';issues:=rowdata->'issues';deps:='[]';seen:='{}';
  begin
   for candidate in select value from jsonb_array_elements(doc->'modules') loop
    if jsonb_typeof(candidate->'lessons') is distinct from 'array' then raise exception 'Invalid references' using errcode='22023';end if;
    if jsonb_array_length(candidate->'lessons')>200 then raise exception 'Too many module references' using errcode='22023';end if;
    for ref in select value from jsonb_array_elements(candidate->'lessons') loop
     total_refs:=total_refs+1;
     if total_refs>1000 then raise exception 'Too many import references' using errcode='22023';end if;
     if jsonb_typeof(ref) is distinct from 'object' then raise exception 'Invalid reference' using errcode='22023';end if;
     if exists(select 1 from jsonb_object_keys(ref) k where k not in ('id','revision')) or jsonb_typeof(ref->'id') is distinct from 'string'
     or (ref->>'id')!~*'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     then raise exception 'Invalid reference identity' using errcode='22023';end if;
     ref_id:=(ref->>'id')::uuid;chosen:=null;
     if ref_id=any(seen) then issues:=issues||'"duplicate_reference"'::jsonb;end if;seen:=array_append(seen,ref_id);
     if ref?'revision' and ref->'revision'<>'null'::jsonb then
      if jsonb_typeof(ref->'revision') is distinct from 'number' or (ref->>'revision')!~'^[1-9][0-9]{0,5}$' then raise exception 'Invalid reference revision' using errcode='22023';end if;
      chosen:=(ref->>'revision')::integer;
     end if;
     select value into planned from jsonb_array_elements(rows) r where (r->>'id')::uuid=ref_id and r->>'kind'='lesson';
     if planned->>'status'='blocked' then issues:=issues||'"blocked_dependency"'::jsonb;continue;end if;
     if planned is not null and (chosen is null or chosen=(planned->>'nextRevision')::integer) then
      candidate:=p_bundle->'items'->((planned->>'index')::integer)->'document';
      resolved:=jsonb_build_object('id',ref_id,'title',candidate->>'title','source','authored','revision',(planned->>'nextRevision')::integer,'level',candidate->>'level','state','draft','programTitle',planned->>'programTitle');
     else resolved:=authoring_private.reference_catalog(jsonb_build_array(ref))->0;end if;
     if resolved is null then issues:=issues||'"missing_reference"'::jsonb;else deps:=deps||jsonb_build_array(resolved);end if;
    end loop;
   end loop;
  exception when invalid_parameter_value then issues:=issues||'"invalid_document"'::jsonb;
  end;
  select coalesce(jsonb_agg(distinct x),'[]'::jsonb) into issues from jsonb_array_elements(issues) x;
  rowdata:=rowdata||jsonb_build_object('issues',issues,'dependencies',deps,'status',case when jsonb_array_length(issues)>0 then 'blocked' else rowdata->>'status' end);
  rows:=jsonb_set(rows,array[idx::text],rowdata);
 end loop;
 select jsonb_build_object('create',count(*) filter(where r->>'status'='create'),'update',count(*) filter(where r->>'status'='update'),
  'unchanged',count(*) filter(where r->>'status'='unchanged'),'reference',count(*) filter(where r->>'status'='reference'),'blocked',count(*) filter(where r->>'status'='blocked'))
 into counts from jsonb_array_elements(rows) r;
 token:=md5(jsonb_build_object('actor',auth.uid(),'bundle',p_bundle,'rows',rows)::text);
 return jsonb_build_object('valid',(counts->>'blocked')::integer=0,'token',token,'rows',rows,'counts',counts);
end$$;

create function authoring_private.import_bundle(p_action text,p_bundle jsonb,p_plan text) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare plan jsonb;rowdata jsonb;item jsonb;result jsonb;begin
 if not authoring_private.can_author() then raise exception 'Authoring permission required' using errcode='42501';end if;
 if p_action is null or p_action not in ('preview','commit') then raise exception 'Invalid import action' using errcode='22023';end if;
 plan:=authoring_private.inspect_import(p_bundle,p_action='commit');
 if p_action='preview' then return plan;end if;
 if p_plan is null or length(p_plan)<>32 then raise exception 'Reviewed import plan required' using errcode='22023';end if;
 if p_plan is distinct from plan->>'token' then raise exception 'Import plan changed: review again' using errcode='40001';end if;
 if not (plan->>'valid')::boolean then raise exception 'Import contains blocked items' using errcode='22023';end if;
 -- Exceptions are intentionally not caught here: every write rolls back together.
 for rowdata in select value from jsonb_array_elements(plan->'rows') r
  order by case when r->>'kind'='lesson' then 0 else 1 end,(r->>'id')::uuid loop
  item:=p_bundle->'items'->((rowdata->>'index')::integer);
  if rowdata->>'status'='create' then
   result:=authoring_private.command('create',item-'expectedRevision');
   if result->'created' is distinct from 'true'::jsonb then raise exception 'Import identity changed: review again' using errcode='40001';end if;
  elsif rowdata->>'status'='update' then
   perform authoring_private.command('save',jsonb_build_object('id',item->'id','expectedRevision',item->'expectedRevision','document',item->'document'));
  end if;
 end loop;
 return plan||jsonb_build_object('applied',true);
end$$;

create function public.authoring_import(p_action text,p_bundle jsonb,p_plan text default null) returns jsonb
language sql volatile security invoker set search_path='' as $$select authoring_private.import_bundle(p_action,p_bundle,p_plan)$$;
revoke all on function authoring_private.assert_import_bundle(jsonb),authoring_private.inspect_import(jsonb,boolean),authoring_private.import_bundle(text,jsonb,text) from public,anon,authenticated;
grant execute on function authoring_private.import_bundle(text,jsonb,text) to authenticated;
revoke all on function public.authoring_import(text,jsonb,text) from public,anon;
grant execute on function public.authoring_import(text,jsonb,text) to authenticated;
commit;
