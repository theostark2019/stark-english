'use client';

import {useEffect, useRef} from 'react';

export type IconName = 'home' | 'users' | 'crm' | 'book' | 'offer' | 'enrollment' | 'finance' | 'search' | 'plus' | 'close' | 'check' | 'clock' | 'more' | 'play' | 'chevron' | 'shield' | 'menu' | 'reset';
const paths: Record<IconName, React.ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v2"/></>,
  crm: <><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/></>,
  book: <><path d="M12 5C8 2 4 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-2-1-6-2-10 1Zm0 0v16"/></>,
  offer: <><path d="m3 3 9 1 9 9-8 8-9-9Z"/><circle cx="8" cy="8" r="1"/></>,
  enrollment: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9 3h6v4H9zM8 13l2 2 5-5"/></>,
  finance: <><rect x="2" y="5" width="20" height="15" rx="3"/><path d="M2 10h20M16 15h2M6 2v3"/></>,
  search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>, close: <path d="m6 6 12 12M18 6 6 18"/>,
  check: <path d="m5 12 4 4L19 6"/>, clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  play: <><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/></>, chevron: <path d="m9 5 7 7-7 7"/>,
  shield: <><path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z"/><path d="m8 11 3 3 5-5"/></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>, reset: <><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/></>,
};
export function Icon({name, size = 20}: {name: IconName; size?: number}) {return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;}
export function Badge({children, tone = 'neutral'}: {children: React.ReactNode; tone?: 'green' | 'amber' | 'blue' | 'red' | 'neutral'}) {return <span className={`mg-badge mg-badge-${tone}`}>{children}</span>;}
export function Field({label, children, wide = false}: {label: string; children: React.ReactNode; wide?: boolean}) {return <label className={`mg-field${wide ? ' mg-field-wide' : ''}`}><span>{label}</span>{children}</label>;}
export function Empty({title, text, children}: {title: string; text: string; children?: React.ReactNode}) {return <div className="mg-empty"><span className="mg-empty-icon"><Icon name="book" size={28}/></span><h3>{title}</h3><p>{text}</p>{children}</div>;}
export function Dialog({title, subtitle, children, onClose, wide = false}: {title: string; subtitle?: string; children: React.ReactNode; onClose: () => void; wide?: boolean}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const selectors = 'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]';
    const frame = requestAnimationFrame(() => (ref.current?.querySelector('input,textarea,select') as HTMLElement | null)?.focus());
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;
      const nodes = [...(ref.current?.querySelectorAll<HTMLElement>(selectors) || [])].filter(node => node.offsetParent !== null);
      if (!nodes.length) return;
      if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === nodes.at(-1)) { event.preventDefault(); nodes[0].focus(); }
    }
    document.addEventListener('keydown', keydown);
    return () => {cancelAnimationFrame(frame); document.body.style.overflow = original; document.removeEventListener('keydown', keydown); previous?.focus();};
  }, [onClose]);
  return <div className="mg-dialog-backdrop" onMouseDown={event => {if(event.target === event.currentTarget) onClose();}}>
    <section ref={ref} className={`mg-dialog${wide ? ' mg-dialog-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="mg-dialog-title" tabIndex={-1}>
      <div className="mg-dialog-header"><div><h2 id="mg-dialog-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="mg-icon-button" onClick={onClose} aria-label="Fechar janela"><Icon name="close"/></button></div>
      {children}
    </section>
  </div>;
}
