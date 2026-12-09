-- Reuse the original management Kanban with the existing private person identities.
alter table public.beta_people add column board_status text;
alter table public.beta_people add constraint management_status_check check(board_status is null or board_status=any(array['Lead','Contact','Interview','Onboarding','Aguardando Turma','Student','Guardian','Paliativo','NEEDS SORTING','GRAVEYARD','Network','Partner','ON AIR','Sem status']));
create table public.management_board_orders(
 view_key text not null check(view_key in ('people','students','sales')),field_key text not null check(field_key in ('status','cefr','group','stage')),
 bucket text not null check(length(bucket) between 1 and 500),person_ids uuid[] not null default '{}',updated_by uuid not null references public.profiles(id),updated_at timestamptz not null default now(),
 primary key(view_key,field_key,bucket),check(cardinality(person_ids)<=10000)
);
create index management_board_orders_actor_idx on public.management_board_orders(updated_by);
alter table public.management_board_orders enable row level security;
revoke all on public.management_board_orders from public,anon,authenticated;
grant select on public.management_board_orders to authenticated;
create policy management_order_principal_read on public.management_board_orders for select to authenticated using((select beta_private.principal()));
create function beta_private.management_member(p public.beta_people,p_field text,p_bucket text) returns boolean language sql stable set search_path='' as $$
 select case p_field when 'status' then coalesce(p.board_status,nullif(p.source_status,''),'Sem status')=p_bucket
 when 'cefr' then case when jsonb_typeof(p.fields->'CEFR')='array' then case when jsonb_array_length(p.fields->'CEFR')>0 then (p.fields->'CEFR')?p_bucket else p_bucket='Sem nível' end else p_bucket='Sem nível' end
 when 'group' then coalesce(nullif(p.fields->>'Group',''),'Sem turma')=p_bucket
 when 'stage' then exists(select 1 from public.beta_opportunities o where o.person_id=p.id and o.stage=case p_bucket when 'Novo lead' then 'new' when 'Contato feito' then 'contacted' when 'Qualificado' then 'qualified' when 'Diagnóstico / aula teste' then 'diagnosis' when 'Proposta enviada' then 'proposal' when 'Negociação' then 'negotiation' when 'Matrícula pendente' then 'pending' when 'Ganho' then 'won' when 'Perdido' then 'lost' when 'Nutrição' then 'nurture' end)
 else false end
$$;
revoke all on function beta_private.management_member(public.beta_people,text,text) from public,anon,authenticated;
create function beta_private.management_snapshot() returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;begin
 if not beta_private.principal() then raise exception 'Principal necessário' using errcode='42501';end if;
 result:=beta_private.workspace('read','{}');
 if (select count(*) from public.beta_people)>10000 then raise exception 'A base exige paginação por coluna' using errcode='54000';end if;
 return result||jsonb_build_object('people',coalesce((select jsonb_agg(to_jsonb(x)) from (select p.*,r.linked_student_id,r.assigned_teacher_id,c.title course_title,nullif(t.full_name,'') teacher_name,o.id opportunity_id,o.stage,o.waiting_for_group,o.next_action,o.next_action_at,o.revision lead_revision,o.program_id,o.offer_id,o.lost_reason,o.note,o.enrollment_id
 from public.beta_people p left join public.notion_student_registry r on r.id=p.registry_id left join public.courses c on c.id=r.assigned_course_id left join public.profiles t on t.id=r.assigned_teacher_id left join public.beta_opportunities o on o.person_id=p.id order by lower(p.full_name),p.id)x),'[]'),
 'orders',coalesce((select jsonb_object_agg(view_key||':'||field_key||':'||bucket,to_jsonb(person_ids)) from public.management_board_orders),'{}'));
