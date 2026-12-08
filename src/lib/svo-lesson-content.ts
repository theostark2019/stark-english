/** SVO Protocol — Module 1, Lesson 1. Transcribed from the owner's SVO11 book, p. 10.
 * New interactive exercises extend rather than replace the original Express it prompts.
 * Each subsequent SVO lesson can supply this same data contract.
 */
export type SvoLexeme={key:string;en:string;pt:string;kind:string;example:string};
export type SvoTranslate={pt:string;model:string};
export type SvoQuestion={prompt:string;choices:string[];correct:number;why:string};
export type SvoGap={prompt:string;answer:string;hint:string};
export type SvoLessonDefinition={
 code:string;heading:string;cefr:string;sourcePage:number;
 lexicon:SvoLexeme[];contexts:string[];translations:SvoTranslate[];
 chunks:{en:string;pt:string}[];practiceQuestions:SvoQuestion[];
 practiceGaps:SvoGap[];dictation:string[];
};
export const SVO_L01_STEPS=[
 'Vocabulary check','My flashcards','Words in context','Translate',
 'Substitution','Grammar explained','Useful chunks','Practice · Choose',
 'Practice · Complete','Dictation'
] as const;
export type SvoL01Answers={
 unknown:string[];flashRatings:Record<string,number>;translations:string[];
 substitutions:string[];doubts:string;practiceChoice:Record<string,number>;
 practiceGap:string[];dictation:string[];step:number;visited:number[];
};
export function initialSvoAnswers():SvoL01Answers{return{
 unknown:[],flashRatings:{},translations:Array(7).fill('') as string[],
 substitutions:['',''],doubts:'',practiceChoice:{},practiceGap:Array(5).fill('') as string[],
 dictation:Array(5).fill('') as string[],step:0,visited:[0]
};}
export function comparable(v:string):string{
 return v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ').trim();
}
export function readyForSubmission(a:SvoL01Answers):{ready:boolean;missing:string[]}{
 const missing:string[]=[];
 if(a.translations.length<7||a.translations.some(x=>!x.trim()))missing.push('all 7 Express it translations');
 if(a.substitutions.length<2||a.substitutions.some(x=>!x.trim()))missing.push('2 original substitution sentences');
 if(Object.keys(a.practiceChoice).length<6)missing.push('all 6 choice questions');
 if(a.practiceGap.length<5||a.practiceGap.some(x=>!x.trim()))missing.push('all 5 fill-in exercises');
 if(a.dictation.length<5||a.dictation.some(x=>!x.trim()))missing.push('all 5 dictated sentences');
 return {ready:missing.length===0,missing};
}
