import type {AgroEpisode} from './agro02';
import type {SvoLessonDefinition} from './svo-lesson-content';
import type {SvoLesson,SvoReview,SvoWord} from './svo-curriculum';
export type LessonContent={
 agro?:AgroEpisode;agroReading?:Record<'A1'|'A2',string>;
 svoFirst?:SvoLessonDefinition;svoLesson?:SvoLesson;svoReview?:SvoReview;
 svoWords?:SvoWord[];svoAllWords?:Record<string,SvoWord>;
};
