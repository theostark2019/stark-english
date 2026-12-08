import type {AuthoringBlock,JsonValue,LessonDocument} from './authoring';

export type FieldRule={type:'string'|'url'|'boolean'|'integer'|'enum'|'reference'|'array'|'object';label?:string;multiline?:boolean;
 maxLength?:number;min?:number;max?:number;nullable?:boolean;choices?:string[];choiceLabels?:string[];fields?:Record<string,FieldRule>;item?:FieldRule;maxItems?:number;addLabel?:string;default?:JsonValue;ui?:'answer'};
const string=(label:string,maxLength=2000,multiline=false):FieldRule=>({type:'string',label,maxLength,multiline});
const url=(label:string):FieldRule=>({type:'url',label,maxLength:2000});
const integer=(label:string,min:number,max:number,extra:Partial<FieldRule>={}):FieldRule=>({type:'integer',label,min,max,...extra});
const object=(fields:Record<string,FieldRule>):FieldRule=>({type:'object',fields});
const lines=(label:string,maxItems=50,maxLength=1000):FieldRule=>({type:'array',label,maxItems,item:string('Linha',maxLength),multiline:true});
const rows=(label:string,addLabel:string,fields:Record<string,FieldRule>,maxItems=100):FieldRule=>({type:'array',label,addLabel,maxItems,item:object(fields)});
const rubric=rows('Rubrica de avaliação','Adicionar critério',{criterion:string('Critério',150),description:string('O que demonstra este critério?',2000,true),maxScore:integer('Pontuação máxima',1,100,{default:4})},20);
const production={prompt:string('Proposta da atividade',10000,true),context:string('Contexto de aplicação',5000,true),
 minimumWords:integer('Mínimo de palavras',0,2000),maximumWords:integer('Máximo de palavras · 0 para deixar aberto',0,5000),
 allowText:{type:'boolean',label:'Permitir resposta em texto',default:true} as FieldRule,allowAudio:{type:'boolean',label:'Permitir resposta em áudio'} as FieldRule,
 minimumAudioSeconds:integer('Duração mínima do áudio, em segundos',0,3600),checklist:lines('Apoios para a produção, um por linha',30),modelAnswer:string('Modelo para comparação',10000,true),rubric};

