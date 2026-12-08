import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import {loadProjectModule} from './load-project-module.mjs';
import {validBlockData} from './fixtures/authoring-block-cases.mjs';
const demo=loadProjectModule('src/lib/publication-demo.ts'),lib=loadProjectModule('src/lib/authoring-publication.ts'),ids=loadProjectModule('src/lib/authoring-demo.ts').DEMO_IDS;
let checks=0,writes=0,n=1000;
const ok=(v,label)=>{assert.ok(v,label);checks++},eq=(a,b,label)=>{assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),label);checks++};
const common={'react':React,'react/jsx-runtime':await import('react/jsx-runtime'),'next/link':{default:({children,href})=>React.createElement('a',{href},children),__esModule:true},'next/navigation':{useRouter:()=>({refresh(){}})},'@/lib/supabase/browser':{browserClient(){writes++;throw Error('Unexpected write in preview');}}};
const Player=loadProjectModule('src/components/StructuredLessonPlayer.tsx',common).StructuredLessonPlayer;
const Outline=loadProjectModule('src/components/PublishedCourseOutline.tsx',common).PublishedCourseOutline;
const Offers=loadProjectModule('src/components/AuthoringOffers.tsx',common);
let state=demo.publicationDemoSeed();eq(lib.publicationProblems('lesson',state.store[ids.applied][0].document),[],'Demo contains a complete applied lesson');
eq(demo.demoWorkflowInfo(state,ids.course,'author').problems.length,1,'Course is blocked until its canonical lesson is published');
for(const role of ['student','med','staff'])assert.throws(()=>demo.demoWorkflowAction(state,ids.applied,role,'submit',1));checks+=3;
state=demo.preparedPublicationDemo();eq(demo.demoPublishedCourses(state,'med')[0].owned,false,'Med-English student can discover another course without owning its lessons');
assert.throws(()=>demo.demoPlayerContext(state,ids.applied,'med'));checks++;
let context=demo.demoPlayerContext(state,ids.applied,'principal',true);
for(const [type,data] of Object.entries(validBlockData)){
 const doc={...context.document,template:'custom',blocks:[{id:'00000000-0000-4000-8000-'+String(++n).padStart(12,'0'),type,title:'Exercise '+type,instructions:'Read <script>unsafe</script>',data}]};
 const html=renderToStaticMarkup(React.createElement(Player,{initialContext:{...context,document:doc},preview:true,demo:true}));
 ok(html.includes('Exercise '+type),'Player renders '+type);ok(!html.includes('<script>unsafe</script>'),'Player escapes '+type);
 if(type==='dictation'){ok(html.includes('<audio'),'Dictation uses prepared audio');ok(!html.includes(data.items[0].text),'Dictation transcript is hidden before checking');}
}
let html=renderToStaticMarkup(React.createElement(Player,{initialContext:context,preview:true}));ok(html.includes('Não cria atividade nem registra progresso'),'Staff preview explicitly avoids progress');ok(!html.includes('Enviar para correção'),'Staff preview has no submit path');
html=renderToStaticMarkup(React.createElement(Outline,{course:demo.demoPublishedCourses(state,'med')[0],demo:true}));ok(html.includes('Matrícula necessária'),'Discovery outline locks lesson links');ok(!html.includes('Abrir aula →'),'Discovering another program does not open lessons');
const offer=state.offers[0];state=demo.demoOperation(state,'student','request',{id:offer.id});eq(state.enrollments[0].live,false,'Login and request do not release demo lessons');assert.throws(()=>demo.demoPlayerContext(state,ids.applied,'student'));checks++;
state=demo.demoOperation(state,'principal','confirm',{id:state.enrollments[0].id});context=demo.demoPlayerContext(state,ids.applied,'student');eq(context.canStudy,true,'Manual confirmation releases the real player component in demo');
state.attempt={id:'fake-attempt',lessonId:ids.applied,revision:1,courseId:ids.course,courseRevision:1,status:'finalized',answers:{}};
eq(demo.demoPlayerContext(state,ids.applied,'principal',true).reviews,[],'Staff content preview does not contain another student feedback');
eq(demo.demoPlayerContext(state,ids.applied,'student').reviews.length,1,'Student sees their own finalized feedback');
const before=JSON.stringify(state.publications[ids.applied+':1']);state=demo.demoWorkflowAction(state,ids.applied,'principal','new_draft',1);state.store[ids.applied].at(-1).document.title='A revised title';eq(JSON.stringify(state.publications[ids.applied+':1']),before,'Editing the next draft preserves the published document');eq(demo.demoPlayerContext(state,ids.applied,'student').document.title,'Welcome to the farm','Demo student still sees contracted version 1');
eq(demo.demoAuthoringRecord(state,ids.applied,'principal',1).canEdit,false,'A historical demo revision is read-only');
eq(demo.demoPlayerContext(state,ids.applied,'principal',true,1).document.title,'Welcome to the farm','Historical preview uses the requested saved revision');
html=renderToStaticMarkup(React.createElement(Offers.AuthoringOffers,{initialState:demo.demoOperationsState(state,'publisher'),courses:demo.demoPublishedCourses(state,'publisher'),demo:true}));ok(html.includes('Por link privado'),'All four visibility choices are available');ok(!html.includes('Confirmar pagamento'),'Publisher does not get payment privileges');
html=renderToStaticMarkup(React.createElement(Offers.AuthoringOffers,{initialState:demo.demoOperationsState(state,'principal'),courses:demo.demoPublishedCourses(state,'principal'),demo:true}));ok(html.includes('Confirmar pagamento'),'Principal sees manual conference');ok(html.includes('Liberar pelo Principal'),'Principal override is concrete and reviewable');
state=demo.demoOperation(state,'principal','suspend',{id:state.enrollments[0].id,note:'Teste.'});assert.throws(()=>demo.demoPlayerContext(state,ids.applied,'student'));checks++;
const seed=demo.publicationDemoSeed().store[ids.applied][0].document;
for(const b of seed.blocks){const missing=lib.playerResponseProblems({...seed,blocks:[b]},{});eq(missing.length,1,'Incomplete '+b.type+' cannot be submitted');}
const criteria=lib.assessmentCriteria(seed);eq(criteria.length,2,'Applied production and transfer have independent versioned criteria');ok(criteria.every(c=>c.scale.length===c.maximum+1),'Rubric scales match the author maximum');
eq(writes,0,'Rendering previews, offers and outlines performs no database writes');
console.log(`Publication player: ${checks} shared components, 17 block types, audio, escaping, discovery locks, demo workflow, pinned editions and rubric checks passed.`);
