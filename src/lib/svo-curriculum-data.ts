import 'server-only';
import lessonsA from '@/data/svo-lessons-02-08.json';
import lessonsB from '@/data/svo-lessons-09-15.json';
import reviews from '@/data/svo-reviews.json';
import supplementary from '@/data/svo-supplementary-examples.json';
import {SVO_L01} from '@/lib/svo-lesson-data';
import {svoWordKey,type SvoLesson,type SvoReview,type SvoWord} from './svo-curriculum';
const lessonData=[...lessonsA,...lessonsB] as SvoLesson[];
const reviewData=reviews as SvoReview[];
export const SVO_LESSONS:Record<string,SvoLesson>=Object.fromEntries(lessonData.map(l=>[l.code,l]));
export const SVO_REVIEWS:Record<string,SvoReview>=Object.fromEntries(reviewData.map(r=>[r.code,r]));
export function getSvoWords(lesson:SvoLesson):SvoWord[]{
 return lesson.vocab.split('|').map(pair=>{
  const i=pair.indexOf('=');
  if(i<1)throw Error('Bad SVO vocabulary: '+pair);
  const en=pair.slice(0,i).trim();
  const pt=pair.slice(i+1).trim();
  const term=en.includes('→')?en.split('→')[1].trim():en;
  const source=[...lesson.context,...lesson.grammarExamples,...lesson.express.map(e=>e[1])];
  const original=source.find(s=>s.toLowerCase().includes(term.toLowerCase()))||'';
  const written=(supplementary as Record<string,Record<string,string>>)[lesson.code]?.[en.toLowerCase()]||'';
  const example=original||written;
  return {key:svoWordKey(en),en,pt,example};
 });
}
export const SVO_ALL_WORDS:Record<string,SvoWord>=Object.fromEntries([
 ...SVO_L01.lexicon.map(w=>({key:w.key,en:w.en,pt:w.pt,example:w.example})),
 ...lessonData.flatMap(l=>getSvoWords(l))
 ].reverse().map(w=>[w.key,w]));
