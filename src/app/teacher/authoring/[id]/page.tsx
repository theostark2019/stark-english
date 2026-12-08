import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireSupervisor} from '@/lib/auth';
import {getAuthoringRecord,getAuthoringReferences} from '@/lib/authoring-data';
import {isUuid} from '@/lib/authoring';
import {courseReferences} from '@/lib/authoring-editor';
import {AuthoringEditor} from '@/components/AuthoringEditor';
export const dynamic='force-dynamic';
export default async function AuthoringDetail({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{revision?:string}>}){
 const {sb}=await requireSupervisor();const {id}=await params,search=await searchParams;
 if(!isUuid(id)||search.revision&&!/^[1-9]\d{0,5}$/.test(search.revision))notFound();
 let record,references;
 try{
  record=await getAuthoringRecord(sb,id,search.revision?Number(search.revision):undefined);
  references=record&&'modules' in record.document?await getAuthoringReferences(sb,courseReferences(record.document)):[];
 }catch{return <main className="au-page"><h1>Rascunho indisponível</h1><p role="alert">Não foi possível carregar esta versão. Tente novamente.</p><Link href="/teacher/authoring">Voltar ao criador</Link></main>;}
 if(!record)notFound();
 return <AuthoringEditor key={id+':'+record.revision+':'+record.state} initialRecord={record} initialReferences={references}/>;
}
