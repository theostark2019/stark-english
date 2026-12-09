import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
export default async function LegacyDemo({params}:{params:Promise<{path?:string[]}>}){const {path=[]}=await params;const section=path[0]||'';const target=section==='crm'||section==='contatos'||section==='revisao'||section==='pessoas'?'crm':section==='alunos'?'alunos':'';redirect('/gestao'+(target?'/'+target:''));}
