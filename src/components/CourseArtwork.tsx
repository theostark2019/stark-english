import {PORTALS, type PortalSlug} from '@/lib/course-portals';

export function CourseArtwork({slug,variant=0,mini=false}:{slug:PortalSlug;variant?:number;mini?:boolean}){
 return <span className={'stream-art art-'+slug+' art-variant-'+(variant%4)+(mini?' art-mini':'')} aria-hidden="true">
  <svg viewBox="0 0 180 120" className="stream-art-svg" focusable="false">
   {slug==='med-english'?<>
    <path d="M36 19 Q18 20 19 40 L19 63 Q19 87 51 88 Q83 88 83 63 L83 29" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" opacity=".7"/>
    <circle cx="84" cy="25" r="10" fill="none" stroke="currentColor" strokeWidth="4"/>
    <circle cx="41" cy="20" r="7" fill="currentColor"/>
    <path d="M52 88 Q52 108 92 101 Q119 96 119 76" stroke="currentColor" strokeWidth="5" fill="none"/>
    <circle cx="121" cy="70" r="15" fill="currentColor" opacity=".5"/>
    <path d="M109 70 H132 M121 58 V82" stroke="#e4ffff" strokeWidth="4" strokeLinecap="round"/>
    <path d="M32 52 H47 L54 43 L62 62 L70 51 H90" stroke="#e4ffff" strokeWidth="2" opacity=".8" fill="none"/>
   </>:slug==='agroenglish'?<>
    <circle cx="133" cy="32" r="21" fill="currentColor" opacity=".25"/>
    <path d="M0 88 Q35 56 83 82 Q130 56 180 70 V120 H0Z" fill="currentColor" opacity=".22"/>
    <path d="M0 103 Q50 75 95 100 Q130 83 180 92 V120 H0Z" fill="currentColor" opacity=".29"/>
    <path d="M71 105 V38 M71 65 Q46 37 35 49 Q39 68 71 70 M71 54 Q92 31 113 43 Q101 62 71 65" fill="none" stroke="#ebffd6" strokeWidth="4" strokeLinecap="round"/>
   </>:slug==='business-english'?<>
    <rect x="25" y="54" width="41" height="61" rx="2" fill="currentColor" opacity=".3"/>
    <rect x="67" y="19" width="44" height="96" rx="2" fill="currentColor" opacity=".47"/>
    <rect x="113" y="45" width="43" height="70" rx="2" fill="currentColor" opacity=".3"/>
    {[34,47,80,95,126,143].map((x,i)=><g key={x}>
     <rect x={x} y={i===2||i===3?35:65} width="7" height="7" rx="1" fill="#fff0bf" opacity=".8"/>
     <rect x={x} y={i===2||i===3?53:83} width="7" height="7" rx="1" fill="#fff0bf" opacity=".55"/>
    </g>)}
    <path d="M28 36 L52 22 L78 31 L102 8 L132 21" fill="none" stroke="#fff0b7" strokeWidth="3"/>
   </>:<>
    <circle cx="90" cy="59" r="40" stroke="currentColor" strokeWidth="4" fill="currentColor" fillOpacity=".15"/>
    <path d="M50 59 H130 M90 19 Q52 57 90 99 M90 19 Q128 57 90 99 M60 34 Q90 50 120 34 M60 83 Q90 67 120 83" stroke="#ffe3d3" strokeWidth="2" fill="none" opacity=".9"/>
    <path d="M129 14 Q155 17 155 39 L143 53 L128 44" fill="currentColor" opacity=".55"/>
   </>}
  </svg>
  <span className="stream-art-symbol">{PORTALS[slug].icon}</span>
 </span>;
}
