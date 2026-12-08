'use client';
import Link from 'next/link';
import {useEffect,useMemo,useRef,useState} from 'react';
import {AuthoringEditor} from './AuthoringEditor';
import {authoringDemoSeed,demoRecord,demoReferences,saveDemoRecord,validDemoStore,AUTHORING_DEMO_STORAGE_KEY as storageKey,type AuthoringDemoView,type DemoStore} from '@/lib/authoring-demo';
import {courseReferences} from '@/lib/authoring-editor';
import type {AuthoringGateway} from '@/lib/authoring-browser';
export function AuthoringEditorDemo({view,revision,itemId}:{view:AuthoringDemoView;revision?:number;itemId?:string}){
 const [store,setStore]=useState(authoringDemoSeed),[ready,setReady]=useState(false),[reset,setReset]=useState(0),[message,setMessage]=useState('');
 const current=useRef(store);current.current=store;
 useEffect(()=>{
  try{const raw=sessionStorage.getItem(storageKey);if(raw){const saved=JSON.parse(raw) as DemoStore;
   if(!validDemoStore(saved))throw Error('Invalid demo');
   setStore(saved);
  }}catch{setMessage('A demonstração foi restaurada com os dados fictícios iniciais.');}setReady(true);
 },[]);
 const gateway=useMemo<AuthoringGateway>(()=>({
  async save(record,document){
   const next=saveDemoRecord(current.current,record,document,new Date().toISOString());sessionStorage.setItem(storageKey,JSON.stringify(next));current.current=next;setStore(next);
   const result=demoRecord(next,view,undefined,record.id);return {revision:result.revision,record:result};
  },
  async search(source,query,offset){
   const rows=demoReferences(current.current,Object.keys(current.current).map(id=>({id}))).filter(r=>r.source===source&&r.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
   return {items:rows.slice(offset,offset+30),total:rows.length,offset,limit:30};
  },
  async resolve(refs){return demoReferences(current.current,refs);}
 }),[view]);
 const record=demoRecord(store,view,revision,itemId&&store[itemId]?itemId:undefined),references='modules' in record.document?demoReferences(store,courseReferences(record.document)):[];
 return <div className="sd-preview-shell" lang="pt-BR"><header className="learning-appbar"><Link className="brand" href="/gestao/criador">STARK <span>LEARNING</span></Link><nav aria-label="Demonstração do criador"><a href="/gestao/criador?view=svo">Modelo SVO</a><a href="/gestao/criador?view=applied">Modelo aplicado</a><a href="/gestao/criador?view=course">Organizar curso</a><a href="/gestao/criador?view=readonly">Somente consulta</a><a href="/gestao/criador/importar">Importar</a><a href="/gestao/criador/publicacao">Revisar e publicar</a></nav></header>
  <section className="ae-demo-note"><div><strong>Criador · demonstração com dados fictícios</strong><p>Este é o mesmo editor da área autenticada. As alterações deste exemplo ficam nesta aba e não criam cursos ou permissões reais. O fluxo de revisão e publicação está na demonstração da etapa 4.</p></div><button type="button" onClick={()=>{const seed=authoringDemoSeed();sessionStorage.removeItem(storageKey);setStore(seed);setReset(n=>n+1);setMessage('Demonstração restaurada.');}}>Restaurar demonstração</button></section>
  {message&&<p role="status" className="ae-demo-message">{message}</p>}
  {ready?(itemId&&!store[itemId]?<main className="au-page"><h1>Este exemplo não está nesta aba.</h1><p>Importe o JSON nesta aba para abrir o rascunho de demonstração.</p><a href="/gestao/criador/importar">Abrir importação</a></main>:<AuthoringEditor key={view+':'+(itemId||'')+':'+(revision||'current')+':'+reset} initialRecord={record} initialReferences={references} gateway={gateway} demo baseHref={'/gestao/criador?'+(itemId?'id='+itemId:'view='+view)}/>):<main className="au-page"><h1>Preparando o editor…</h1></main>}
 </div>;
}
