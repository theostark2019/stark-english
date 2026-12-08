import type {PortalSlug} from './course-portals';

export type LearningAccess={signedIn:boolean;staff:boolean;enrolled:PortalSlug[];authored?:boolean};
export const canBrowseCourses=(access:LearningAccess)=>access.signedIn&&(access.staff||access.enrolled.length>0||access.authored===true);
export const canReadCourse=(access:LearningAccess,slug:PortalSlug)=>access.signedIn&&(access.staff||access.enrolled.includes(slug));
