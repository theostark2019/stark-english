import {notFound} from 'next/navigation';
import {getLearningAccess} from '@/lib/learning-access';
import {isUuid} from '@/lib/authoring';
import {OffersCatalog,type StorefrontOffer} from '@/components/AuthoringOffers';
export const dynamic='force-dynamic';
export default async function Offers({searchParams}:{searchParams:Promise<{token?:string}>}){const {token}=await searchParams;if(token&&!isUuid(token))notFound();const {sb,access}=await getLearningAccess();const {data,error}=await sb.rpc('authoring_storefront',{p_token:token||null});if(error)throw Error('Não foi possível carregar as ofertas.');return <OffersCatalog offers={data as StorefrontOffer[]} signedIn={access.signedIn} token={token}/>;}
