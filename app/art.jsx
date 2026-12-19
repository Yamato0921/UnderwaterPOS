export default function Art({p}){
let k=p.i%3,c=p.c,a=['#ff476a','#8d56ef','#00bfa6'][k],b=['#ffb348','#ff72b2','#c1ea38'][k]
return <svg viewBox="0 0 150 110" aria-hidden="true" className="art">
<ellipse cx="75" cy="98" rx="40" ry="5" fill="#192544" opacity=".13"/>
<g stroke="#222445" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
<path d="M20 33l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM124 62l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="white" strokeWidth="1.6"/>
{c===1?<g transform={'translate(0 '+(2-k)*7+') rotate(8 75 62) scale(1 '+(.85+.075*k)+')'}>
<path d="M79 44L91 8h22v6H96L85 46" fill="white"/>
<path d="M46 45Q42 33 53 30Q54 17 67 19Q76 9 85 21Q98 16 99 30Q109 31 104 45" fill={b}/>
<path d="M45 43h60l-9 50q-20 8-42 0z" fill={a}/>
<path d="M50 56q15 8 30 0t21 0l-3 14q-15-5-24 1t-22 0" fill={b} stroke="none"/>
<rect x="42" y="40" width="66" height="8" rx="4" fill="white"/>
<path d="M56 53l5 32M59 30l4-4M72 22h4" stroke="white" strokeWidth="4"/>
<circle cx="77" cy="68" r="13" fill="white"/><path d="M68 69q4-5 9-1t8-2" fill="none"/>
<circle cx="100" cy="33" r="14" fill="#98d948"/><circle cx="100" cy="33" r="10" fill="#e7ff82" stroke="white"/><path d="M100 24v18m-9-9h18m-15-6 12 12m0-12-12 12" stroke="white" strokeWidth="1.5"/>
</g>:c===2?<g transform="rotate(-6 75 55)">
<rect x="32" y="70" width="86" height="24" rx="12" fill="#ffae42"/>
<rect x="29" y="61" width="92" height="19" rx="10" fill="#9b462e"/>
<path d="M30 58h90l-17 13-17-4-20 9z" fill="#ffda33"/>
<rect x="32" y="48" width="86" height="14" rx="7" fill="#ff593d"/>
<path d="M33 40q-16 13 1 15t16-4q9 14 21 1 17 12 23 0 15 11 26 0l-4-12z" fill="#8acc40"/>
{k===1&&<rect x="31" y="34" width="88" height="13" rx="7" fill="#94462a"/>}
<path d="M30 41Q32 12 75 12t45 29q-40 8-90 0" fill={k===2?'#e88a32':'#ffae42'}/>
<path d="M47 30l5-4m10-5 4 1m10 9 4-3m10-5 3 2m10 6 3 2M43 86h18" stroke="#fff4c4" strokeWidth="3"/>
</g>:c===3?<g transform="rotate(-27 75 55)">
<rect x="21" y="26" width="108" height="55" rx="25" fill="#ffbf57"/>
<rect x="15" y="34" width="120" height="32" rx="16" fill="#ef5943"/>
<path d="M29 51q7-20 16 0t16 0 16 0 16 0 16 0 14 0" stroke="#ffec45" fill="none" strokeWidth="6"/>
<rect x="23" y="60" width="104" height="27" rx="13" fill="#ffac47"/><path d="M35 69h42" stroke="#ffe498" strokeWidth="4"/>
</g>:c===6?<g><rect x="89" y="37" width="26" height="40" rx="10" fill="none" strokeWidth="8"/><rect x="43" y="27" width="55" height="66" rx="8" fill="#ffb524"/><path d="M55 44v37m16-36v36m15-36v36" stroke="#fff399" strokeWidth="6"/><path d="M43 49q-17-23 0-26 2-17 19-8 12-11 21 2 21-5 19 15t-21 3q-11 10-20 0v15q-10 12-11-6z" fill="white"/></g>:<g>{[0,1,2,3,4,5,6].map(j=><rect key={j} x="68" y={12+j%3*7} width="14" height="68" rx="3" fill={j%2?'#ffbb23':'#ffe563'} transform={'rotate('+(j-3)*12+' 75 82)'}/>)}<path d="M29 46q46 18 92 0l-12 44q-32 10-68 0z" fill={a}/><path d="M58 70q8-9 17 0t17 0" fill="none" stroke="white" strokeWidth="5"/></g>}
</g></svg>}
