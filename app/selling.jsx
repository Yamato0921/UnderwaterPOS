import {useState,useMemo} from 'react'
import {Star,TrendingUp,LayoutGrid,Plus,SlidersHorizontal,X,Minus,ImagePlus} from 'lucide-react'
import {price} from './cost'
import {flavors,total} from './model'
import {tableName} from './tables'
import {title,availability,popularity,configuredLine,combine} from './sales'
import Art from './art'

export function Menu({s,shop,selected,groups,cat,C,Icon,show,place,choose,pending,order,admin,active}){
 const key='punto-stars-'+shop
 const [stars,setStars]=useState(()=>{
  try{const list=JSON.parse(localStorage.getItem(key));return Array.isArray(list)?list:[]}catch{return []}
 })
 const [mode,setMode]=useState(0)
 const free=useMemo(()=>s.available||availability(s),[s])
 const counts=useMemo(()=>s.ranking?Object.fromEntries(s.ranking.map((id,i)=>[id,s.ranking.length-i])):popularity(s),[s])
 const products=mode===1?selected.filter(p=>stars.includes(p.i)):mode===2?selected.filter(p=>counts[p.i]).sort((a,b)=>counts[b.i]-counts[a.i]):selected
 const lines=s.orders[place]||[],locked=lines.some(l=>l.basis)
 function star(i){
  const next=stars.includes(i)?stars.filter(n=>n!==i):[...stars,i]
  setStars(next)
  try{localStorage.setItem(key,JSON.stringify(next))}catch{alert('Los favoritos solo estarán disponibles durante esta sesión.')}
 }
 function pick(p){
  if(!p.price)return admin?show('edit',p):alert('Solicita el precio a administración.')
  if(locked)return alert('Termina de cobrar el producto compartido antes de editar.')
  if((!shop&&p.c===1)||p.addons?.length)return show('custom',{p})
  order(combine(lines,{...configuredLine(s,p.i,1),roundNo:active}))
 }
 return <>
 <div className="orderRail"><button className="chosen" onClick={()=>choose(place)}>{tableName(s,place)} · Ronda {active} · {price(total(lines))}</button>
 {pending.filter(p=>p!==place).map(p=><button key={p} onClick={()=>choose(p)}>{tableName(s,p)} <b>{price(total(s.orders[p]))}</b></button>)}</div>
 <div className="salesTabs">{[[LayoutGrid,'Catálogo'],[Star,'Favoritos'],[TrendingUp,'Más vendidos']].map(([I,label],i)=><button key={label} aria-pressed={mode===i} onClick={()=>{setMode(i);C(0)}}><I/>{label}</button>)}</div>
 <div className="cats" aria-label="Categorías">{groups.map((t,i)=><button key={t} aria-pressed={cat===i} className={cat===i?'chosen':''} onClick={()=>C(i)}>{t}</button>)}</div>
 <div className="catalogHeading"><div><h2>{mode===1?'Favoritos':mode===2?'Más vendidos':'Catálogo de productos'}</h2><p>{products.length} {products.length===1?'producto':'productos'}</p></div></div>
 <div className="grid menuCards">{products.map(p=>{
  const fav=stars.includes(p.i),left=free[p.i],qty=lines.filter(l=>l.i===p.i).reduce((a,l)=>a+l.qty,0)
  return <div className="menuItem" key={p.i}>
   <button className="product" disabled={left===0} onClick={()=>pick(p)}>
    <div className={'pic bg'+p.i%6}>{p.photo?<img src={p.photo} alt=""/>:p.c===7?<Icon className="generic"/>:<Art p={p}/>}</div>
    <div className="info"><b>{title(p)}</b><div className="between"><strong>{p.price?price(p.price):'Fijar precio'}</strong><i><Plus/></i></div></div>
   </button>
   <button className="starBtn" aria-label={'Favorito · '+title(p)} aria-pressed={fav} onClick={()=>star(p.i)}><Star fill={fav?'currentColor':'none'}/></button>
   {!!qty&&<span className="inOrder">× {qty}</span>}
   <button className="editLine" disabled={left===0||!p.price||locked} onClick={()=>show('custom',{p})}><SlidersHorizontal/>{left===0?'Agotado':p.addons?.length?'Extras':'Personalizar'}{left>0&&<span className={left<=3?"lowQty":""}>{left===1?"Queda 1":left<=3?"Quedan "+left:left+" disp."}</span>}</button>
  </div>
 })}</div>
 {!products.length&&<p>{mode===1?'Pulsa la estrella de un producto para guardarlo en este equipo.':mode===2?'Sin ventas para esta selección.':'No hay coincidencias en esta categoría.'}</p>}
 </>
}

