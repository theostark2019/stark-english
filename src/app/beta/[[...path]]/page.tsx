import {redirect} from 'next/navigation';
import {requireAdmin} from '@/lib/auth';
export const dynamic='force-dynamic';
export default async function LegacyBeta({params}:{params:Promise<{path?:string[]}>}){await requireAdmin();const {path=[]}=await params;const section=path[0]||'';const target=section==='pessoas'?'alunos':section==='contatos'||section==='revisao'?'crm':section==='home'?'':section;redirect('/gestao'+(target?'/'+target:'')+(section==='pessoas'&&path[1]?'/'+path[1]:''));}
