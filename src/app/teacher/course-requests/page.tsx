export const dynamic='force-dynamic';
import {requireAdmin} from '@/lib/auth';
import {CourseRequestsReview,type CourseRequest} from '@/components/CourseRequestsReview';
export default async function CourseRequestsPage(){
 const {sb}=await requireAdmin();
 const {data,error}=await sb.rpc('teacher_course_requests');
 if(error)return <section className="panel"><h1>Course requests</h1>
   <p role="alert">Unable to load pending choices. {error.message}</p></section>;
 return <CourseRequestsReview requests={(data||[]) as CourseRequest[]}/>;
}
