import {isUuid,newAuthoringDocument,validateAuthoringDocument,type AuthoringDocument,type AuthoringRecord,type LessonDocument,type CourseDocument} from './authoring';
import {cloneDocument,type LessonReferenceSummary} from './authoring-editor';
export type AuthoringDemoView='svo'|'applied'|'course'|'readonly';
export type DemoVersion={revision:number;document:AuthoringDocument;createdAt:string};
export type DemoStore=Record<string,DemoVersion[]>;
export const AUTHORING_DEMO_STORAGE_KEY='stark-authoring-editor-demo-v2';
const id=(n:number)=>'00000000-0000-4000-9000-'+String(n).padStart(12,'0');
export const DEMO_IDS={svo:id(1),applied:id(2),course:id(3),owner:id(10),program:id(20)};
const initialTime='2026-12-08T12:00:00Z';
export function authoringDemoSeed():DemoStore{
 let n=100;
 const metadata={title:'Coffee at work · exemplo SVO',description:'Aula fictícia para testar o editor. Nenhum registro real é usado.',level:'A1' as const,template:'svo' as const,objectives:['Apresentar uma rotina de trabalho em inglês.'],minutes:45};
 const svo=newAuthoringDocument('lesson',metadata,()=>id(++n)) as LessonDocument;
 const vocab=svo.blocks.find(b=>b.type==='vocabulary')!;
 vocab.data={items:[{term:'coffee',translation:'café',example:'I grow coffee.'},{term:'work',translation:'trabalhar',example:'I work on a farm.'}]};
 svo.blocks.find(b=>b.type==='flashcards')!.data={sourceBlockId:vocab.id,includeCumulative:true,items:[]};
 svo.blocks.find(b=>b.type==='context')!.data={text:'I work on a farm. I grow coffee. We work together.',examples:[]};
 svo.blocks.find(b=>b.type==='practice_choice')!.data={items:[{question:'Choose the sentence that describes a routine.',options:['I grow coffee.','I growing coffee.'],correctIndex:0,explanation:'Use the present simple to describe a routine.'}]};
 const applied=newAuthoringDocument('lesson',{...metadata,title:'Meet a visitor · exemplo aplicado',template:'applied'},()=>id(++n)) as LessonDocument;
 applied.blocks.find(b=>b.type==='outcome')!.data={situation:'You meet a visitor at a farm.',task:'Introduce yourself and explain one part of your work.',successCriteria:['Say your name and role.','Describe one routine.'],modality:'speaking'};
 applied.blocks.find(b=>b.type==='production')!.data={prompt:'Write a short introduction for a visiting colleague.',allowText:true,allowAudio:true,minimumWords:30,maximumWords:80,rubric:[{criterion:'Clareza',description:'Apresenta o papel e a rotina com clareza.',maxScore:4}]};
 const course=newAuthoringDocument('course',{...metadata,title:'Work and communication · curso fictício',template:'applied',minutes:90},()=>id(++n)) as CourseDocument;
 course.modules=[{id:id(500),title:'Primeiros contatos',description:'Módulo de demonstração do organizador.',lessons:[{id:DEMO_IDS.svo,revision:1}]}];
 return Object.fromEntries([[DEMO_IDS.svo,svo],[DEMO_IDS.applied,applied],[DEMO_IDS.course,course]].map(([key,document])=>[key,[{revision:1,document,createdAt:initialTime}]])) as DemoStore;
}
export function validDemoStore(value:unknown):value is DemoStore{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const entries=Object.entries(value);if(entries.length>64||![DEMO_IDS.svo,DEMO_IDS.applied,DEMO_IDS.course].every(id=>Object.hasOwn(value,id)))return false;
 return entries.every(([id,versions])=>isUuid(id)&&Array.isArray(versions)&&versions.length>0&&versions.length<=20&&versions.every((v,i)=>v&&Number.isInteger(v.revision)&&v.revision>0&&v.revision<=999999&&(i===0||v.revision>versions[i-1].revision)&&!Number.isNaN(Date.parse(v.createdAt))&&v.document&&typeof v.document==='object'&&!Array.isArray(v.document)&&validateAuthoringDocument('modules' in v.document?'course':'lesson',v.document).length===0&&('modules' in v.document)===('modules' in versions[0].document)));
}
export function demoRecord(store:DemoStore,view:AuthoringDemoView,revision?:number,itemIdOverride?:string):AuthoringRecord{
 const itemId=itemIdOverride||(view==='readonly'?DEMO_IDS.svo:DEMO_IDS[view]),versions=store[itemId],version=versions.find(v=>v.revision===revision)||versions[versions.length-1];
 const head=versions[versions.length-1];
 return {id:itemId,kind:'modules' in version.document?'course':'lesson',programId:DEMO_IDS.program,ownerId:DEMO_IDS.owner,state:'draft',currentRevision:head.revision,revision:version.revision,
  document:cloneDocument(version.document),createdAt:version.createdAt,createdBy:DEMO_IDS.owner,canEdit:view!=='readonly'&&version.revision===head.revision,
  history:[...versions].reverse().map(v=>({revision:v.revision,title:v.document.title,createdAt:v.createdAt,createdBy:DEMO_IDS.owner}))};
}
export function saveDemoRecord(store:DemoStore,record:AuthoringRecord,document:AuthoringDocument,now:string){
 if(!record.canEdit)throw {code:'42501'};
 const errors=validateAuthoringDocument(record.kind,document);if(errors.length)throw {code:'22023'};
 if('modules' in document)for(const module of document.modules)for(const ref of module.lessons){
  const versions=store[ref.id];if(!versions||ref.id===DEMO_IDS.applied&&ref.revision!=null||ref.revision!=null&&!versions.some(v=>v.revision===ref.revision))throw {code:'22023'};
 }
 const current=store[record.id]?.at(-1);if(!current||current.revision!==record.currentRevision)throw {code:'40001'};
 if(JSON.stringify(current.document)===JSON.stringify(document))return store;
 return {...store,[record.id]:[...store[record.id],{revision:current.revision+1,document:cloneDocument(document),createdAt:now}].slice(-20)};
}
export function demoReferences(store:DemoStore,refs:{id:string;revision?:number|null}[]):LessonReferenceSummary[]{
 return refs.flatMap(ref=>{
  const versions=store[ref.id];if(!versions)return [];
  const version=ref.revision==null?versions.at(-1):versions.find(v=>v.revision===ref.revision);if(!version||!('blocks' in version.document))return [];
  return [{id:ref.id,title:version.document.title,source:ref.id===DEMO_IDS.applied?'legacy':'authored',revision:ref.id===DEMO_IDS.applied?null:version.revision,level:version.document.level,state:'draft',programTitle:'Acervo fictício'}];
 });
}
