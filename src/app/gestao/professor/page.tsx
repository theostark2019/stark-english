import Link from 'next/link';
import {TeacherDashboardPreview} from '@/components/TeacherDashboardPreview';
export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Dashboard do professor'};
export default async function TeacherPreview({searchParams}:{searchParams:Promise<{perfil?:string;period?:string}>}){
 const query=await searchParams;
 return <div className="sd-preview-shell"><header className="learning-appbar"><Link className="brand" href="/gestao">STARK <span>LEARNING</span></Link><nav><Link href="/gestao">← Voltar à gestão</Link><Link href="/gestao/portal/ana">Visão do aluno</Link><Link href="/teacher">Painel com login</Link></nav></header><TeacherDashboardPreview key={query.perfil} entrepreneur={query.perfil==='empreendedor'} period={query.period} asOf={new Date().toISOString()}/></div>;
}
