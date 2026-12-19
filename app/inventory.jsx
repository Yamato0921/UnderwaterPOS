import {useState} from 'react'
import {price} from './cost'
import {normalize} from './sales'
import {stockLabel,packLabel,formatQty,inventoryRows} from './measures'

export default function Inventory({s,q,show}){
 const [group,G]=useState('Todos')
 const choices={Todos:r=>true,Peso:r=>r.unit==='g',Volumen:r=>r.unit==='ml',Unidades:r=>r.unit==='ud',Agotados:r=>r.free===0,'En pedidos':r=>r.reserved>0,'Sin cantidad registrada':r=>r.free==null}
 const rows=inventoryRows(s).filter(r=>choices[group](r)&&normalize(r.name+' '+(r.a.pack?packLabel(r.a.pack):'')).includes(normalize(q)))
 const value=rows.reduce((v,r)=>v+(r.a.stock||0)*(r.cost||0),0)
 const missing=rows.filter(r=>r.free==null||r.cost==null).length
 return <section className="measureStock">
  <div className="tools">{Object.keys(choices).map(k=><button key={k} className={group===k?'chosen':''} onClick={()=>G(k)}>{k}</button>)}</div>
  <div className="measurePreview"><div className="between"><b>Valor del inventario · {rows.length} artículos</b><b>{price(value)}</b></div>
   <small>Incluye lo reservado en pedidos abiertos. El disponible ya descuenta esa reserva.</small>
   {!!missing&&<small>Sin cantidad o costo registrado · {missing} artículos excluidos del valor.</small>}
  </div>
  {rows.map(({a,key,mat,unit,name,reserved,free,cost})=><button className="stockEntry" key={key} onClick={()=>show(mat?'material':'edit',a)}>
   <span><b>{name}</b><small>{mat?'Ingrediente o material':'Producto sin receta'} · {a.pack?packLabel(a.pack):unit}</small></span>
   <span>En inventario <b>{stockLabel(a)}</b><small>En pedidos · {formatQty(reserved)} {unit}</small></span>
   <span className={free===0?'outOfStock':''}>Disponible <b>{free==null?'Sin cantidad registrada':formatQty(free)+' '+unit}</b><small>{cost==null?'Costo pendiente':price(cost)+' / '+unit}</small></span>
  </button>)}
  {!rows.length&&<p>No hay artículos para esta selección.</p>}
 </section>
}
