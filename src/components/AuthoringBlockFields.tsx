'use client';
import {BLOCK_DATA_SCHEMAS,blockArray,blockObject,blockText,emptyBlockValue,replaceChoiceOptions,type FieldRule} from '@/lib/authoring-blocks';
import {moveItem} from '@/lib/authoring-editor';
import type {AuthoringBlock,JsonValue} from '@/lib/authoring';

type Props={rule:FieldRule;value:JsonValue|undefined;path:string;change:(value:JsonValue|undefined,group:string)=>void;blocks:AuthoringBlock[];row?:Record<string,JsonValue>};
function Field({rule,value,path,change,blocks,row}:Props){
 const label=rule.label||'Conteúdo';
 if(rule.type==='object'){
  const data=blockObject(value)?value:{};
  return <div className="ae-fields">{Object.entries(rule.fields||{}).map(([key,child])=><Field key={key} rule={child} value={data[key]} path={path+'.'+key} blocks={blocks} row={data} change={(next,group)=>{
   const updated={...data};if(next===undefined)delete updated[key];else updated[key]=next;
   if(key==='options'&&rule.fields?.correctIndex?.ui==='answer')Object.assign(updated,replaceChoiceOptions(data,blockArray(next).map(blockText)));
   change(updated,group);
  }}/>)}</div>;
 }
 if(rule.type==='array'){
  const values=blockArray(value);
  if(rule.item?.type==='string')return <label className="ae-field ae-field-wide">{label}<textarea rows={Math.min(8,Math.max(3,values.length+1))} value={values.map(blockText).join('\n')} maxLength={(rule.maxItems||100)*((rule.item.maxLength||1000)+1)}
   onChange={e=>change(e.target.value===''?[]:e.target.value.split('\n'),path)}
   onBlur={()=>{if(!path.endsWith('.options'))change(values.map(v=>blockText(v).trim()).filter(Boolean),path);}}/><small>Uma entrada por linha · até {rule.maxItems||100} entradas.</small></label>;
  return <section className="ae-rows ae-field-wide"><div className="ae-section-title"><h4>{label}</h4><span>{values.length}/{rule.maxItems||100}</span></div>
   {values.map((entry,index)=><article className="ae-row" key={index}><div className="ae-row-top"><strong>Item {index+1}</strong><div className="ae-icon-actions">
    <button type="button" aria-label={'Subir item '+(index+1)+' de '+label} disabled={index===0} onClick={()=>change(moveItem(values,index,-1),path+':move')}>↑</button>
    <button type="button" aria-label={'Descer item '+(index+1)+' de '+label} disabled={index===values.length-1} onClick={()=>change(moveItem(values,index,1),path+':move')}>↓</button>
    <button type="button" className="ae-danger" aria-label={'Remover item '+(index+1)+' de '+label} onClick={()=>change(values.filter((_,i)=>i!==index),path+':remove')}>Remover</button>
   </div></div><Field rule={rule.item!} value={entry} path={path+'.'+index} blocks={blocks} change={(next,group)=>change(values.map((v,i)=>i===index?next as JsonValue:v),group)}/></article>)}
   {!values.length&&<p className="au-muted">Adicione o primeiro item deste bloco.</p>}
   <button type="button" className="ae-secondary" disabled={values.length>=(rule.maxItems||100)} onClick={()=>change([...values,emptyBlockValue(rule.item!)],path+':add')}>{rule.addLabel||'Adicionar item'}</button>
  </section>;
 }
 if(rule.type==='boolean')return <label className="ae-check"><input type="checkbox" checked={typeof value==='boolean'?value:rule.default===true} onChange={e=>change(e.target.checked,path)}/>{label}</label>;
 if(rule.type==='reference')return <label className="ae-field ae-field-wide">{label}<select value={blockText(value)} onChange={e=>change(e.target.value||undefined,path)}><option value="">Cartões próprios</option>{blocks.filter(b=>b.type==='vocabulary').map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</select><small>A origem reutiliza os termos do bloco selecionado. A revisão acumulada será integrada ao player na etapa 4.</small></label>;
 if(rule.type==='enum')return <label className="ae-field">{label}<select value={blockText(value)} onChange={e=>change(e.target.value||undefined,path)}><option value="">Selecione</option>{(rule.choices||[]).map((v,i)=><option key={v} value={v}>{rule.choiceLabels?.[i]||v}</option>)}</select></label>;
 if(rule.ui==='answer'){
  const options=blockArray(row?.options);
  return <label className="ae-field">{label}<select value={typeof value==='number'?String(value):''} onChange={e=>change(e.target.value===''?null:Number(e.target.value),path)}><option value="">Selecione o gabarito</option>{options.map((text,i)=><option key={i} value={i}>{i+1}. {blockText(text).slice(0,120)||'Alternativa a preencher'}</option>)}</select><small>O gabarito é conferido contra as alternativas ao salvar.</small></label>;
 }
 if(rule.type==='integer')return <label className="ae-field">{label}<input type="number" min={rule.min} max={rule.max} step="1" value={typeof value==='number'?value:''} placeholder={rule.default!=null?String(rule.default):undefined} onChange={e=>change(e.target.value===''?undefined:Number(e.target.value),path)}/></label>;
 return <label className={'ae-field'+(rule.multiline?' ae-field-wide':'')}>{label}{rule.multiline?<textarea rows={5} maxLength={rule.maxLength} value={blockText(value)} onChange={e=>change(e.target.value,path)}/>:
  <input type={rule.type==='url'?'url':'text'} maxLength={rule.maxLength} value={blockText(value)} placeholder={rule.type==='url'?'https://…':undefined} onChange={e=>change(e.target.value,path)}/>}
  {rule.type==='url'&&<small>Use o endereço HTTPS do arquivo hospedado. O envio de arquivos será tratado com a gestão de mídias.</small>}
 </label>;
}
export function AuthoringBlockFields({block,blocks,onChange}:{block:AuthoringBlock;blocks:AuthoringBlock[];onChange:(block:AuthoringBlock,group:string)=>void}){
 const rule=BLOCK_DATA_SCHEMAS[block.type];
 return <div className="ae-block-fields"><div className="ae-fields">
  <label className="ae-field">Título do bloco<input value={block.title} maxLength={100} onChange={e=>onChange({...block,title:e.target.value},block.id+':title')}/></label>
  <label className="ae-field ae-field-wide">Orientação para o aluno<textarea rows={3} value={block.instructions} maxLength={5000} onChange={e=>onChange({...block,instructions:e.target.value},block.id+':instructions')}/></label>
 </div><Field rule={rule} value={block.data} path={block.id+'.data'} blocks={blocks} change={(data,group)=>onChange({...block,data:data as Record<string,JsonValue>},group)}/></div>;
}
