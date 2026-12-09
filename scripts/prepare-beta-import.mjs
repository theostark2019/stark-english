// Read a private export; produce a private, replayable administrative SQL batch.
// No student/contact data belongs in the repository or its public preview.
import fs from 'node:fs';
import path from 'node:path';
const [input,output,actor]=process.argv.slice(2);
if(!input||!output||!/^[a-f0-9-]{36}$/i.test(actor||''))throw Error('Usage: node scripts/prepare-beta-import.mjs /private/source.json /private/import.sql PRINCIPAL_UUID');
for(const file of [input,output])if(path.resolve(file).startsWith(process.cwd()+path.sep))throw Error('Private exports must stay outside the repository.');
const source=JSON.parse(fs.readFileSync(input,'utf8'));if(!Array.isArray(source)||!source.length)throw Error('Empty source');
const arrays=['CEFR','Interesses','Objetivos','Guardian'];
const keys=['CEFR','Group','Interesses','Objetivos','Curso solicitado','Campanha','SDR','Action','Observacoes','Historico','Turno','Guardian','Created time'];
let incompleteNames=0,discardedEmails=0,discardedPhones=0;
const rows=source.map(r=>{
 const fields=Object.fromEntries(keys.filter(k=>r[k]!=null&&r[k]!==''&&r[k]!=='0').map(k=>{let v=r[k];if(arrays.includes(k)){try{v=JSON.parse(v);}catch{v=[v];}}return [k,v];}));
 let name=(r['Nome Completo']||'').trim();if(name.length<2){name='Cadastro sem nome · '+r.url.replace(/\W/g,'').slice(-6);fields['Revisar nome']=true;incompleteNames++;}
 let email=(r.Email||'').trim().toLowerCase();if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){email='';discardedEmails++;}
 let phone=(r.Contact||'').trim();if(phone&&phone.replace(/\D/g,'').length<8){phone='';discardedPhones++;}
 return {url:r.url,name,status:r.Status||'',email,phone,fields};
});
const json=JSON.stringify(rows);fs.writeFileSync(output,"select beta_private.import_people('"+json.replaceAll("'","''")+"'::jsonb,'"+actor+"'::uuid) result;\n",{mode:0o600});
console.log(JSON.stringify({rows:rows.length,uniqueSourceUrls:new Set(rows.map(r=>r.url)).size,incompleteNames,invalidEmailPlaceholdersRemoved:discardedEmails,invalidPhonePlaceholdersRemoved:discardedPhones,bytes:Buffer.byteLength(json)}));
