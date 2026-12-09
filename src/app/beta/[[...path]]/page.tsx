import {notFound} from 'next/navigation';
import {requireAdmin} from '@/lib/auth';
import {BetaWorkspace} from '@/components/BetaWorkspace';
import type {BetaData} from '@/lib/beta';
export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Gestão beta',robots:{index:false,follow:false}};
export default async function BetaPage({params,searchParams}:{params:Promise<{path?:string[]}>;searchParams:Promise<{q?:string;category?:string;offset?:string;stage?:string;due?:string;waiting?:string}>}){
 const {sb,user}=await requireAdmin();const {path=[]}=await params;const search=await searchParams;
 const section=path[0]||'home';if(!['home','alunos','crm','contatos','revisao','pessoas'].includes(section)||path.length>2||section==='pessoas'&&(path.length!==2||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(path[1]))||section!=='pessoas'&&path.length>1)notFound();
 const q=(search.q||'').slice(0,100),category=(search.category||'').slice(0,30),offset=/^\d{1,6}$/.test(search.offset||'')?Math.min(100000,Number(search.offset)):0;
 const {data,error}=await sb.rpc('beta_workspace',{p_action:'read',p_data:{section,search:q,category,offset,stage:(search.stage||'').slice(0,30),due:search.due==='1',waiting:search.waiting==='1',...(section==='pessoas'?{personId:path[1]}:{})}});
 if(error){if(error.code==='P0002')notFound();return <section className="beta-card beta-load-error"><h1>Gestão beta</h1><p role="alert">Não foi possível carregar a base privada. Atualize a página para tentar novamente.</p></section>;}
 return <BetaWorkspace key={section+(data?.person?.id||'')+String(data?.person?.revision||'')+String(data?.person?.lead_revision||'')} data={data as BetaData} section={section} q={q} category={category} stage={search.stage||''} due={search.due==='1'} waiting={search.waiting==='1'} userName={user.email||'Principal'}/>;
}
