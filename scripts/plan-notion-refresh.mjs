import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

// Administrative, offline reconciliation. Input/output files contain private data.
const managed=['CEFR','Group','Education','Occupation','Objetivos','Interesses','Action','Curso solicitado','Compromisso','Turno','Campanha','SDR','Historico','Observacoes','Experiência com inglês','Rotina de estudos','Objetivo, prazo e investimento','Guardian','Student','Dupla','Recover','Onboarded','Sales status','Adopted Strategy','Target','Trigger','Cidade','Estado','Indicacao','Created time','Revisar nome','E-mail a revisar','Telefone a revisar'];
const academic=['CEFR','Group','Education','Occupation','Objetivos','Interesses','Compromisso','Turno','Dupla','Rotina de estudos','Experiência com inglês','Curso solicitado'];
const contact=['Guardian','Student','Cidade','Estado','Indicacao','Observacoes'];
const stages={Lead:'new',Contact:'contacted',Interview:'diagnosis',Onboarding:'pending','Aguardando Turma':'qualified',Paliativo:'nurture'};
const programs={'Stark English':'stark-english',AgroEnglish:'agroenglish','Stark English para Empresas':'business-english'};
export function sourceId(url){const u=new URL(url);if(u.protocol!=='https:'||!['notion.com','app.notion.com','www.notion.so','notion.so','www.notion.com'].includes(u.hostname))throw Error('Invalid Notion source');const id=u.pathname.replaceAll('-','').match(/([a-f0-9]{32})$/i)?.[1]?.toLowerCase();if(!id)throw Error('Missing Notion identity');return id;}
const absentText=v=>typeof v==='string'&&['','0','-','—','?','n/a','null'].includes(v.trim().toLowerCase());
const present=v=>v!==undefined&&v!==null&&!absentText(v)&&v!==false&&(!Array.isArray(v)||v.length>0);
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function property(v){if(typeof v==='string'){const s=v.trim();if(s==='__YES__')return true;if(s==='__NO__')return false;if(s.startsWith('[')){try{const a=JSON.parse(s);if(Array.isArray(a))return a;}catch{/* Preserve free text. */}}return s;}return v;}
export function normalizeNotion(row,previous){const id=sourceId(row.url),rawName=String(row['Nome Completo']||'').trim();const fields={};for(const k of managed){const v=property(row[k]);if(present(v))fields[k]=v;}if(rawName.length<2||rawName.length>300){fields['Revisar nome']=previous?.fields?.['Revisar nome']||true;}const name=rawName.length>=2&&rawName.length<=300?rawName:previous?.name||`Cadastro a revisar · ${id.slice(-8)}`;let email=absentText(row.Email)?'':String(row.Email||'').trim().toLowerCase(),phone=absentText(row.Contact)?'':String(row.Contact||'').trim();if(email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)){fields['E-mail a revisar']=String(row.Email).trim();email=previous?.email||'';}if(phone.length>100){fields['Telefone a revisar']=phone;phone=previous?.phone||'';}return {url:row.url,name,status:absentText(row.Status)?'':String(row.Status||'').trim(),email,phone,fields};}
function comparable(v){if(v===null||v===undefined||absentText(v))return null;v=property(v);if(Array.isArray(v))return v.length?v.map(comparable):null;if(typeof v==='string'&&/^https:\/\/(?:(?:app|www)\.)?notion\.(?:com|so)\//.test(v)){try{return 'notion:'+sourceId(v);}catch{/* Preserve malformed legacy references. */}}return v;}
function category(s){return s==='Student'?'student':s in stages?'lead':({Guardian:'guardian',Partner:'partner',Network:'network',GRAVEYARD:'archived'}[s]||'review');}
/** Three-way comparison: only source-owned unchanged values are replaced. */
export function reconcile(before,current,incoming){if(equal(comparable(current),comparable(incoming)))return {value:current,change:false};if(equal(comparable(current),comparable(before))||before===undefined&&!present(current))return {value:incoming,change:true};if(equal(comparable(incoming),comparable(before)))return {value:current,change:false,preserved:true};return {value:current,change:false,conflict:true};}
export function planRefresh({source,baseline,database,programs:courseRows=[],actorId}){
 if(!/^[a-f0-9-]{36}$/i.test(actorId))throw Error('Principal identity required');
 const old=new Map(baseline.map(r=>[sourceId(r.url),r]));if(old.size!==baseline.length)throw Error('Duplicate baseline identity');
 const people=new Map(database.people.filter(p=>p.source_page_id).map(p=>[p.source_page_id.replaceAll('-',''),p]));
 const registry=new Map(database.registry.map(r=>[r.id,r])),opportunities=new Map(database.opportunities.map(o=>[o.person_id,o]));
 const normalized=source.map(r=>normalizeNotion(r,old.get(sourceId(r.url)))).sort((a,b)=>sourceId(a.url).localeCompare(sourceId(b.url)));if(new Set(normalized.map(r=>sourceId(r.url))).size!==source.length)throw Error('Duplicate source identity');
 const result={actorId,sourceRows:source.length,people:[],registry:[],opportunities:[],conflicts:[],preserved:[],nameReview:[],missingFromSource:[],sourceSnapshot:normalized};
 const courseId=(r)=>courseRows.find(c=>c.slug===programs[r.fields['Curso solicitado']])?.id||null;
 function merge(container,key,base,incoming,id,section){const decision=reconcile(base,container[key],incoming);if(decision.change){if(decision.value===undefined)delete container[key];else container[key]=decision.value;}if(decision.conflict)result.conflicts.push({id,section,field:key});if(decision.preserved)result.preserved.push({id,section,field:key});}
 for(const incoming of normalized){const id=sourceId(incoming.url),p=people.get(id),base=old.get(id);if(!p||!base)throw Error('Import new identities before refreshing: '+id);
  if(incoming.fields['Revisar nome'])result.nameReview.push(p.id);
  const after=structuredClone(p);for(const [key,sourceKey] of [['full_name','name'],['email','email'],['phone','phone'],['source_status','status']])merge(after,key,base[sourceKey],incoming[sourceKey],p.id,'person');
  for(const key of managed)merge(after.fields,key,base.fields[key],incoming.fields[key],p.id,'person.fields');
  if(!p.board_status)merge(after,'category',category(base.status),category(incoming.status),p.id,'person');
  const r=registry.get(p.registry_id);if(r){const next=structuredClone(r);merge(next,'full_name',base.name,incoming.name,p.id,'registry');merge(next,'source_status',base.status,incoming.status,p.id,'registry');
   for(const key of academic)merge(next.academic_fields,key,base.fields[key],incoming.fields[key],p.id,'registry.academic');
   merge(next.contact_fields,'Email',base.email,incoming.email,p.id,'registry.contact');merge(next.contact_fields,'Contact',base.phone,incoming.phone,p.id,'registry.contact');
   for(const key of contact)merge(next.contact_fields,key,base.fields[key],incoming.fields[key],p.id,'registry.contact');
   if(!equal(next,r))result.registry.push({before:r,after:next,personId:p.id});
  }
  const o=opportunities.get(p.id);if(o){const next=structuredClone(o);merge(next,'next_action',String(base.fields.Action||'').slice(0,1000),String(incoming.fields.Action||'').slice(0,1000),p.id,'opportunity');
   if(stages[incoming.status]&&stages[base.status]&&!o.enrollment_id){merge(next,'stage',stages[base.status],stages[incoming.status],p.id,'opportunity');merge(next,'waiting_for_group',base.status==='Aguardando Turma',incoming.status==='Aguardando Turma',p.id,'opportunity');}
   if(courseRows.length)merge(next,'program_id',courseId(base),courseId(incoming),p.id,'opportunity');
   if(!equal(next,o))result.opportunities.push({before:o,after:next,personId:p.id});
  }
  if(!equal(after,p)||result.registry.some(r=>r.personId===p.id)||result.opportunities.some(o=>o.personId===p.id))result.people.push({before:p,after});
 }
 const seen=new Set(normalized.map(r=>sourceId(r.url)));result.missingFromSource=database.people.filter(p=>p.source_page_id&&!seen.has(p.source_page_id.replaceAll('-',''))).map(p=>p.id);
 result.fingerprint=createHash('sha256').update(JSON.stringify(canonical(normalized))).digest('hex');return result;
}
export function refreshSummary(p){return {sourceRows:p.sourceRows,peopleUpdated:p.people.length,studentFilesUpdated:p.registry.length,opportunitiesUpdated:p.opportunities.length,conflicts:p.conflicts.length,localValuesPreserved:p.preserved.length,nameReview:p.nameReview.length,absentSourceRecordsPreserved:p.missingFromSource.length,fingerprint:p.fingerprint};}
export function refreshSql(plan){const literal=JSON.stringify(plan).replaceAll("'","''");return `begin;
set local standard_conforming_strings=on;
set local lock_timeout='5s';
select pg_advisory_xact_lock(hashtext('stark:notion-people-refresh'));
do $refresh$
declare payload jsonb:='${literal}'::jsonb; item jsonb; person public.beta_people; reg public.notion_student_registry; opp public.beta_opportunities; actor uuid; batch uuid;
begin
 actor:=(payload->>'actorId')::uuid;
 if not exists(select 1 from public.staff_profiles s join auth.users u on u.id=s.user_id where s.user_id=actor and s.active and s.hierarchy='Principal' and u.email_confirmed_at is not null) then raise exception 'Verified Principal required' using errcode='42501';end if;
 -- Lock and validate every before-image before writing anything.
 for item in select value from jsonb_array_elements(payload->'people') loop
  select * into person from public.beta_people where id=(item->'before'->>'id')::uuid for update;
  if not found or to_jsonb(person) is distinct from item->'before' then raise exception 'Person changed since preview' using errcode='40001';end if;
 end loop;
 for item in select value from jsonb_array_elements(payload->'registry') loop
  select * into reg from public.notion_student_registry where id=(item->'before'->>'id')::uuid for update;
  if not found or to_jsonb(reg) is distinct from item->'before' then raise exception 'Student file changed since preview' using errcode='40001';end if;
 end loop;
 for item in select value from jsonb_array_elements(payload->'opportunities') loop
  select * into opp from public.beta_opportunities where id=(item->'before'->>'id')::uuid for update;
  if not found or to_jsonb(opp) is distinct from item->'before' then raise exception 'Opportunity changed since preview' using errcode='40001';end if;
 end loop;
 if jsonb_array_length(payload->'people')+jsonb_array_length(payload->'registry')+jsonb_array_length(payload->'opportunities')=0 then return;end if;
 insert into public.beta_import_batches(source,source_hash,actor_id,source_count,inserted_count) values('Notion People · atualização','refresh:'||(payload->>'fingerprint'),actor,(payload->>'sourceRows')::integer,0) on conflict(source_hash) do update set source=excluded.source returning id into batch;
 for item in select value from jsonb_array_elements(payload->'people') loop
  update public.beta_people set full_name=item->'after'->>'full_name',email=item->'after'->>'email',phone=item->'after'->>'phone',source_status=item->'after'->>'source_status',category=item->'after'->>'category',fields=item->'after'->'fields',revision=revision+1,updated_at=now() where id=(item->'before'->>'id')::uuid;
  insert into public.beta_events(person_id,actor_id,action,details) values((item->'before'->>'id')::uuid,actor,'notion_refresh_person',jsonb_build_object('batch',batch,'before',item->'before','afterRevision',(item->'before'->>'revision')::integer+1));
 end loop;
 for item in select value from jsonb_array_elements(payload->'registry') loop
  update public.notion_student_registry set full_name=item->'after'->>'full_name',source_status=item->'after'->>'source_status',academic_fields=item->'after'->'academic_fields',contact_fields=item->'after'->'contact_fields',updated_at=now() where id=(item->'before'->>'id')::uuid;
  insert into public.beta_events(person_id,actor_id,action,details) values((item->>'personId')::uuid,actor,'notion_refresh_student_file',jsonb_build_object('batch',batch,'before',item->'before'));
 end loop;
 for item in select value from jsonb_array_elements(payload->'opportunities') loop
  update public.beta_opportunities set next_action=item->'after'->>'next_action',stage=item->'after'->>'stage',waiting_for_group=(item->'after'->>'waiting_for_group')::boolean,program_id=nullif(item->'after'->>'program_id','')::uuid,revision=revision+1,updated_at=now() where id=(item->'before'->>'id')::uuid;
  insert into public.beta_events(person_id,actor_id,action,details) values((item->>'personId')::uuid,actor,'notion_refresh_opportunity',jsonb_build_object('batch',batch,'before',item->'before'));
 end loop;
 insert into public.beta_events(actor_id,action,details) values(actor,'notion_refresh_batch',jsonb_build_object('batch',batch,'sourceRows',payload->'sourceRows','sourceSnapshot',payload->'sourceSnapshot','conflicts',payload->'conflicts','preserved',payload->'preserved','nameReview',payload->'nameReview','absentSourceRecordsPreserved',payload->'missingFromSource'));
end $refresh$;
commit;
select jsonb_build_object('peopleUpdated',${plan.people.length},'studentFilesUpdated',${plan.registry.length},'opportunitiesUpdated',${plan.opportunities.length},'conflicts',${plan.conflicts.length}) result;
`;}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=Object.fromEntries(process.argv.slice(2).reduce((a,v,i,all)=>i%2?a:[...a,[v.replace(/^--/,''),all[i+1]]],[]));
 for(const key of ['source','baseline','database','actor','output'])if(!args[key])throw Error('Required: --source --baseline --database --actor --output');
 const root=fileURLToPath(new URL('../',import.meta.url)),output=resolve(args.output);
 if(output===root.slice(0,-1)||output.startsWith(root))throw Error('Private output must be outside the Git repository');
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const plan=planRefresh({source:read(args.source),baseline:read(args.baseline),database:read(args.database),programs:args.programs?read(args.programs):[],actorId:args.actor});
 for(const [suffix,body] of [['.plan.json',JSON.stringify(plan)],['.sql',refreshSql(plan)],['.baseline.json',JSON.stringify(plan.sourceSnapshot)]]){fs.writeFileSync(output+suffix,body,{mode:0o600});fs.chmodSync(output+suffix,0o600);}console.log(JSON.stringify(refreshSummary(plan)));
}
