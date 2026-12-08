import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {requireEpisodeContent} from '@/lib/learning-access';
export const dynamic='force-dynamic';
export async function GET(){
 await requireEpisodeContent('agroenglish','AGRO-A1-01');
 const html=await readFile(path.join(process.cwd(),'src/content/lessons/agriculture101.html'),'utf8');
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8',
  'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN'}});
}
