import Link from 'next/link';
import {redirect} from 'next/navigation';
import {serverClient} from '@/lib/supabase/server';
import {loginDestination} from '@/lib/login-destination';
export const dynamic='force-dynamic';
export default async function Home(){const sb=await serverClient();const {data:{user}}=await sb.auth.getUser();if(user){const {data:staff}=await sb.from('staff_profiles').select('hierarchy,active').eq('user_id',user.id).maybeSingle();redirect(loginDestination(staff));}return <section className="beta-welcome"><p className="beta-eyebrow">STARK LEARNING · BETA</p><h1>Aprender. Acompanhar. Fazer acontecer.</h1><p>Seus cursos, sua jornada e a gestão da escola em um só lugar.</p><div className="beta-actions"><Link className="beta-primary" href="/login">Entrar na plataforma →</Link><Link href="/offers">Conhecer as ofertas</Link></div><small>Equipe: entre com sua conta para acessar o painel de gestão.</small><p><Link href="/gestao/beta">Conhecer a gestão atual com dados fictícios ↗</Link></p></section>;}
