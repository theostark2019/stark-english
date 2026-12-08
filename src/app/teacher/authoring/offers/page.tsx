import {requireSupervisor} from '@/lib/auth';
import {publishedCourses} from '@/lib/publication-data';
import type {OperationsState} from '@/lib/publication-gateway';
import {AuthoringOffers} from '@/components/AuthoringOffers';
export const dynamic='force-dynamic';
export default async function Offers(){const {sb}=await requireSupervisor();const [catalog,state]=await Promise.all([publishedCourses(sb),sb.rpc('authoring_operations',{p_action:'read',p_data:{}})]);if(state.error||!state.data)throw Error('Ofertas indisponíveis.');return <AuthoringOffers initialState={state.data as OperationsState} courses={catalog}/>;}
