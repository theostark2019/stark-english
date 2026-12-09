import {notFound} from 'next/navigation';
import {BetaDemo} from '@/components/BetaDemo';
import {BETA_CATEGORIES,BETA_STAGES} from '@/lib/beta';
export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Demonstração da gestão beta',robots:{index:false,follow:false}};
export default async function BetaDemoPage({params,searchParams}:{params:Promise<{path?:string[]}>;searchParams:Promise<{q?:string;category?:string;offset?:string;stage?:string;due?:string;waiting?:string}>}){
 const {path=[]}=await params,search=await searchParams,section=path[0]||'home';
 if(!['home','alunos','crm','contatos','revisao','pessoas'].includes(section)||path.length>2||section==='pessoas'&&(path.length!==2||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(path[1]))||section!=='pessoas'&&path.length>1)notFound();
 return <BetaDemo now={new Date().toISOString()} query={{section,search:(search.q||'').slice(0,100),category:search.category&&Object.hasOwn(BETA_CATEGORIES,search.category)?search.category:'',stage:search.stage&&Object.hasOwn(BETA_STAGES,search.stage)?search.stage:'',due:search.due==='1',waiting:search.waiting==='1',offset:/^\d{1,6}$/.test(search.offset||'')?Math.min(100000,Number(search.offset)):0,...(section==='pessoas'?{personId:path[1]}:{})}}/>;
}
