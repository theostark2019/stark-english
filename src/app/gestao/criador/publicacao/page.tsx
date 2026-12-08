import {PublicationDemo} from '@/components/PublicationDemo';
export const dynamic='force-dynamic';
export const metadata={title:'Stark Learning · Revisão, publicação e acesso por oferta'};
export default async function Demo({searchParams}:{searchParams:Promise<{tab?:string;id?:string;revision?:string}>}){const {tab,id,revision}=await searchParams;return <PublicationDemo initialTab={tab} initialId={id} initialRevision={/^[1-9]\d{0,5}$/.test(revision||'')?Number(revision):undefined}/>;}