end $$;
revoke all on function beta_private.management_snapshot() from public,anon,authenticated;
create function beta_private.management_action(p_action text,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare person public.beta_people;opp public.beta_opportunities;target uuid;before_id uuid;expected integer;v_view text;v_field text;v_bucket text;origin text;levels text[];saved_order uuid[];ids uuid[];position integer;code text;result jsonb;record jsonb;is_student boolean;program uuid;v_fields jsonb;is_new boolean;
begin
 if not beta_private.principal() then raise exception 'Principal necessário' using errcode='42501';end if;
 perform authoring_private.request_object(p_data,array['id','expectedRevision','expectedLeadRevision','view','field','from','to','beforeId','name','email','phone','level','program','goal','group','isStudent','stage','offerId','reason','nextAction','nextDate','source','owner']);
 if octet_length(p_data::text)>20000 then raise exception 'Dados extensos' using errcode='22023';end if;
 if p_action='read' then return beta_private.management_snapshot();end if;
 target:=nullif(p_data->>'id','')::uuid;expected:=coalesce((p_data->>'expectedRevision')::integer,0);
 if p_action in ('person_save','lead_create') then
  if target is null then target:=gen_random_uuid();end if;
  select * into person from public.beta_people where id=target for update;
  is_new:=not found;
  is_student:=case when p_action='lead_create' then false when found then person.category='student' else coalesce((p_data->>'isStudent')::boolean,true) end;
  perform beta_private.workspace('save_person',jsonb_build_object('id',target,'expectedRevision',expected,'name',p_data->>'name','email',coalesce(p_data->>'email',''),'phone',coalesce(p_data->>'phone',''),'category',case when is_student then 'student' when person.category is not null then person.category else 'lead' end));
  if coalesce(p_data->>'level','')<>'' then
   select array_agg(btrim(x)) into levels from unnest(string_to_array(p_data->>'level',',')) x;
   if not levels<@array['A1','A2','B1','B1+','B2','B2+','C1','C2','?'] then raise exception 'Nível inválido' using errcode='22023';end if;
  else levels:='{}';end if;
  if length(coalesce(p_data->>'goal',''))>1000 or length(coalesce(p_data->>'group',''))>500 then raise exception 'Campos extensos' using errcode='22023';end if;
  select id into program from public.courses where title=p_data->>'program';if program is null then raise exception 'Programa inválido' using errcode='22023';end if;
  v_fields:=jsonb_build_object('Programa de interesse',p_data->>'program','CEFR',to_jsonb(levels),'Objetivos',case when coalesce(p_data->>'goal','')='' then '[]'::jsonb else jsonb_build_array(p_data->>'goal') end);
  if p_data?'group' then v_fields:=v_fields||jsonb_build_object('Group',p_data->>'group');end if;
  update public.beta_people set fields=public.beta_people.fields||v_fields,board_status=case when is_new then case when is_student then 'Student' else 'Lead' end else board_status end where id=target;
  update public.notion_student_registry r set academic_fields=r.academic_fields||v_fields,updated_at=now() from public.beta_people p where p.id=target and r.id=p.registry_id;
  if p_action='lead_create' then
   if nullif(p_data->>'offerId','') is not null and not exists(select 1 from public.authoring_offers where id=(p_data->>'offerId')::uuid and active) then raise exception 'Oferta inválida' using errcode='22023';end if;
   update public.beta_people set fields=fields||jsonb_build_object('Campanha',coalesce(p_data->>'source',''),'Responsável',coalesce(p_data->>'owner','')) where id=target;
   update public.beta_opportunities set offer_id=nullif(p_data->>'offerId','')::uuid,program_id=program,next_action=left(coalesce(p_data->>'nextAction',''),1000),next_action_at=nullif(p_data->>'nextDate','')::timestamptz,note=left(coalesce(p_data->>'source',''),5000) where person_id=target;end if;
 elsif p_action='lead_move' then
  select * into opp from public.beta_opportunities where id=target for update;if not found then raise exception 'Oportunidade não encontrada' using errcode='22023';end if;
  if opp.revision<>coalesce((p_data->>'expectedLeadRevision')::integer,0) then raise exception 'Conflito' using errcode='40001';end if;
  perform beta_private.workspace('save_lead',jsonb_build_object('id',opp.person_id,'expectedRevision',opp.revision,'stage',p_data->>'stage','waitingForGroup',opp.waiting_for_group,'programId',opp.program_id,'offerId',coalesce(nullif(p_data->>'offerId','')::uuid,opp.offer_id),'nextAction',coalesce(p_data->>'nextAction',opp.next_action),'nextActionAt',case when p_data?'nextDate' then nullif(p_data->>'nextDate','')::timestamptz else opp.next_action_at end,'lostReason',coalesce(p_data->>'reason',opp.lost_reason),'note',opp.note));
 if p_data->>'stage'='won' then update public.beta_people set board_status='Student' where id=opp.person_id;end if;
 elsif p_action='card_move' then
  select * into person from public.beta_people where id=target for update;if not found then raise exception 'Pessoa não encontrada' using errcode='22023';end if;
  if person.revision<>expected then raise exception 'Conflito' using errcode='40001';end if;
  v_view:=p_data->>'view';v_field:=p_data->>'field';v_bucket:=p_data->>'to';origin:=p_data->>'from';before_id:=nullif(p_data->>'beforeId','')::uuid;
  if v_view is null or v_view not in ('people','students','sales') or v_field is null or v_field not in ('status','cefr','group','stage') or origin is null or v_bucket is null or length(btrim(v_bucket)) not between 1 and 500 or not beta_private.management_member(person,v_field,origin) then raise exception 'Movimento inválido' using errcode='22023';end if;
  if v_view='students' and coalesce(person.board_status,person.source_status)<>'Student' then raise exception 'Aluno fora da visão' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtext('management-kanban:'||v_view||':'||v_field));
  if v_field='status' then
   if not v_bucket=any(array['Lead','Contact','Interview','Onboarding','Aguardando Turma','Student','Guardian','Paliativo','NEEDS SORTING','GRAVEYARD','Network','Partner','ON AIR','Sem status']) then raise exception 'Status inválido' using errcode='22023';end if;
   update public.beta_people set board_status=v_bucket,category=beta_private.category(v_bucket) where id=target;
  elsif v_field='cefr' then
   if not v_bucket=any(array['A1','A2','B1','B1+','B2','B2+','C1','C2','?','Sem nível']) then raise exception 'CEFR inválido' using errcode='22023';end if;
   select coalesce(array_agg(x),array[]::text[]) into levels from jsonb_array_elements_text(case when jsonb_typeof(person.fields->'CEFR')='array' then person.fields->'CEFR' else '[]'::jsonb end) x where x<>origin;
   if v_bucket<>'Sem nível' and not v_bucket=any(levels) then levels:=array_append(levels,v_bucket);end if;
   update public.beta_people set fields=jsonb_set(fields,'{CEFR}',to_jsonb(levels)) where id=target;
  elsif v_field='group' then update public.beta_people set fields=jsonb_set(fields,'{Group}',to_jsonb(case when v_bucket='Sem turma' then '' else v_bucket end)) where id=target;
  else
   code:=case v_bucket when 'Novo lead' then 'new' when 'Contato feito' then 'contacted' when 'Qualificado' then 'qualified' when 'Diagnóstico / aula teste' then 'diagnosis' when 'Proposta enviada' then 'proposal' when 'Negociação' then 'negotiation' when 'Matrícula pendente' then 'pending' when 'Nutrição' then 'nurture' end;
   if code is null then raise exception 'Abra a oportunidade para concluir a venda ou informar a perda' using errcode='22023';end if;
   select * into opp from public.beta_opportunities where person_id=target for update;if not found or opp.revision<>coalesce((p_data->>'expectedLeadRevision')::integer,0) then raise exception 'Conflito' using errcode='40001';end if;
   perform beta_private.workspace('save_lead',jsonb_build_object('id',target,'expectedRevision',opp.revision,'stage',code,'waitingForGroup',opp.waiting_for_group,'programId',opp.program_id,'offerId',opp.offer_id,'nextAction',opp.next_action,'nextActionAt',opp.next_action_at,'lostReason',opp.lost_reason,'note',opp.note));
  end if;
  update public.beta_people set revision=revision+1,updated_at=now() where id=target;
  if v_field in ('cefr','group') then update public.notion_student_registry r set academic_fields=r.academic_fields||jsonb_build_object('CEFR',p.fields->'CEFR','Group',coalesce(p.fields->'Group','""'::jsonb)),updated_at=now() from public.beta_people p where p.id=target and r.id=p.registry_id;end if;
  select o.person_ids into saved_order from public.management_board_orders o where o.view_key=v_view and o.field_key=v_field and o.bucket=v_bucket;
  select coalesce(array_agg(p.id order by coalesce(array_position(saved_order,p.id),100000),lower(p.full_name),p.id),array[]::uuid[]) into ids from public.beta_people p where p.id<>target and beta_private.management_member(p,v_field,v_bucket) and (v_view<>'students' or coalesce(p.board_status,p.source_status)='Student') and (v_view<>'sales' or exists(select 1 from public.beta_opportunities where person_id=p.id));
  if before_id is not null and not before_id=any(ids) then raise exception 'Posição inválida' using errcode='40001';end if;
  position:=coalesce(array_position(ids,before_id),cardinality(ids)+1);ids:=ids[1:position-1]||array[target]||ids[position:cardinality(ids)];
  insert into public.management_board_orders(view_key,field_key,bucket,person_ids,updated_by) values(v_view,v_field,v_bucket,ids,auth.uid()) on conflict(view_key,field_key,bucket) do update set person_ids=excluded.person_ids,updated_by=excluded.updated_by,updated_at=now();
  insert into public.beta_events(person_id,actor_id,action,details) values(target,auth.uid(),'board_move',jsonb_build_object('view',v_view,'field',v_field,'from',origin,'to',v_bucket,'beforeId',before_id));
 else raise exception 'Ação desconhecida' using errcode='22023';end if;
 return beta_private.management_snapshot();
end $$;
revoke all on function beta_private.management_action(text,jsonb) from public,anon,authenticated;
grant execute on function beta_private.management_action(text,jsonb) to authenticated;
create function public.management_workspace(p_action text,p_data jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select beta_private.management_action(p_action,p_data)$$;
revoke all on function public.management_workspace(text,jsonb) from public,anon,authenticated;
grant execute on function public.management_workspace(text,jsonb) to authenticated;
