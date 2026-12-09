/** Accept only a recovery verification link issued by this project's Auth service. */
export function recoveryToken(link:string,projectUrl:string):string{
 let url:URL,project:URL;
 try{url=new URL(link.trim());project=new URL(projectUrl);}catch{throw Error('Copie o endereço do botão de recuperação do e-mail mais recente.');}
 if(url.protocol!=='https:'||url.origin!==project.origin||url.username||url.password||url.pathname!=='/auth/v1/verify'||url.searchParams.getAll('type').length!==1||url.searchParams.get('type')!=='recovery')throw Error('Use o link de recuperação enviado pela Stark Learning, sem abri-lo antes.');
 const tokens=[...url.searchParams.getAll('token'),...url.searchParams.getAll('token_hash')];
 if(tokens.length!==1||! /^[A-Za-z0-9_-]{32,512}$/.test(tokens[0]))throw Error('O endereço está incompleto. Copie o link do botão no e-mail.');
 return tokens[0];
}
export function recoveryError(code?:string):string{
 return code==='otp_expired'?'Este link expirou ou já foi utilizado. Solicite outro e use somente o e-mail mais recente.':'Não foi possível validar o link. Solicite outro e confirme-o nesta página.';
}
