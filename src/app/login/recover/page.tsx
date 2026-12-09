'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {browserClient} from '@/lib/supabase/browser';
import {recoveryToken,recoveryError} from '@/lib/password-recovery';
export default function Recover(){
 const router=useRouter();const [email,setEmail]=useState(''),[link,setLink]=useState(''),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(new URLSearchParams(location.search).has('problem')){setError(recoveryError('otp_expired'));history.replaceState(null,'','/login/recover');}},[]);
 async function request(e:React.FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError('');setSent(false);try{const {error:problem}=await browserClient().auth.resetPasswordForEmail(email.trim(),{redirectTo:location.origin+'/auth/callback?next=/login/update'});if(problem)setError('Não foi possível solicitar agora. Aguarde um pouco e tente novamente.');else setSent(true);}catch{setError('Não foi possível conectar. Tente novamente.');}finally{setBusy(false);}}
 async function confirm(e:React.FormEvent){e.preventDefault();if(busy)return;setError('');let token:string;try{token=recoveryToken(link,process.env.NEXT_PUBLIC_SUPABASE_URL||'');}catch(problem){setError((problem as Error).message);setLink('');return;}setLink('');setBusy(true);try{const {data,error:problem}=await browserClient().auth.verifyOtp({token_hash:token,type:'recovery'});if(problem||!data.user||!data.session)setError(recoveryError(problem?.code));else{router.replace('/login/update');router.refresh();}}catch{setError('Não foi possível conectar. Solicite um novo link antes de tentar novamente.');}finally{setBusy(false);}}
 return <section className="beta-login"><p className="beta-eyebrow">STARK LEARNING · ACESSO</p><h1>Recupere sua senha.</h1><p>Solicite um novo e-mail. Se o botão estiver abrindo uma página com erro, confirme o link aqui.</p>
 <form onSubmit={request}><label>E-mail<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><button disabled={busy}>{busy?'Aguarde…':'Enviar novo link de recuperação'}</button></form>
 {sent&&<p role="status">Se este e-mail estiver cadastrado, as instruções chegarão em instantes. Use apenas o e-mail mais recente.</p>}
 <details open={sent||undefined}><summary>Confirmar o link nesta beta</summary><p>No e-mail mais recente, use “Copiar endereço do link” no botão de recuperação, sem abri-lo. Cole abaixo para definir sua senha nesta plataforma.</p><form onSubmit={confirm}><label>Link de recuperação<input type="password" autoComplete="off" spellCheck={false} required value={link} onChange={e=>setLink(e.target.value)} placeholder="Cole aqui o endereço do botão do e-mail" maxLength={4096}/></label><button disabled={busy||!link.trim()}>Confirmar link e definir senha</button></form><small>O link é usado somente para autenticar sua conta. Não o envie no chat nem compartilhe com outras pessoas.</small></details>
 {error&&<p className="beta-error" role="alert">{error}</p>}<p><Link href="/login">← Voltar ao login</Link></p><p><Link href="/gestao/crm">Explorar o CRM de demonstração sem login →</Link></p></section>;
}
