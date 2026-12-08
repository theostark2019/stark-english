import {DEMO_IDS,demoRecord,demoReferences,type DemoStore} from './authoring-demo';
import {cloneDocument} from './authoring-editor';
import {inspectImportSnapshot,stableJson,type ImportBundle,type ImportPlan,type ImportSnapshot,type ImportDraft} from './authoring-import';
export function demoImportPlan(store:DemoStore,bundle:ImportBundle):ImportPlan{
 const snapshot:ImportSnapshot={programs:[{id:DEMO_IDS.program,title:'Acervo fictício'}],
  records:Object.entries(store).filter(([id])=>id!==DEMO_IDS.applied).flatMap(([id,versions])=>[...versions].reverse().map(v=>demoRecord(store,'svo',v.revision,id))),
  legacy:demoReferences(store,[{id:DEMO_IDS.applied}]).map(r=>({...r,programId:DEMO_IDS.program}))};
 const plan=inspectImportSnapshot(bundle,snapshot);
 // Local consistency marker only. This never substitutes the real server's plan or authorization.
 return {...plan,token:stableJson({bundle,rows:plan.rows})};
}
export function applyDemoImport(store:DemoStore,bundle:ImportBundle,reviewed:ImportPlan,now:string):{store:DemoStore;result:ImportPlan}{
 const current=demoImportPlan(store,bundle);if(current.token!==reviewed.token)throw {code:'40001'};if(!current.valid)throw {code:'22023'};
 const next=cloneDocument(store);
 for(const row of [...current.rows].sort((a,b)=>(a.kind==='lesson'?0:1)-(b.kind==='lesson'?0:1))){
  if(row.status!=='create'&&row.status!=='update')continue;
  const item=bundle.items[row.index] as ImportDraft;
  next[row.id]=[...(next[row.id]||[]),{revision:row.nextRevision!,document:cloneDocument(item.document),createdAt:now}].slice(-20);
 }
 if(Object.keys(next).length>64)throw Error('Restaure a demonstração antes de importar mais exemplos.');
 return {store:next,result:{...current,applied:true}};
}
