import checklist from '@/data/agro02-checklist.json';
export type AgroLevel='A1'|'A2'|'B1'|'B2';
export const AGRO_LEVELS:AgroLevel[]=['A1','A2','B1','B2'];
export const AGRO_SERIES:Record<AgroLevel,{title:string;description:string;icon:string}>={
 A1:{title:'Meet the farm',description:'Introduce yourself, describe your world and take part in everyday farm life.',icon:'🌱'},
 A2:{title:'Make things happen',description:'Explain routines, compare choices and solve everyday work problems.',icon:'🚜'},
 B1:{title:'Work with confidence',description:'Connect evidence, explain decisions and contribute to your team.',icon:'🌾'},
 B2:{title:'Lead the conversation',description:'Assess proposals, negotiate precisely and bring people to an informed decision.',icon:'🌍'}
};
export type AgroEpisode=typeof checklist[number]&{level:AgroLevel;model:string;words:{en:string;pt:string}[];translation:string;translationExample:string;chunks:string[];minutes:number};
export type AgroEpisodeMetadata=typeof checklist[number]&{level:AgroLevel;minutes:number};
export const AGRO_EPISODES:AgroEpisodeMetadata[]=checklist.map(r=>({...r,level:r.level as AgroLevel,
 minutes:r.level==='A1'?30:r.level==='A2'?40:r.level==='B1'?50:60}));
export const agroHref=(e:{level:string;episode:number})=>'/courses/agroenglish/series/'+e.level.toLowerCase()+'/'+e.episode;
export const MODEL_AUDIO='https://app.speechify.com/soundbite/f045a4a8b6e442a8af4d674b2187be88';
export type AgroProgress={code:string;assignmentId:string;attemptId:string|null;status:string;dueAt:string|null;score:number|null;verified:boolean;seconds:number};
