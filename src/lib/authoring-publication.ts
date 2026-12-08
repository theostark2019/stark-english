import {BLOCK_LABELS,validateAuthoringDocument,type AuthoringDocument,type AuthoringBlock,type LessonDocument,type JsonValue} from './authoring';
import {blockArray,blockObject,blockText} from './authoring-blocks';
export const PUBLICATION_CATEGORIES={series:'Série',film:'Filme',short:'Short',interview:'Entrevista'} as const;
export type PublicationCategory=keyof typeof PUBLICATION_CATEGORIES;
export type PublishRule={text?:string[];array?:string[];rows?:Record<string,string[]>};
export const BLOCK_PUBLISH_RULES:Record<AuthoringBlock['type'],PublishRule>={
 vocabulary:{rows:{items:['term','translation','example']}},flashcards:{},context:{},
 translation:{rows:{items:['prompt','model']}},substitution:{text:['model']},grammar:{text:['explanation'],rows:{examples:['text']}},
 chunks:{rows:{items:['text','meaning']}},practice_choice:{rows:{items:['question']}},practice_gap:{rows:{items:['prompt','answer']}},
 dictation:{rows:{items:['text','audioUrl']}},outcome:{text:['situation','task'],array:['successCriteria']},reading:{text:['text']},
 language_notice:{text:['explanation'],rows:{examples:['text','focus']}},rehearsal:{text:['model'],rows:{prompts:['prompt']}},
 production:{text:['prompt'],rows:{rubric:['criterion','description']}},transfer:{text:['prompt'],rows:{rubric:['criterion','description']}},feedback:{}
};
const has=(v:unknown)=>Boolean(blockText(v).trim());
export function publicationProblems(kind:'lesson'|'course',doc:AuthoringDocument):string[]{
 const errors=validateAuthoringDocument(kind,doc);if(errors.length)return errors;
 if(!doc.objectives.length)errors.push('Defina pelo menos um objetivo de aprendizagem.');
 if(doc.minutes<1)errors.push('Informe uma duração maior que zero.');
 if('modules' in doc){
  if(!doc.modules.length||doc.modules.some(m=>!m.lessons.length))errors.push('Cada módulo publicado precisa ter pelo menos uma aula.');
 }else{
  if(!doc.blocks.length)errors.push('A aula precisa ter blocos de aprendizagem.');
  const required=doc.template==='svo'?['vocabulary','flashcards','context','translation','substitution','grammar','chunks','practice_choice','practice_gap','dictation']:doc.template==='applied'?['outcome','reading','vocabulary','language_notice','rehearsal','production','transfer','feedback']:[];
  for(const type of required)if(!doc.blocks.some(b=>b.type===type))errors.push('Inclua o bloco '+BLOCK_LABELS[type as AuthoringBlock['type']]+'.');
  let criteria=0;
  for(const block of doc.blocks){
   const d=block.data,rule=BLOCK_PUBLISH_RULES[block.type],items=blockArray(d.items).filter(blockObject),needs:string[]=[];
   for(const key of rule.text||[])if(!has(d[key]))needs.push('preencha '+key);
   for(const key of rule.array||[])if(!blockArray(d[key]).length)needs.push('adicione '+key);
   for(const [key,fields] of Object.entries(rule.rows||{})){const rows=blockArray(d[key]);if(!rows.length||rows.some(r=>!blockObject(r)||fields.some(k=>!has(r[k]))))needs.push('complete '+key);}
   if(block.type==='flashcards'){
    const source=doc.blocks.find(b=>b.id===d.sourceBlockId&&b.type==='vocabulary');
    if(!source&&!items.some(r=>has(r.front)&&has(r.back)))needs.push('vincule um vocabulário ou prepare cartões próprios');
   }
   if(block.type==='context'&&!has(d.text)&&!blockArray(d.examples).some(r=>blockObject(r)&&has(r.text)))needs.push('adicione contexto ou exemplos');
   if(block.type==='substitution'&&!blockArray(d.prompts).length&&!blockArray(d.subjects).length)needs.push('prepare as substituições');
   if(block.type==='practice_choice'&&items.some(r=>blockArray(r.options).length<2||blockArray(r.options).some(v=>!has(v))||typeof r.correctIndex!=='number'))needs.push('complete alternativas e gabaritos');
   if(block.type==='practice_gap'&&items.some(r=>!/__+/.test(blockText(r.prompt))))needs.push('marque a lacuna com ___');
   if(block.type==='dictation'&&doc.template==='svo'&&items.length<5)needs.push('prepare pelo menos cinco frases com áudio');
   if(block.type==='feedback'&&!has(d.reflectionPrompt)&&!blockArray(d.questions).some(has))needs.push('prepare a reflexão final');
   if(block.type==='production'||block.type==='transfer'||block.type==='feedback')criteria+=blockArray(d.rubric).length;
   if(needs.length)errors.push(block.title+': '+needs.join('; ')+'.');
  }
  if(criteria>40)errors.push('Use até 40 critérios de avaliação por aula.');
 }
 return errors;
}
export type BlockAnswer={completed?:boolean;values?:string[];choices?:number[];ratings?:number[];text?:string};
export type PlayerAnswers=Record<string,BlockAnswer>;
export function playerResponseProblems(doc:LessonDocument,answers:PlayerAnswers,audioBlockIds:string[]=[]):string[]{
 const errors:string[]=[];
 for(const b of doc.blocks){
  const a=answers[b.id]||{},d=b.data,items=blockArray(d.items),values=a.values||[];let ready=true;
  switch(b.type){
   case 'translation':case 'practice_gap':case 'dictation':ready=values.length===items.length&&values.every(has);break;
   case 'substitution':case 'rehearsal':ready=values.filter(has).length>=Math.max(Number(d.minimumResponses)||2,blockArray(d.prompts).length);break;
   case 'practice_choice':ready=a.choices?.length===items.length&&items.every((row,i)=>blockObject(row)&&Number.isInteger(a.choices?.[i])&&Number(a.choices?.[i])>=0&&Number(a.choices?.[i])<blockArray(row.options).length);break;
   case 'reading':ready=a.completed===true&&values.length>=blockArray(d.questions).length&&values.slice(0,blockArray(d.questions).length).every(has);break;
   case 'production':case 'transfer':{
    const words=(a.text||'').trim().split(/\s+/).filter(Boolean).length;
    const textReady=d.allowText!==false&&has(a.text)&&words>=Number(d.minimumWords||1)&&(!Number(d.maximumWords)||words<=Number(d.maximumWords));
    ready=textReady||d.allowAudio===true&&audioBlockIds.includes(b.id);break;
   }
   case 'feedback':ready=has(a.text)||values.length>=blockArray(d.questions).length&&blockArray(d.questions).length>0&&values.every(has);break;
   default:ready=a.completed===true;
  }
  if(!ready)errors.push('Conclua '+b.title+'.');
 }
 return errors;
}
export function assessmentCriteria(doc:LessonDocument){
 const criteria=doc.blocks.flatMap(b=>['production','transfer','feedback'].includes(b.type)?blockArray(b.data.rubric).filter(blockObject).map((r,i)=>({key:b.id+':'+i,label:b.title+' · '+blockText(r.criterion),maximum:Number(r.maxScore)||4,scale:Array.from({length:(Number(r.maxScore)||4)+1},(_,n)=>n)})):[]);
 return criteria.length?criteria:[{key:'task',label:'Realização da tarefa',maximum:4,scale:[0,1,2,3,4]},{key:'communication',label:'Clareza da comunicação',maximum:4,scale:[0,1,2,3,4]},{key:'language',label:'Uso da língua',maximum:4,scale:[0,1,2,3,4]}];
}
export type WorkflowInfo={state:string;revision:number;canAuthor:boolean;canReview:boolean;canPublish:boolean;problems:string[];publishedRevision:number|null;events:{action:string;revision:number;note:string;at:string;actor:string}[]};
export type PublishedLessonRef={id:string;revision:number|null;moduleId:string;position:number;title:string;level:string;source:'authored'|'legacy';code?:string};
export type PublishedCourse={id:string;revision:number;programId:string;programSlug:string;title:string;description:string;level:string;minutes:number;category:PublicationCategory;coverUrl:string;owned:boolean;lessonCount?:number;document?:AuthoringDocument;lessons?:PublishedLessonRef[]};
export type PlayerContext={id:string;revision:number;document:LessonDocument;programSlug:string;staff:boolean;canStudy:boolean;courseId:string|null;courseRevision:number|null;assignment:{id:string;dueAt:string|null}|null;attempt:{id:string;status:string;studentId:string}|null;answers:PlayerAnswers;files:{id:string;activity_key:string;storage_path:string;mime_type:string;bytes:number}[];reviews:{feedback:string;outcome:string;created_at:string;rubric_scores:Record<string,number>}[];cumulative:{term:string;translation:string;example?:string;audioUrl?:string;imageUrl?:string}[]};
export const safeAnswerValue=(value:unknown):value is Record<string,JsonValue>=>blockObject(value);