// The same declarative contract drives form fields, browser validation and the
// SQL validator embedded in the versioned migration. Every property is optional
// while a lesson is a draft; provided values must have the correct shape.
export const BLOCK_DATA_SCHEMAS:Record<string,FieldRule>={
 vocabulary:object({items:rows('Vocabulário','Adicionar termo',{term:string('Termo em inglês',200),translation:string('Significado em português',500),example:string('Exemplo em contexto',2000,true),audioUrl:url('Áudio do termo · HTTPS'),imageUrl:url('Imagem do termo · HTTPS')},200)}),
 flashcards:object({sourceBlockId:{type:'reference',label:'Vocabulário de origem'},includeCumulative:{type:'boolean',label:'Incluir revisão do vocabulário acumulado',default:true},items:rows('Cartões próprios','Adicionar cartão',{front:string('Frente',1000),back:string('Verso',1000),example:string('Exemplo',2000,true),audioUrl:url('Áudio · HTTPS'),imageUrl:url('Imagem · HTTPS')},200)}),
 context:object({text:string('Contexto da aula',10000,true),audioUrl:url('Áudio do contexto · HTTPS'),imageUrl:url('Imagem de apoio · HTTPS'),examples:rows('Exemplos','Adicionar exemplo',{text:string('Exemplo em inglês',2000,true),translation:string('Tradução de apoio',2000,true),audioUrl:url('Áudio do exemplo · HTTPS')})}),
 translation:object({items:rows('Traduções','Adicionar tradução',{prompt:string('Frase para traduzir',3000,true),model:string('Modelo de resposta',3000,true),alternatives:lines('Outras respostas aceitas, uma por linha',20,3000)})}),
 substitution:object({model:string('Frase modelo',3000,true),subjects:lines('Sujeitos, um por linha',50,300),verbs:lines('Verbos, um por linha',50,300),objects:lines('Complementos, um por linha',50,500),minimumResponses:integer('Produções solicitadas',1,20,{default:2}),prompts:rows('Propostas de substituição','Adicionar proposta',{prompt:string('Instrução',3000,true),model:string('Exemplo de resposta',3000,true)},50)}),
 grammar:object({explanation:string('Explicação da gramática em uso',10000,true),imageUrl:url('Imagem de apoio · HTTPS'),examples:rows('Exemplos de uso','Adicionar exemplo',{text:string('Exemplo em inglês',2000,true),translation:string('Tradução ou observação',2000,true)})}),
 chunks:object({items:rows('Chunks','Adicionar chunk',{text:string('Expressão em inglês',1000),meaning:string('Significado ou uso',2000,true),audioUrl:url('Áudio · HTTPS')})}),
 practice_choice:object({items:rows('Questões de escolha','Adicionar questão',{question:string('Enunciado',3000,true),options:lines('Alternativas, uma por linha',8,1000),correctIndex:integer('Resposta correta',0,7,{nullable:true,default:null,ui:'answer'}),explanation:string('Explicação do gabarito',3000,true)})}),
 practice_gap:object({items:rows('Questões de lacuna','Adicionar lacuna',{prompt:string('Enunciado · use ___ para a lacuna',3000,true),answer:string('Resposta esperada',1000),alternatives:lines('Outras respostas aceitas, uma por linha',20,1000),hint:string('Dica',1000),explanation:string('Explicação do gabarito',3000,true)})}),
 dictation:object({items:rows('Frases do dictation','Adicionar frase',{text:string('Transcrição esperada',3000,true),audioUrl:url('Gravação da frase · HTTPS'),hint:string('Dica',1000),accepted:lines('Outras transcrições aceitas, uma por linha',20,3000)},30)}),
 outcome:object({situation:string('Situação comunicativa',5000,true),task:string('O que o aluno deve conseguir fazer?',5000,true),successCriteria:lines('Evidências de sucesso, uma por linha',30),modality:{type:'enum',label:'Modalidade',choices:['speaking','writing','interaction','reading','listening','mixed'],choiceLabels:['Fala','Escrita','Interação','Leitura','Escuta','Mista']}}),
 reading:object({text:string('Texto da leitura',20000,true),level:{type:'enum',label:'Nível desta leitura',choices:['A1','A2','B1','B1+','B2','B2+','C1','C2']},audioUrl:url('Narração da leitura · HTTPS'),imageUrl:url('Imagem de apoio · HTTPS'),caption:string('Legenda da imagem',500),questions:rows('Perguntas de compreensão','Adicionar pergunta',{question:string('Pergunta',3000,true),modelAnswer:string('Modelo de resposta',3000,true)},50)}),
 language_notice:object({explanation:string('O que observar na língua?',10000,true),examples:rows('Exemplos para observar','Adicionar exemplo',{text:string('Exemplo',2000,true),focus:string('Elemento em destaque',500),explanation:string('Observação',3000,true)})}),
 rehearsal:object({model:string('Modelo de execução',10000,true),steps:lines('Passos do ensaio, um por linha',30,2000),minimumResponses:integer('Produções solicitadas',1,20,{default:2}),prompts:rows('Prática guiada','Adicionar proposta',{prompt:string('Proposta',3000,true),model:string('Modelo de resposta',3000,true)},50)}),
 production:object(production),transfer:object(production),
 feedback:object({guidance:string('Orientação para feedback e melhoria',10000,true),questions:lines('Perguntas para reflexão, uma por linha',30,2000),reflectionPrompt:string('Proposta de reflexão',5000,true),rubric})
};
export const blockObject=(v:unknown):v is Record<string,JsonValue>=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
export const blockText=(v:unknown)=>typeof v==='string'?v:'';
export const blockArray=(v:unknown):JsonValue[]=>Array.isArray(v)?v:[];
export function validMediaUrl(value:string){
 if(value==='')return true;
 return value.length<=2000&&/^https:\/\/[A-Za-z0-9][A-Za-z0-9.-]*(?::[0-9]{1,5})?(?:[/?#][^\s]*)?$/.test(value);
}
export function validateBlockValue(value:unknown,rule:FieldRule,path='Conteúdo',depth=0):string[]{
 if(depth>12)return [path+': estrutura muito profunda.'];
 if(value===null&&rule.nullable)return [];
 if(rule.type==='object'){
  if(!blockObject(value))return [path+': use campos estruturados.'];
  const fields=rule.fields||{},errors=Object.keys(value).filter(key=>!Object.hasOwn(fields,key)).map(key=>path+': campo não reconhecido ('+key+').');
  for(const [key,child] of Object.entries(value))if(Object.hasOwn(fields,key))errors.push(...validateBlockValue(child,fields[key],path+' · '+(fields[key].label||key),depth+1));
  return errors;
 }
 if(rule.type==='array'){
  if(!Array.isArray(value)||value.length>(rule.maxItems||100))return [path+': quantidade de itens inválida.'];
  return value.flatMap((v,i)=>validateBlockValue(v,rule.item!,path+' '+(i+1),depth+1));
 }
 if(rule.type==='boolean')return typeof value==='boolean'?[]:[path+': marque sim ou não.'];
 if(rule.type==='integer')return typeof value==='number'&&Number.isInteger(value)&&value>=(rule.min??0)&&value<=(rule.max??100)?[]:[path+': número inteiro fora do limite.'];
 if(rule.type==='enum')return typeof value==='string'&&rule.choices?.includes(value)?[]:[path+': escolha uma opção válida.'];
 if(rule.type==='reference')return typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)?[]:[path+': escolha um vocabulário válido.'];
 if(typeof value!=='string'||value.length>(rule.maxLength||2000))return [path+': texto fora do limite.'];
 return rule.type==='url'&&!validMediaUrl(value)?[path+': informe um endereço HTTPS sem credenciais.']:[];
}
export function validateBlockData(block:AuthoringBlock,blocks:AuthoringBlock[]):string[]{
 const rule=BLOCK_DATA_SCHEMAS[block.type];if(!rule)return ['Tipo de bloco não reconhecido.'];
 const errors=validateBlockValue(block.data,rule,block.title);
 if(errors.length)return errors;
 const data=block.data;
 if(block.type==='flashcards'&&data.sourceBlockId&&!blocks.some(b=>b&&typeof b.id==='string'&&b.id.toLowerCase()===String(data.sourceBlockId).toLowerCase()&&b.type==='vocabulary'))errors.push(block.title+': o vocabulário de origem não existe nesta aula.');
 if(block.type==='practice_choice')for(const value of blockArray(data.items)){
  const row=value as Record<string,JsonValue>,options=blockArray(row.options);
  if(row.correctIndex!=null&&(typeof row.correctIndex!=='number'||row.correctIndex>=options.length))errors.push(block.title+': a resposta correta não corresponde a uma alternativa.');
  const nonempty=options.map(v=>blockText(v).trim()).filter(Boolean);
  if(new Set(nonempty).size!==nonempty.length)errors.push(block.title+': há alternativas repetidas na mesma questão.');
 }
 if(block.type==='production'||block.type==='transfer'){
  if(Number(data.maximumWords)>0&&Number(data.minimumWords)>Number(data.maximumWords))errors.push(block.title+': o mínimo de palavras supera o máximo.');
  if(data.allowText===false&&data.allowAudio===false)errors.push(block.title+': habilite texto ou áudio para a produção.');
 }
 return errors;
}
export function emptyBlockValue(rule:FieldRule):JsonValue{
 if(rule.default!==undefined)return JSON.parse(JSON.stringify(rule.default));
 if(rule.nullable)return null;
 if(rule.type==='object')return Object.fromEntries(Object.entries(rule.fields||{}).filter(([,r])=>r.type!=='reference'&&r.type!=='enum').map(([key,r])=>[key,emptyBlockValue(r)]));
 if(rule.type==='array')return [];
 if(rule.type==='boolean')return false;
 if(rule.type==='integer')return rule.min??0;
 return '';
}
export function blockValidationSchemas(){
 const project=(rule:FieldRule):Record<string,unknown>=>{
  const result:Record<string,unknown>={type:rule.type};
  for(const key of ['maxLength','min','max','nullable','choices','maxItems'] as const)if(rule[key]!==undefined)result[key]=rule[key];
  if(rule.fields)result.fields=Object.fromEntries(Object.entries(rule.fields).map(([key,child])=>[key,project(child)]));
  if(rule.item)result.item=project(rule.item);return result;
 };
 return Object.fromEntries(Object.entries(BLOCK_DATA_SCHEMAS).map(([key,rule])=>[key,project(rule)]));
}
export function replaceChoiceOptions(row:Record<string,JsonValue>,options:string[]){
 const previous=typeof row.correctIndex==='number'?blockText(blockArray(row.options)[row.correctIndex]):'';
 const found=previous?options.indexOf(previous):-1;
 return {...row,options,correctIndex:found<0?null:found};
}
export function blockPreparation(block:AuthoringBlock,lesson:LessonDocument):string[]{
 const d=block.data,items=blockArray(d.items).filter(blockObject),has=(v:unknown)=>Boolean(blockText(v).trim());
 const every=(fields:string[])=>items.length>0&&items.every(row=>fields.every(k=>has(row[k])));
 let ready=false;
 switch(block.type){
  case 'vocabulary':ready=every(['term','translation']);break;
  case 'flashcards':ready=Boolean(d.sourceBlockId&&lesson.blocks.some(b=>b.id.toLowerCase()===String(d.sourceBlockId).toLowerCase()&&b.type==='vocabulary'&&blockArray(b.data.items).some(v=>blockObject(v)&&has(v.term)&&has(v.translation))))||every(['front','back']);break;
  case 'context':ready=has(d.text)||blockArray(d.examples).some(v=>blockObject(v)&&has(v.text));break;
  case 'translation':ready=every(['prompt','model']);break;
  case 'substitution':ready=has(d.model)&&(blockArray(d.prompts).length>0||blockArray(d.subjects).length>0);break;
  case 'grammar':ready=has(d.explanation)&&blockArray(d.examples).length>0;break;
  case 'chunks':ready=every(['text','meaning']);break;
  case 'practice_choice':ready=every(['question'])&&items.every(row=>blockArray(row.options).length>=2&&blockArray(row.options).every(has)&&typeof row.correctIndex==='number'&&row.correctIndex<blockArray(row.options).length);break;
  case 'practice_gap':ready=every(['prompt','answer'])&&items.every(row=>/_{2,}/.test(blockText(row.prompt)));break;
  case 'dictation':ready=every(['text','audioUrl']);break;
  case 'outcome':ready=has(d.task)&&has(d.situation)&&blockArray(d.successCriteria).length>0;break;
  case 'reading':ready=has(d.text);break;
  case 'language_notice':ready=has(d.explanation)&&blockArray(d.examples).length>0;break;
  case 'rehearsal':ready=has(d.model)&&blockArray(d.prompts).length>0;break;
  case 'production':case 'transfer':ready=has(d.prompt)&&blockArray(d.rubric).some(v=>blockObject(v)&&has(v.criterion));break;
  case 'feedback':ready=blockArray(d.questions).length>0||has(d.reflectionPrompt);break;
 }
 return ready?[]:['Preencha os elementos principais deste bloco.'];
}