export function Customize({s,shop,obj,lines,order,close,busy,active}){
 const {p,index}=obj,old=lines[index],needsFlavor=!shop&&p.c===1
 if(!p.price||p.hidden)return <div className="overlay"><div className="box modal"><p>El producto está oculto o sin precio. Revisa su ficha antes de editar el pedido.</p><button onClick={close}>Cerrar</button></div></div>
 const [flavor,F]=useState(old?.flavor||''),[note,N]=useState(old?.note||''),[qty,Q]=useState(1)
 const options=(p.addons||[]).map(i=>s.items[i]).filter(a=>a&&!a.hidden&&a.price>0)
 const [extras,A]=useState(()=>options.filter(a=>old?.extras?.includes(a.i)).map(a=>a.i))
 const line=configuredLine(s,p.i,qty,flavor,extras,note)
 function submit(e){
  e.preventDefault()
  const base=lines.map((l,j)=>j===index?{...l,qty:l.qty-qty}:l).filter(l=>l.qty)
  order(combine(base,{...line,roundNo:old?old.roundNo??1:active}))
 }
 return <div className="overlay"><form onSubmit={submit} className="box modal">
 <div className="between"><h2>{title(p)}</h2><button type="button" onClick={close} aria-label="Cerrar"><X/></button></div>
 <div className="between">Precio base<b>{price(p.price)}</b></div>
 {needsFlavor&&<><h3>Sabor</h3><div className="choices">{flavors.map(v=><button key={v} type="button" className={flavor===v?'chosen':''} onClick={()=>F(v)}>{v}</button>)}</div></>}
 {!!options.length&&<><h3>Extras por unidad</h3>{options.map(a=><label className="extraChoice" key={a.i}><input type="checkbox" checked={extras.includes(a.i)} onChange={e=>A(e.target.checked?[...extras,a.i]:extras.filter(id=>id!==a.i))}/>{title(a)}<b>+{price(a.price)}</b></label>)}</>}
 <label>Observaciones<input maxLength="120" placeholder="Sin cebolla, término medio…" value={note} onChange={e=>N(e.target.value)}/></label>
 <div className="between"><b>{old?'Unidades a modificar · '+old.qty:'Cantidad'}</b><div className="step"><button type="button" disabled={qty<=1} onClick={()=>Q(qty-1)}><Minus/></button>{qty}<button type="button" disabled={qty>=(old?.qty||99999)} onClick={()=>Q(qty+1)}><Plus/></button></div></div>
 <button className="primary full" disabled={busy||needsFlavor&&!flavor}>{old?'Guardar':'Agregar'} · {price(line.price*qty)}</button>
 </form></div>
}

export function RepeatRound({lines,order,close,busy,source,next}){
 const [qty,Q]=useState(()=>lines.map(l=>l.qty))
 const amount=lines.reduce((n,l,i)=>n+qty[i]*l.price,0)
 return <div className="overlay"><form className="box modal" onSubmit={e=>{
  e.preventDefault()
  order(lines.map((l,i)=>({...l,qty:qty[i],roundNo:next})))
 }}>
 <div className="between"><h2>Repetir ronda {source}</h2><button type="button" onClick={close} aria-label="Cerrar"><X/></button></div>
 <p>Se creará la ronda {next} con los precios actuales. Usa cero para omitir un producto.</p>
 {lines.map((l,i)=><label className="roundLine" key={i}>{l.name} {l.flavor} · {price(l.price)}<input type="number" min="0" max={99999} required value={qty[i]} onChange={e=>Q(qty.map((n,j)=>j===i?+e.target.value:n))}/></label>)}
 <button className="primary full" disabled={!amount||busy}>Agregar ronda · {price(amount)}</button>
 </form></div>
}

export function SaleSettings({s,d,set}){
 const [reading,R]=useState(false)
 async function photo(e){
  const file=e.target.files[0]
  if(!file)return
  R(true)
  try{
   const img=await createImageBitmap(file)
   const canvas=document.createElement('canvas'),scale=Math.min(1,460/Math.max(img.width,img.height))
   canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close()
   let data=canvas.toDataURL('image/jpeg',.76)
   if(data.length>120000)data=canvas.toDataURL('image/jpeg',.44)
   if(data.length>120000)throw Error()
   set('photo',data)
  }catch{alert('No se pudo cargar la foto. Prueba una imagen más pequeña.')}
  finally{R(false)}
 }
 const ids=d.addons||[]
 return <>
 <label className="photoPicker"><ImagePlus/>{reading?"Cargando foto…":d.photo?"Cambiar foto":"Agregar foto (opcional)"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={reading} onChange={photo}/></label>
 {d.photo&&<div className="between"><img src={d.photo} width="90" alt="Vista previa"/><button type="button" onClick={()=>set('photo','')}>Quitar foto</button></div>}
 <details className="fold"><summary>Extras del producto · {ids.length}</summary><p>Elige productos o recetas del catálogo. Cada adición aporta su propio precio, costo e inventario. Crea primero los ingredientes vendibles como productos, por ejemplo una porción de queso.</p>
 {ids.map(i=><div className="row" key={i}>{title(s.items[i])} · {price(s.items[i].price)}<button type="button" aria-label="Quitar adición" onClick={()=>set('addons',ids.filter(n=>n!==i))}><X/></button></div>)}
 <label>Añadir opción<select value="" onChange={e=>set('addons',[...ids,+e.target.value])}><option value="" disabled>Elegir del catálogo</option>{s.items.filter(p=>p.i!==d.i&&p.price&&!p.hidden&&!ids.includes(p.i)).map(a=><option key={a.i} value={a.i}>{title(a)} · {price(a.price)}</option>)}</select></label>
 </details></>
}
