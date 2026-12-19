import {useState} from 'react'
import {X,Printer} from 'lucide-react'
import {price,category} from './cost'
import {cats} from './model'
import {availability,title} from './sales'

export default function MenuPreview({s,close}){
 const [group,G]=useState('Todos')
 const free=s.available||availability(s),items=s.items.filter(p=>!p.hidden&&p.price>0)
 const groups=['Todos',...new Set(items.map(p=>category(p,cats)))]
 const visible=items.filter(p=>group==='Todos'||category(p,cats)===group)
 return <div className="overlay"><section className="box modal wide menuPreview" role="dialog" aria-modal="true" aria-label="Vista previa del menú">
  <div className="between previewControls"><small>Vista previa del menú</small><button onClick={close} aria-label="Cerrar"><X/></button></div>
  <header><small>MENÚ DIGITAL</small><h2>{s.name}</h2></header>
  <div className="cats previewControls">{groups.map(g=><button key={g} aria-pressed={group===g} className={group===g?'chosen':''} onClick={()=>G(g)}>{g}</button>)}</div>
  <div className="previewItems">{visible.map(p=><article key={p.i}>
   {p.photo&&<img src={p.photo} alt=""/>}<div><b>{title(p)}</b>{p.description&&<p>{p.description}</p>}<strong>{price(p.price)}</strong><small>{free[p.i]===0?'Agotado':'Disponible'}</small></div>
  </article>)}</div>
  {!visible.length&&<p>No hay productos publicados.</p>}
  <button className="previewControls" onClick={()=>window.print()}><Printer/>Imprimir menú</button>
 </section></div>
}
