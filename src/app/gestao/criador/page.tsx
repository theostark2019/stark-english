import {AuthoringEditorDemo} from '@/components/AuthoringEditorDemo';
import type {AuthoringDemoView} from '@/lib/authoring-demo';
export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Demonstração do editor de aulas'};
export default async function AuthoringDemo({searchParams}:{searchParams:Promise<{view?:string;revision?:string}>}){
 const search=await searchParams;
 const view:AuthoringDemoView=search.view==='applied'||search.view==='course'||search.view==='readonly'?search.view:'svo';
 const revision=/^[1-9]\d{0,5}$/.test(search.revision||'')?Number(search.revision):undefined;
 return <AuthoringEditorDemo view={view} revision={revision}/>;
}
