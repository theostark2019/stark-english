'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {browserClient} from '@/lib/supabase/browser';
import {loginDestination} from '@/lib/login-destination';
export default function Login(){const router=useRouter();const[email,setEmail]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{const sb=browserClient();const result=await sb.auth.signInWithPassword({email:email.trim(),password});if(result.error||!result.data.user){setError('Não foi possível entrar. Confira seu e-mail e sua senha.');return;}const {data:staff}=await sb.from('staff_profiles').select('hierarchy,active').eq('user_id',result.data.user.id).maybeSingle();router.replace(loginDestination(staff,new URLSearchParams(location.search).get('next')));router.refresh();}catch{setError('Não foi possível conectar. Tente novamente.');}finally{setBusy(false);}}
 return <section className="beta-login"><p className="beta-eyebrow">STARK LEARNING · BETA</p><h1>Seu próximo passo começa aqui.</h1><p>Entre para acompanhar seus cursos ou administrar a escola.</p><form onSubmit={submit}><label>E-mail<input autoComplete="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Senha<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy}>{busy?'Entrando…':'Entrar na plataforma →'}</button>{error&&<p role="alert" className="beta-error">{error}</p>}</form><p><Link href="/login/recover">Esqueci minha senha</Link></p><p><Link href="/gestao/beta/crm">Explorar o CRM de demonstração sem login →</Link></p><small>Seu painel é aberto conforme as permissões da sua conta.</small></section>;
}
