import {BLOCK_LABELS,type AuthoringDocument,type AuthoringBlock,type BlockType,type CourseDocument,type LessonDocument,type JsonValue} from './authoring';
import {BLOCK_DATA_SCHEMAS,emptyBlockValue} from './authoring-blocks';
export type LessonReferenceSummary={id:string;title:string;source:'authored'|'legacy';revision:number|null;level:string;state:string;code?:string;programTitle?:string};
export type DraftHistory={document:AuthoringDocument;undo:AuthoringDocument[];redo:AuthoringDocument[];group:string|null};
export const cloneDocument=<T,>(doc:T):T=>JSON.parse(JSON.stringify(doc));
export const newDraftHistory=(document:AuthoringDocument):DraftHistory=>({document:cloneDocument(document),undo:[],redo:[],group:null});
export function changeDraft(state:DraftHistory,document:AuthoringDocument,group:string|null=null):DraftHistory{
 if(JSON.stringify(state.document)===JSON.stringify(document))return state;
 return {document,undo:group&&state.group===group?state.undo:[...state.undo,state.document].slice(-30),redo:[],group};
}
export function undoDraft(state:DraftHistory):DraftHistory{
 if(!state.undo.length)return state;
 return {document:state.undo[state.undo.length-1],undo:state.undo.slice(0,-1),redo:[state.document,...state.redo].slice(0,30),group:null};
}
export function redoDraft(state:DraftHistory):DraftHistory{
 if(!state.redo.length)return state;
 return {document:state.redo[0],undo:[...state.undo,state.document].slice(-30),redo:state.redo.slice(1),group:null};
}
export function moveItem<T>(items:T[],index:number,delta:number){
 const target=index+delta;if(index<0||target<0||index>=items.length||target>=items.length)return items;
 const next=[...items];[next[index],next[target]]=[next[target],next[index]];return next;
}
export function createAuthoringBlock(type:BlockType,id:string):AuthoringBlock{
 return {id,type,title:BLOCK_LABELS[type],instructions:'',data:emptyBlockValue(BLOCK_DATA_SCHEMAS[type]) as Record<string,JsonValue>};
}
export function removeLessonBlock(doc:LessonDocument,id:string){
 if(doc.blocks.some(b=>b.type==='flashcards'&&typeof b.data.sourceBlockId==='string'&&b.data.sourceBlockId.toLowerCase()===id.toLowerCase()))throw Error('Este vocabulário alimenta um bloco de flashcards. Troque a origem dos cartões antes de removê-lo.');
 return {...doc,blocks:doc.blocks.filter(b=>b.id!==id)};
}
export function addLessonReference(doc:CourseDocument,moduleId:string,ref:{id:string;revision?:number|null}){
 if(doc.modules.some(m=>m.lessons.some(r=>r.id.toLowerCase()===ref.id.toLowerCase())))throw Error('Esta aula já está neste curso. Você pode mudar sua posição sem criar uma cópia.');
 return {...doc,modules:doc.modules.map(m=>m.id===moduleId?{...m,lessons:[...m.lessons,ref]}:m)};
}
export const courseReferences=(doc:CourseDocument)=>doc.modules.flatMap(m=>m.lessons);
