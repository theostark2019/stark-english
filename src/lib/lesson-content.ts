import 'server-only';
import {SVO_L01} from './svo-lesson-data';
import {SVO_LESSONS,SVO_REVIEWS,SVO_ALL_WORDS,getSvoWords} from './svo-curriculum-data';
import {agroEpisode} from './agro02-lesson-data';
import {AGRO_READING_TEXTS} from './agro-reading-data';
import type {LessonContent} from './lesson-content-types';

// Call only after course authorization. Full lesson sources never enter shared JS bundles.
export function getLessonContent(code:string):LessonContent{
 if(code==='SVO-L01')return {svoFirst:SVO_L01};
 if(SVO_LESSONS[code])return {svoLesson:SVO_LESSONS[code],svoWords:getSvoWords(SVO_LESSONS[code]),svoAllWords:SVO_ALL_WORDS};
 if(SVO_REVIEWS[code])return {svoReview:SVO_REVIEWS[code]};
 const agro=agroEpisode(code);
 if(agro)return {agro};
 if(code==='AGRO-A1-01'||code==='AGRO-A1-02')return {agroReading:AGRO_READING_TEXTS};
 return {};
}
