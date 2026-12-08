import {requireSupervisor} from '@/lib/auth';
import {getAuthoringCatalog} from '@/lib/authoring-data';
import {AuthoringImport} from '@/components/AuthoringImport';
export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Importar cursos e aulas'};
export default async function AuthoringImportPage(){
 const {sb}=await requireSupervisor();
 let catalog;try{catalog=await getAuthoringCatalog(sb);}catch{return <main className="au-page"><h1>Importar cursos e aulas</h1><p role="alert">Não foi possível carregar o acervo. Tente novamente.</p><a href="/teacher/authoring">Voltar ao criador</a></main>;}
 return <AuthoringImport programs={catalog.programs} canAuthor={catalog.access.canAuthor}/>;
}
