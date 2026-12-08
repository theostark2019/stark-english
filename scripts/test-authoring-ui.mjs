import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import {loadProjectModule} from './load-project-module.mjs';
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
let writes=0,checks=0;
const link=({children,href,...props})=>React.createElement('a',{...props,href},children);
const common={'react':React,'react/jsx-runtime':await import('react/jsx-runtime'),'next/link':{default:link,__esModule:true},
 'next/navigation':{useRouter:()=>({push(){},refresh(){}}),notFound(){throw Error('not-found');}},
 '@/lib/auth':{requireSupervisor:async()=>({sb:{}})},'@/lib/supabase/browser':{browserClient(){writes++;throw Error('Unexpected write while rendering');}}};
const payload={access:{canAuthor:true,manageAccess:true,canReview:true,canPublish:true},items:[],total:0,offset:0,limit:30,counts:{courses:0,lessons:0,existing:236},
 programs:[{id:uuid(100),title:'AgroEnglish',slug:'agroenglish'}],staff:[{id:uuid(2),label:'A teacher',hierarchy:'Teacher',canAuthor:false,canReview:false,canPublish:false}]};
const document={schemaVersion:1,title:'Safe <script>alert(1)</script>',description:'A draft',level:'A1',template:'svo',objectives:['Communicate'],minutes:60,
 blocks:[{id:uuid(500),type:'vocabulary',title:'Vocabulary',instructions:'Content to prepare',data:{}}]};
let current={id:uuid(200),kind:'lesson',programId:uuid(100),ownerId:uuid(1),state:'draft',currentRevision:2,revision:2,document,canEdit:true,createdAt:'2026-12-08T12:00:00Z',createdBy:uuid(1),history:[{revision:2,title:'Safe title',createdAt:'2026-12-08T12:00:00Z',createdBy:uuid(1)},{revision:1,title:'Earlier title',createdAt:'2026-12-07T12:00:00Z',createdBy:uuid(1)}]};
const externals={...common,'@/lib/authoring-data':{getAuthoringCatalog:async()=>payload,getAuthoringRecord:async()=>current}};
const home=loadProjectModule('src/app/teacher/authoring/page.tsx',externals).default;
const detail=loadProjectModule('src/app/teacher/authoring/[id]/page.tsx',externals).default;
const contains=(html,s)=>{assert.ok(html.includes(s),s);checks++;};
const absent=(html,s)=>{assert.ok(!html.includes(s),s);checks++;};
let html=renderToStaticMarkup(await home({searchParams:Promise.resolve({})}));
for(const text of ['ETAPA 2 DE 5','Criar curso','Criar aula','Permissões do criador','236','Seus rascunhos ainda não aparecem para os alunos.'])contains(html,text);
absent(html,'<button type="submit">Publicar');
payload.access={canAuthor:false,manageAccess:false,canReview:false,canPublish:false};
html=renderToStaticMarkup(await home({searchParams:Promise.resolve({})}));
absent(html,'<summary>Criar curso</summary>');absent(html,'<summary>Permissões do criador</summary>');contains(html,'Você pode consultar o acervo completo.');
payload.items=[{id:uuid(300),kind:'existing',title:'To Drink / To Study',code:'SVO-L01',level:'A1',state:'published',programTitle:'Stark English'}];payload.total=1;
html=renderToStaticMarkup(await home({searchParams:Promise.resolve({kind:'existing'})}));
contains(html,'/courses/stark-english/svo/lesson-1');contains(html,'Consultar aula original');absent(html,'<textarea');
html=renderToStaticMarkup(await detail({params:Promise.resolve({id:uuid(200)}),searchParams:Promise.resolve({})}));
contains(html,'Salvar nova versão');contains(html,'?revision=1');contains(html,'Blocos da aula');
contains(html,'&lt;script&gt;');absent(html,'<script>alert(1)</script>');
current={...current,canEdit:false,revision:1};
html=renderToStaticMarkup(await detail({params:Promise.resolve({id:uuid(200)}),searchParams:Promise.resolve({revision:'1'})}));
contains(html,'Somente consulta');contains(html,'Abrir versão atual');absent(html,'Salvar nova versão');contains(html,'<fieldset disabled=');absent(html,'Adicionar bloco');absent(html,'Remover bloco');
const builder=loadProjectModule('src/components/AuthoringCourseBuilder.tsx',common).AuthoringCourseBuilder;
const reference={id:uuid(301),title:'Pinned lesson',source:'authored',revision:1,level:'A1',state:'draft'};
const course={...document,modules:[{id:uuid(302),title:'A module',description:'',lessons:[{id:reference.id,revision:1}]}]};delete course.blocks;
html=renderToStaticMarkup(React.createElement(builder,{document:course,references:[reference],change(){},gateway:{},readOnly:false}));
contains(html,'/teacher/authoring/'+reference.id+'?revision=1');contains(html,'Adicionar módulo');
html=renderToStaticMarkup(React.createElement(builder,{document:course,references:[reference],change(){},gateway:{},readOnly:true}));
absent(html,'Adicionar módulo');absent(html,'Remover referência');contains(html,'<fieldset disabled=');
assert.equal(writes,0);checks++;
console.log(`Authoring UI: ${checks} real component checks passed for drafts, capabilities, legacy routes, historical versions, escaping and read-only rendering.`);
