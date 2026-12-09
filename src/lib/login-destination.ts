/** Return paths are internal; authorization still happens on the target. */
export function safeReturnPath(value:string|null|undefined):string|null{
 if(!value||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020]/.test(value))return null;
 try{const base=new URL('https://stark.invalid');const url=new URL(value,base);return url.origin===base.origin?url.pathname+url.search+url.hash:null;}catch{return null;}
}
export function loginDestination(staff:{hierarchy?:string;active?:boolean}|null,requested?:string|null){
 return safeReturnPath(requested)||(staff?.active?(staff.hierarchy==='Principal'?'/gestao':'/teacher'):'/dashboard');
}
