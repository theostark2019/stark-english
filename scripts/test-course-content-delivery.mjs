import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {loadProjectModule} from './load-project-module.mjs';

const {getLessonContent}=loadProjectModule('src/lib/lesson-content.ts',{'server-only':{}});
const sourceLessons=['02-08','09-15'].flatMap(part=>JSON.parse(fs.readFileSync(`src/data/svo-lessons-${part}.json`,'utf8')));
for(const original of sourceLessons){
 const delivered=JSON.parse(JSON.stringify(getLessonContent(original.code).svoLesson));
 assert.deepEqual(delivered,original,original.code+' must preserve every original exercise');
 const words=getLessonContent(original.code).svoWords;
 assert.ok(words.every(w=>w.example),original.code+' must preserve vocabulary examples');
}
const reviews=JSON.parse(fs.readFileSync('src/data/svo-reviews.json','utf8'));
for(const original of reviews)assert.deepEqual(JSON.parse(JSON.stringify(getLessonContent(original.code).svoReview)),original);
const {AGRO02_CONTENT}=loadProjectModule('src/lib/agro02-content.ts');
for(const level of ['A1','A2','B1','B2'])for(let i=1;i<=24;i++){
 const delivered=getLessonContent(`AGRO02-${level}-${String(i).padStart(2,'0')}`).agro;
 assert.equal(delivered.model,AGRO02_CONTENT[level][i-1][0]);
 assert.equal(delivered.translation,AGRO02_CONTENT[level][i-1][2]);
}
assert.equal(getLessonContent('SVO-L01').svoFirst.lexicon.length,20);
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const chunks=files('.next/static').filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(f,'utf8')).join('\n');
// These long source passages must only be serialized after authorization, never
// embedded in downloadable public JS. Short titles and marketing metadata are fine.
const protectedPassages=[
 getLessonContent('AGRO-A1-01').agroReading.A1.split('\n\n')[0],
 getLessonContent('AGRO02-A1-01').agro.model.slice(0,95),
 sourceLessons.find(l=>l.grammar.length>100).grammar.slice(0,95),
 reviews.find(r=>r.change.length>100).change.slice(0,95)
];
for(const passage of protectedPassages){
 assert.ok(passage.length>60);
 assert.ok(!chunks.includes(passage)&&!chunks.includes(JSON.stringify(passage).slice(1,-1)),'Full lesson data leaked into public JS');
}
for(const name of ['agriculture101','agribiology']){
 assert.equal(fs.existsSync(`public/lessons/${name}.html`),false,'Legacy HTML must not bypass authorization');
 const trace=JSON.parse(fs.readFileSync(`.next/server/app/lessons/${name}.html/route.js.nft.json`,'utf8'));
 assert.ok(trace.files.some(file=>file.endsWith(`src/content/lessons/${name}.html`)),'Authorized handler must include the preserved original HTML in deployment');
}
console.log('Content delivery: 14 SVO lessons, 5 reviews, 96 AgroEnglish episodes, original HTML handlers and public JS privacy verified.');
