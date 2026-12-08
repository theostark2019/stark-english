'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {AuthoringImport} from './AuthoringImport';
import {authoringDemoSeed,validDemoStore,AUTHORING_DEMO_STORAGE_KEY,DEMO_IDS} from '@/lib/authoring-demo';
import {applyDemoImport,demoImportPlan} from '@/lib/authoring-import-demo';
import type {ImportGateway} from '@/lib/authoring-import-browser';
export function AuthoringImportDemo(){
 const store=useRef(authoringDemoSeed()),[ready,setReady]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{try{const raw=sessionStorage.getItem(AUTHORING_DEMO_STORAGE_KEY);if(raw){const saved=JSON.parse(raw);if(!validDemoStore(saved))throw Error('Invalid demo');store.current=saved;}}
  catch{setMessage('A demonstração foi restaurada com os exemplos fictícios iniciais.');}setReady(true);},[]);
 const gateway=useMemo<ImportGateway>(()=>({
  async preview(bundle){return demoImportPlan(store.current,bundle);},
  async commit(bundle,plan){const next=applyDemoImport(store.current,bundle,plan,new Date().toISOString());sessionStorage.setItem(AUTHORING_DEMO_STORAGE_KEY,JSON.stringify(next.store));store.current=next.store;return next.result;}
 }),[]);
 return <div className="sd-preview-shell"><header className="learning-appbar"><a className="brand" href="/gestao/criador">STARK <span>LEARNING</span></a><nav><a href="/gestao/criador">Editor de aulas</a><a href="/gestao/criador?view=course">Organizar curso</a></nav></header>
  {message&&<p role="status" className="ae-demo-message">{message}</p>}
  {ready?<AuthoringImport programs={[{id:DEMO_IDS.program,title:'Acervo fictício',slug:'demo'}]} gateway={gateway} demo/>:<main className="au-page"><h1>Preparando a demonstração…</h1></main>}
 </div>;
}
