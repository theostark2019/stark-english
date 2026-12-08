import {isUuid,validateAuthoringDocument,type AuthoringDocument,type AuthoringKind,type AuthoringRecord} from './authoring';
import {cloneDocument,type LessonReferenceSummary} from './authoring-editor';
import {authoringDemoSeed,DEMO_IDS} from './authoring-demo';

export const IMPORT_FORMAT='stark-learning.import' as const;
export const IMPORT_MAX_BYTES=786432;
export const IMPORT_MAX_ITEMS=30;
export type ImportDraft={id:string;kind:AuthoringKind;programId:string;expectedRevision:number;document:AuthoringDocument};
export type ImportReference={id:string;kind:'reference';revision?:number|null};
export type ImportItem=ImportDraft|ImportReference;
export type ImportBundle={format:typeof IMPORT_FORMAT;version:1;items:ImportItem[]};
export type ImportStatus='create'|'update'|'unchanged'|'reference'|'blocked';
export type ImportMatch=LessonReferenceSummary&{kind?:AuthoringKind};
export type ImportRow={index:number;id:string;kind:ImportItem['kind'];title:string;programTitle:string;status:ImportStatus;currentRevision:number|null;nextRevision:number|null;changes:string[];issues:string[];matches:ImportMatch[];dependencies:LessonReferenceSummary[]};
export type ImportPlan={valid:boolean;token:string;rows:ImportRow[];counts:Record<ImportStatus,number>;applied?:boolean};
export type ImportSnapshot={programs:{id:string;title:string}[];records:AuthoringRecord[];legacy:(LessonReferenceSummary&{programId:string})[]};
export const IMPORT_STATUS:Record<ImportStatus,string>={create:'Criar rascunho',update:'Salvar nova versão',unchanged:'Sem alteração',reference:'Reaproveitar aula',blocked:'Requer ajuste'};
export const IMPORT_ISSUES:Record<string,string>={
 invalid_document:'O documento contém campos ou exercícios inválidos.',invalid_program:'O programa não foi encontrado.',identity_mismatch:'O ID pertence a outro tipo de conteúdo ou programa.',
 legacy_identity:'Esta aula já existe no acervo anterior. Reaproveite sua referência.',ownership:'Você pode editar apenas os próprios rascunhos. Reaproveite a aula por referência, se necessário.',
 not_draft:'Este conteúdo já saiu do estado de rascunho. Use uma referência à aula existente.',version_conflict:'A versão atual mudou. Exporte o conteúdo atual antes de atualizar.',
 missing_identity:'O ID informado para atualização não existe.',duplicate_title:'Há conteúdo com o mesmo título, nível e programa. Confira e reaproveite a identidade existente.',
 missing_reference:'Uma aula ou versão referenciada não existe.',blocked_dependency:'O curso depende de uma aula deste lote que precisa de ajuste.',duplicate_reference:'A mesma aula aparece mais de uma vez no curso.'
};
const object=(v:unknown):v is Record<string,unknown>=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,allowed:string[],required=allowed)=>Object.keys(v).every(k=>allowed.includes(k))&&required.every(k=>Object.hasOwn(v,k));
const revision=(v:unknown,min=1)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=999999;
export function stableJson(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(stableJson).join(',')+']';
 if(object(value))return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stableJson(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
export function validateImportBundle(value:unknown):string[]{
 if(!object(value)||!keys(value,['format','version','items'])||value.format!==IMPORT_FORMAT||value.version!==1)return ['Use o formato stark-learning.import, versão 1, com a lista items.'];
 if(!Array.isArray(value.items)||!value.items.length||value.items.length>IMPORT_MAX_ITEMS)return ['Importe de 1 a 30 cursos, aulas ou referências por lote.'];
 const errors:string[]=[],ids=new Set<string>();let refs=0;
 for(const [i,item] of value.items.entries()){
  const path='Item '+(i+1)+': ';
  if(!object(item)||!isUuid(item.id)){errors.push(path+'informe um ID UUID válido.');continue;}
  const id=item.id.toLowerCase();if(ids.has(id))errors.push(path+'o mesmo ID aparece duas vezes no lote.');ids.add(id);
  if(item.kind==='reference'){
   if(!keys(item,['id','kind','revision'],['id','kind'])||item.revision!=null&&!revision(item.revision))errors.push(path+'a referência aceita apenas id, kind e revision opcional.');
  }else if((item.kind==='lesson'||item.kind==='course')&&keys(item,['id','kind','programId','expectedRevision','document'])&&isUuid(item.programId)&&revision(item.expectedRevision,0)){
   errors.push(...validateAuthoringDocument(item.kind,item.document).map(e=>path+e));
   if(item.kind==='course'&&object(item.document)&&Array.isArray(item.document.modules))for(const m of item.document.modules)if(object(m)&&Array.isArray(m.lessons))refs+=m.lessons.length;
  }else errors.push(path+'use curso/aula com programa, versão esperada e documento, ou uma referência sem corpo de aula.');
 }
 if(refs>1000)errors.push('O lote pode conter até 1.000 referências de aulas nos módulos.');
 try{if(new TextEncoder().encode(JSON.stringify(value)).length>IMPORT_MAX_BYTES)errors.push('O lote excede 768 KiB. Divida-o em partes menores.');}catch{errors.push('O lote precisa ser um documento JSON válido.');}
 return [...new Set(errors)];
}
export function parseImportText(text:string):{bundle:ImportBundle|null;errors:string[]}{
 if(new TextEncoder().encode(text).length>IMPORT_MAX_BYTES)return {bundle:null,errors:['O arquivo excede 768 KiB. Divida-o em partes menores.']};
 let raw=text.replace(/^\uFEFF/,'').trim();
 const fence=raw.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);if(fence)raw=fence[1];
 let value:unknown;try{value=JSON.parse(raw);}catch{return {bundle:null,errors:['JSON inválido. Confira aspas, vírgulas e o fechamento das chaves. Cole somente o JSON ou um único bloco de código JSON.']};}
 const errors=validateImportBundle(value);return {bundle:errors.length?null:value as ImportBundle,errors};
}
export function exportAuthoringRecord(record:AuthoringRecord):ImportBundle{
 if(record.revision!==record.currentRevision)throw Error('Exporte a versão atual para preparar uma atualização.');
 return {format:IMPORT_FORMAT,version:1,items:[{id:record.id,kind:record.kind,programId:record.programId,expectedRevision:record.currentRevision,document:cloneDocument(record.document)}]};
}
export function newImportExample(template:'svo'|'applied',programId:string,nextId:()=>string):ImportBundle{
 const seed=authoringDemoSeed(),original=seed[template==='svo'?DEMO_IDS.svo:DEMO_IDS.applied][0].document;
 const replacements=new Map<string,string>();
 function reidentify(v:unknown):unknown{
  if(typeof v==='string'&&isUuid(v)){if(!replacements.has(v))replacements.set(v,nextId());return replacements.get(v);}
  if(Array.isArray(v))return v.map(reidentify);
  if(object(v))return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,reidentify(x)]));return v;
 }
 const document=reidentify(original) as AuthoringDocument;
 document.title=template==='svo'?'Coffee break · exemplo de importação':'Welcoming a visitor · exemplo de importação';
 document.description='Exemplo fictício. Edite o conteúdo antes de usar com alunos.';
 const lessonId=nextId(),courseId=nextId();
 return {format:IMPORT_FORMAT,version:1,items:[
  {id:courseId,kind:'course',programId,expectedRevision:0,document:{schemaVersion:1,title:template==='svo'?'English at work · exemplo de importação':'Communication at work · exemplo de importação',description:document.description,level:document.level,template,objectives:[...document.objectives],minutes:document.minutes,modules:[{id:nextId(),title:'Primeiros passos',description:'Percurso de exemplo.',lessons:[{id:lessonId}]}]}},
  {id:lessonId,kind:'lesson',programId,expectedRevision:0,document}
 ]};
}
export function reuseImportReference(bundle:ImportBundle,oldId:string,match:ImportMatch):ImportBundle{
 if(match.kind==='course')return {...bundle,items:bundle.items.map(item=>item.id.toLowerCase()===oldId.toLowerCase()&&item.kind==='course'?{...item,id:match.id,expectedRevision:match.revision||0}:item)};
 const same=(a:string,b:string)=>a.toLowerCase()===b.toLowerCase();
 const items=bundle.items.filter(item=>!same(item.id,oldId)).map(item=>{
  if(item.kind!=='course'||!('modules' in item.document))return cloneDocument(item);
  return {...item,document:{...item.document,modules:item.document.modules.map(m=>({...m,lessons:m.lessons.map(ref=>same(ref.id,oldId)?{id:match.id,...(match.source==='authored'&&match.revision!=null?{revision:match.revision}:{})}:ref)}))}};
 });
 if(!items.some(item=>same(item.id,match.id)))items.push({id:match.id,kind:'reference',...(match.source==='authored'&&match.revision!=null?{revision:match.revision}:{})});
 return {...bundle,items};
}
export function summarizeImport(rows:ImportRow[],token=''):ImportPlan{
 const counts={create:0,update:0,unchanged:0,reference:0,blocked:0};for(const row of rows)counts[row.status]++;
 return {valid:counts.blocked===0,token,rows,counts};
}
const normalizedTitle=(title:string)=>title.trim().replace(/\s+/g,' ').toLowerCase();
/** Used by the isolated demonstration; the real database independently checks every rule. */
export function inspectImportSnapshot(bundle:ImportBundle,snapshot:ImportSnapshot):ImportPlan{
 const errors=validateImportBundle(bundle);if(errors.length)throw {code:'22023',message:errors.join(' ')};
 const find=(id:string)=>snapshot.records.find(r=>r.id.toLowerCase()===id.toLowerCase());
 const metadata=(r:AuthoringRecord,chosen?:number|null):LessonReferenceSummary|null=>{
  if(r.kind!=='lesson'||chosen!=null&&chosen!==r.revision)return null;
  return {id:r.id,title:r.document.title,source:'authored',revision:r.revision,level:r.document.level,state:r.state,programTitle:snapshot.programs.find(p=>p.id===r.programId)?.title};
 };
 const resolve=(id:string,chosen?:number|null)=>{const r=chosen==null?find(id):snapshot.records.find(x=>x.id.toLowerCase()===id.toLowerCase()&&x.revision===chosen);return r?metadata(r,chosen):chosen==null?snapshot.legacy.find(r=>r.id.toLowerCase()===id.toLowerCase())||null:null;};
 const rows:ImportRow[]=bundle.items.map((item,index)=>{
  const r=find(item.id),legacy=snapshot.legacy.find(x=>x.id.toLowerCase()===item.id.toLowerCase());
  const row:ImportRow={index,id:item.id.toLowerCase(),kind:item.kind,title:item.kind==='reference'?'Referência de aula':item.document.title,programTitle:'',status:'create',currentRevision:r?.currentRevision??null,nextRevision:null,changes:[],issues:[],matches:[],dependencies:[]};
  if(item.kind==='reference'){
   const ref=resolve(item.id,item.revision);row.status='reference';if(ref){row.title=ref.title;row.programTitle=ref.programTitle||'';row.nextRevision=ref.revision;row.dependencies=[ref];}else row.issues.push('missing_reference');
  }else{
   const program=snapshot.programs.find(p=>p.id.toLowerCase()===item.programId.toLowerCase());row.programTitle=program?.title||'';if(!program)row.issues.push('invalid_program');
   if(legacy){row.issues.push('legacy_identity');row.matches=[legacy];}
   else if(r){
    if(r.kind!==item.kind||r.programId.toLowerCase()!==item.programId.toLowerCase())row.issues.push('identity_mismatch');
    if(r.state!=='draft')row.issues.push('not_draft');
    if(!r.canEdit)row.issues.push('ownership');
    const same=stableJson(r.document)===stableJson(item.document);
    row.status=same?'unchanged':'update';row.nextRevision=same?r.currentRevision:r.currentRevision+1;
    if(!same&&item.expectedRevision!==r.currentRevision)row.issues.push('version_conflict');
    if(r.kind==='lesson'&&(row.issues.includes('ownership')||row.issues.includes('not_draft'))){const m=metadata(r);if(m)row.matches=[m];}
    row.changes=Object.keys(item.document).filter(key=>stableJson(item.document[key as keyof AuthoringDocument])!==stableJson(r.document[key as keyof AuthoringDocument]));
   }else{
    row.nextRevision=1;if(item.expectedRevision!==0)row.issues.push('missing_identity');
    row.matches=[...snapshot.records.filter(x=>x.revision===x.currentRevision&&x.kind===item.kind&&x.programId.toLowerCase()===item.programId.toLowerCase()&&x.document.level===item.document.level&&normalizedTitle(x.document.title)===normalizedTitle(item.document.title)).map(x=>({...metadata(x),id:x.id,title:x.document.title,source:'authored' as const,revision:x.revision,level:x.document.level,state:x.state,programTitle:row.programTitle,kind:x.kind})),
     ...(item.kind==='lesson'?snapshot.legacy.filter(x=>x.programId.toLowerCase()===item.programId.toLowerCase()&&x.level===item.document.level&&normalizedTitle(x.title)===normalizedTitle(item.document.title)):[])].slice(0,5);
    if(row.matches.length)row.issues.push('duplicate_title');
    // Also block equal identities-by-title created twice within one new batch.
    if(bundle.items.some((x,j)=>j!==index&&x.kind===item.kind&&x.programId.toLowerCase()===item.programId.toLowerCase()&&x.document.level===item.document.level&&normalizedTitle(x.document.title)===normalizedTitle(item.document.title)))row.issues.push('duplicate_title');
   }
  }
  if(row.issues.length)row.status='blocked';return row;
 });
 for(const row of rows){
  const item=bundle.items[row.index];if(item.kind!=='course'||!('modules' in item.document))continue;
  for(const ref of item.document.modules.flatMap(m=>m.lessons)){
   const existing=resolve(ref.id,ref.revision),planned=rows.find(r=>r.id.toLowerCase()===ref.id.toLowerCase()&&r.kind==='lesson');
   if(planned?.status==='blocked'){row.issues.push('blocked_dependency');continue;}
   if(planned&&(ref.revision==null||ref.revision===planned.nextRevision)){
    const doc=(bundle.items[planned.index] as ImportDraft).document;
    row.dependencies.push({id:planned.id,title:doc.title,source:'authored',revision:planned.nextRevision,level:doc.level,state:'draft',programTitle:planned.programTitle});
   }else if(existing)row.dependencies.push(existing);else row.issues.push('missing_reference');
  }
  if(row.issues.length)row.status='blocked';row.issues=[...new Set(row.issues)];
 }
 return summarizeImport(rows);
}
