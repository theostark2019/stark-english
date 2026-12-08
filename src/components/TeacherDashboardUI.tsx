'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import type {FinanceMonth} from '@/lib/teacher-dashboard';
export function TeacherDialog({title,onClose,children,notice}:{title:string;onClose:()=>void;children:ReactNode;notice?:string}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close();},[]);
 return <dialog ref={ref} className="td-modal" aria-labelledby="td-modal-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}><div className="td-modal-inner"><header><h2 id="td-modal-title">{title}</h2><button type="button" className="td-quiet" onClick={onClose} aria-label="Fechar janela">Fechar ×</button></header>{notice&&<p className="td-form-error" role="alert">{notice}</p>}{children}</div></dialog>;
}
const compact=(cents:number)=>new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1}).format(cents/100);
export function TeacherFinanceChart({months,label}:{months:FinanceMonth[];label:string}){
 const values=months.flatMap(m=>[m.grossCents,m.netCents]).filter((v):v is number=>v!==null);
 if(!values.length)return <p className="td-empty">Registre suas previsões para visualizar a evolução.</p>;
 const max=Math.max(1,...values),min=Math.min(0,...values),range=max-min,width=620,height=190,left=60,plot=520,base=155,top=15;
 const y=(v:number)=>base-(v-min)/range*(base-top),zero=y(0),slot=plot/months.length;
 return <div className="td-chart"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}><title>{`${label}. Valores detalhados na tabela abaixo.`}</title><line x1={left} x2={left+plot} y1={zero} y2={zero} stroke="#567482"/><text x={left-10} y={top+4} textAnchor="end">{compact(max)}</text><text x={left-10} y={zero+4} textAnchor="end">0</text>{min<0&&<text x={left-10} y={base} textAnchor="end">{compact(min)}</text>}{months.map((m,i)=>{const x=left+i*slot+slot*.2;return <g key={m.month}>{m.grossCents!==null&&<rect x={x} y={y(m.grossCents)} width={slot*.24} height={Math.max(1,Math.abs(zero-y(m.grossCents)))} rx="3" fill="#eac47e" opacity={m.estimated?0.65:1}/>}{m.netCents!==null&&<rect x={x+slot*.29} y={Math.min(zero,y(m.netCents))} width={slot*.24} height={Math.max(1,Math.abs(zero-y(m.netCents)))} rx="3" fill={m.netCents<0?'#ef9f9f':'#79c8b6'} opacity={m.estimated?0.65:1}/>}<text x={x+slot*.26} y="179" textAnchor="middle">{new Date(m.month+'-01T12:00:00Z').toLocaleDateString('pt-BR',{month:'short'})}</text></g>;})}</svg><div className="td-chart-legend"><span><i/>Faturamento {months[0]?.estimated?'previsto':''}</span><span><i/>Líquido {months[0]?.estimated?'estimado':'de caixa'}</span></div></div>;
}
