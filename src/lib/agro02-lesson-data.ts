import 'server-only';
import checklist from '@/data/agro02-checklist.json';
import {AGRO02_CONTENT} from './agro02-content';
import type {AgroEpisode,AgroLevel} from './agro02';
export const AGRO_EPISODES:AgroEpisode[]=checklist.map(r=>{
 const level=r.level as AgroLevel;
 const [model,glossary,translation,translationExample]=AGRO02_CONTENT[level][r.episode-1];
 return {...r,level,model,translation,translationExample,
  words:glossary.split('|').map(w=>{const [en,pt]=w.split('=');return {en,pt}}),
  chunks:model.split(/(?<=[.!?])\s+|\n/).filter(x=>x.length>15&&!x.startsWith('Practice')).slice(0,3),
  minutes:level==='A1'?30:level==='A2'?40:level==='B1'?50:60};
});
export function agroEpisode(code:string){return AGRO_EPISODES.find(e=>e.code===code);}
