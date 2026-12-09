import {NextRequest,NextResponse} from 'next/server';
import {serverClient} from '@/lib/supabase/server';
import {loginDestination} from '@/lib/login-destination';
export async function GET(request:NextRequest){
 const url=new URL(request.url);const code=url.searchParams.get('code');
 if(url.searchParams.has('error'))return NextResponse.redirect(new URL('/login/recover?problem=expired',url.origin));
 if(code){const sb=await serverClient();const {data,error}=await sb.auth.exchangeCodeForSession(code);if(!error&&data.user){const {data:staff}=await sb.from('staff_profiles').select('hierarchy,active').eq('user_id',data.user.id).maybeSingle();return NextResponse.redirect(new URL(loginDestination(staff,url.searchParams.get('next')),url.origin))}}
 return NextResponse.redirect(new URL('/login/recover?problem=invalid',url.origin));
}
