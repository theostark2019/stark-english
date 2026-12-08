import {validateBlockData} from './authoring-blocks';
export const AUTHORING_SCHEMA_VERSION=1 as const;
export const AUTHORING_LEVELS=['A1','A2','B1','B1+','B2','B2+','C1','C2'] as const;
export const AUTHORING_TEMPLATES={svo:'SVO · prática estruturada',applied:'Aplicado · comunicação e transferência',custom:'Personalizado'} as const;
export type AuthoringTemplate=keyof typeof AUTHORING_TEMPLATES;
export type AuthoringKind='course'|'lesson';
export type CatalogKind=AuthoringKind|'existing';
export const BLOCK_LABELS={vocabulary:'Vocabulário',flashcards:'Flashcards',context:'Exemplos em contexto',translation:'Tradução',
 substitution:'Substitution',grammar:'Gramática em uso',chunks:'Chunks',practice_choice:'Prática · escolha',practice_gap:'Prática · lacunas',dictation:'Dictation',
 outcome:'Objetivo comunicativo',reading:'Leitura e contexto',language_notice:'Observe a língua',rehearsal:'Ensaio guiado',production:'Produção própria',transfer:'Transferência',feedback:'Feedback e melhoria'} as const;
export type BlockType=keyof typeof BLOCK_LABELS;
export type JsonValue=null|boolean|number|string|JsonValue[]|{[key:string]:JsonValue};
export type AuthoringBlock={id:string;type:BlockType;title:string;instructions:string;data:Record<string,JsonValue>};
export type AuthoringLessonRef={id:string;revision?:number|null};
export type AuthoringModule={id:string;title:string;description:string;lessons:AuthoringLessonRef[]};
type BaseDocument={schemaVersion:1;title:string;description:string;level:typeof AUTHORING_LEVELS[number];template:AuthoringTemplate;objectives:string[];minutes:number};
export type CourseDocument=BaseDocument&{modules:AuthoringModule[]};
export type LessonDocument=BaseDocument&{blocks:AuthoringBlock[]};
export type AuthoringDocument=CourseDocument|LessonDocument;
export type AuthoringAccess={canAuthor:boolean;manageAccess:boolean;canReview:boolean;canPublish:boolean};
export type AuthoringItem={id:string;kind:CatalogKind;title:string;level:string;template:AuthoringTemplate|null;state:string;revision:number|null;ownerId?:string;ownerLabel:string|null;programId:string;programTitle:string;updatedAt:string;code?:string};
export type AuthoringStaff={id:string;label:string;hierarchy:string;canAuthor:boolean;canReview:boolean;canPublish:boolean};
export type AuthoringCatalog={access:AuthoringAccess;items:AuthoringItem[];total:number;offset:number;limit:number;counts:{courses:number;lessons:number;existing:number};programs:{id:string;title:string;slug:string}[];staff?:AuthoringStaff[]};
export type AuthoringRecord={id:string;kind:AuthoringKind;programId:string;ownerId:string;state:string;currentRevision:number;revision:number;document:AuthoringDocument;createdAt:string;createdBy:string;canEdit:boolean;history:{revision:number;title:string;createdAt:string;createdBy:string}[]};
export const isUuid=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const object=(v:unknown):v is Record<string,unknown>=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
const exactKeys=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).every(k=>keys.includes(k))&&keys.every(k=>k in v);
const baseKeys=['schemaVersion','title','description','level','template','objectives','minutes'];
function jsonSafe(value:unknown,depth=0):boolean{
 if(depth>16)return false;
 if(value===null||typeof value==='string'||typeof value==='boolean')return true;
 if(typeof value==='number')return Number.isFinite(value);
 if(Array.isArray(value))return value.length<=1000&&value.every(v=>jsonSafe(v,depth+1));
 return object(value)&&Object.keys(value).length<=200&&Object.entries(value).every(([key,v])=>!['__proto__','prototype','constructor'].includes(key)&&jsonSafe(v,depth+1));
}
export function validateAuthoringDocument(kind:AuthoringKind,value:unknown):string[]{
 const errors:string[]=[];
 if(!object(value))return ['O documento precisa ser um objeto estruturado.'];
 if(!jsonSafe(value)||new TextEncoder().encode(JSON.stringify(value)).length>262144)return ['O documento excede os limites de tamanho ou estrutura.'];
 if(!exactKeys(value,[...baseKeys,kind==='course'?'modules':'blocks']))errors.push('O documento contém campos ausentes ou não reconhecidos.');
 if(value.schemaVersion!==1)errors.push('Versão do formato não reconhecida.');
 if(!text(value.title,2,150))errors.push('Informe um título entre 2 e 150 caracteres.');
 if(!text(value.description,0,10000))errors.push('A descrição deve ter até 10.000 caracteres.');
 if(!AUTHORING_LEVELS.includes(value.level as typeof AUTHORING_LEVELS[number]))errors.push('Selecione um nível CEFR válido.');
 if(!Object.keys(AUTHORING_TEMPLATES).includes(String(value.template)))errors.push('Selecione um modelo válido.');
 if(!Number.isInteger(value.minutes)||Number(value.minutes)<(kind==='course'?0:1)||Number(value.minutes)>(kind==='course'?60000:600))errors.push('A duração está fora dos limites permitidos.');
 if(!Array.isArray(value.objectives)||value.objectives.length>20||value.objectives.some(v=>!text(v,2,600)))errors.push('Informe até 20 objetivos, com 2 a 600 caracteres cada.');
 if(kind==='lesson'){
  if(!Array.isArray(value.blocks)||value.blocks.length>40)return [...errors,'A aula pode ter até 40 blocos.'];
  const ids=new Set<string>();
  for(const b of value.blocks){
   if(!object(b)||!exactKeys(b,['id','type','title','instructions','data'])||!isUuid(b.id)||!Object.keys(BLOCK_LABELS).includes(String(b.type))||!text(b.title,2,100)||!text(b.instructions,0,5000)||!object(b.data)||new TextEncoder().encode(JSON.stringify(b.data)).length>65536){errors.push('Há um bloco com formato inválido.');continue;}
   if(ids.has(b.id.toLowerCase()))errors.push('Um bloco foi incluído mais de uma vez.');ids.add(b.id.toLowerCase());
   errors.push(...validateBlockData(b as AuthoringBlock,value.blocks as AuthoringBlock[]));
  }
 }else{
  if(!Array.isArray(value.modules)||value.modules.length>100)return [...errors,'O curso pode ter até 100 módulos.'];
  const ids=new Set<string>(),moduleIds=new Set<string>();
  for(const m of value.modules){
   if(!object(m)||!exactKeys(m,['id','title','description','lessons'])||!isUuid(m.id)||!text(m.title,2,150)||!text(m.description,0,5000)||!Array.isArray(m.lessons)||m.lessons.length>200){errors.push('Há um módulo com formato inválido.');continue;}
   if(moduleIds.has(m.id.toLowerCase()))errors.push('Um módulo foi incluído mais de uma vez.');moduleIds.add(m.id.toLowerCase());
   for(const ref of m.lessons){
    if(!object(ref)||!isUuid(ref.id)||Object.keys(ref).some(k=>!['id','revision'].includes(k))||ref.revision!=null&&(!Number.isInteger(ref.revision)||Number(ref.revision)<1||Number(ref.revision)>999999)){errors.push('Há uma referência de aula inválida.');continue;}
    if(ids.has(ref.id.toLowerCase()))errors.push('Uma aula foi incluída mais de uma vez neste curso.');ids.add(ref.id.toLowerCase());
   }
  }
  if(ids.size>1000)errors.push('O curso pode referenciar até 1.000 aulas.');
 }
 return [...new Set(errors)];
}
const SVO_BLOCKS:BlockType[]=['vocabulary','flashcards','context','translation','substitution','grammar','chunks','practice_choice','practice_gap','dictation'];
const APPLIED_BLOCKS:BlockType[]=['outcome','reading','vocabulary','language_notice','rehearsal','production','transfer','feedback'];
export function newAuthoringDocument(kind:AuthoringKind,metadata:Omit<BaseDocument,'schemaVersion'>,nextId:()=>string):AuthoringDocument{
 const base={...metadata,schemaVersion:1 as const};
 if(kind==='course')return {...base,modules:[]};
 const types=metadata.template==='svo'?SVO_BLOCKS:metadata.template==='applied'?APPLIED_BLOCKS:[];
 return {...base,blocks:types.map(type=>({id:nextId(),type,title:BLOCK_LABELS[type],instructions:'',data:{}}))};
}
export function authoringError(error:{code?:string;message?:string}|null){
 if(error?.code==='40001')return 'Outra versão foi salva. Recarregue o documento antes de tentar novamente.';
 if(error?.code==='42501')return 'Seu perfil não tem permissão para esta alteração. Peça ao Principal para conferir seu acesso.';
 if(error?.code==='23505')return 'Esta identidade já existe. Abra o registro existente para continuar.';
 if(error?.code==='22023'||error?.code==='22P02')return 'Os dados enviados não são válidos. Confira os campos e tente novamente.';
 return 'Não foi possível salvar. Seus campos foram preservados; tente novamente.';
}
