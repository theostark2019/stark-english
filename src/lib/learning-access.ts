import 'server-only';
import {cache} from 'react';
import {redirect} from 'next/navigation';
import {serverClient} from './supabase/server';
import {isPortalSlug,type PortalSlug} from './course-portals';
import {canBrowseCourses,canReadCourse,type LearningAccess} from './learning-access-policy';

// Request-scoped only. Roles and released enrollments come from the database,
// never from query parameters, demo state or editable auth metadata.
export const getLearningAccess=cache(async()=>{
 const sb=await serverClient();
 const {data:{user},error:authError}=await sb.auth.getUser();
 let access:LearningAccess={signedIn:false,staff:false,enrolled:[]};
 if(user&&!authError){
  const {data,error}=await sb.rpc('learning_access_context');
  if(error||!data||data.signedIn!==true)throw new Error('Não foi possível confirmar os acessos. Tente novamente.');
  access={signedIn:true,staff:data.staff===true,
   enrolled:Array.isArray(data.enrolled)?data.enrolled.filter(isPortalSlug):[]};
 }
 return {sb,user,access};
});

export async function requireInternalCatalog(slug?:PortalSlug){
 const context=await getLearningAccess();
 if(!canBrowseCourses(context.access))redirect(slug?'/courses/'+slug:'/courses');
 return context;
}

export async function requireCourseContent(slug:PortalSlug){
 const context=await getLearningAccess();
 if(!canReadCourse(context.access,slug))redirect('/courses/'+slug+'?access=required');
 return context;
}
