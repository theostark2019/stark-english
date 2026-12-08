import {PublicationDemo} from '@/components/PublicationDemo';
export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Revisão, publicação e acesso por oferta'};
export default async function Demo({searchParams}:{searchParams:Promise<{tab?:string;id?:string}>}){const {tab,id}=await searchParams;return <PublicationDemo initialTab={tab} initialId={id}/>;}
