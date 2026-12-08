import {notFound} from 'next/navigation';
import {requireInternalCatalog} from '@/lib/learning-access';
import {isUuid} from '@/lib/authoring';
import {learningQuery} from '@/lib/publication-data';
import type {PublishedCourse} from '@/lib/authoring-publication';
import {PublishedCourseOutline} from '@/components/PublishedCourseOutline';
export const dynamic='force-dynamic';
export default async function Course({params}:{params:Promise<{id:string}>}){const {id}=await params;if(!isUuid(id))notFound();const {sb,access}=await requireInternalCatalog();const data=await learningQuery<PublishedCourse|null>(sb,'course',{id});if(!data)notFound();return <PublishedCourseOutline course={data} staff={access.staff}/>;}
