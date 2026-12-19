import { total } from './model.js'
import { roundsOf, numberOf } from './rounds.js'

export const ORDER_CHANNELS = {
 pos: 'Punto de venta',
 mesa: 'Mesa',
 qr: 'Código QR',
 mostrador: 'Mostrador',
 para_llevar: 'Para llevar'
}

export const PREP_STATUSES = [
 'recibido',
 'pendiente_aceptacion',
 'aceptado',
 'en_preparacion',
 'listo',
 'entregado',
 'cancelado'
]

export const PREP_LABELS = {
 recibido: 'Recibido',
 pendiente_aceptacion: 'Pendiente de aceptación',
 aceptado: 'Aceptado',
 en_preparacion: 'En preparación',
 listo: 'Listo',
 entregado: 'Entregado',
 cancelado: 'Cancelado'
}

export const PAYMENT_STATUSES = [
 'pendiente',
 'parcial',
 'pagado',
 'reembolsado',
 'anulado'
]

export const PAYMENT_LABELS = {
 pendiente: 'Pendiente',
 parcial: 'Parcialmente pagado',
 pagado: 'Pagado',
 reembolsado: 'Reembolsado',
 anulado: 'Anulado'
}

export function inferChannel(place, explicit) {
 if (explicit && Object.hasOwn(ORDER_CHANNELS, explicit)) return explicit
 if (place === 'Mostrador') return 'mostrador'
 if (place === 'Para llevar') return 'para_llevar'
 return 'mesa'
}

export function derivePrepStatus(s, place) {
 const meta = s.orderMeta?.[place]
 const lines = s.orders?.[place] || []
 if (!lines.length && !meta) return 'entregado'
 const tickets = (s.tickets || []).filter(t => t.place === place && t.qty > 0 && (t.open || t.stage === 3))
 const active = tickets.filter(t => t.open && t.stage < 3)
 if (active.some(t => t.stage === 0 && t.pendingAccept)) return 'pendiente_aceptacion'
 if (active.some(t => t.stage === 0 && !t.accepted)) return 'recibido'
 if (active.some(t => t.stage === 0 && t.accepted)) return 'aceptado'
 if (active.some(t => t.stage === 1)) return 'en_preparacion'
 if (active.some(t => t.stage === 2)) return 'listo'
 const orderId = meta?.orderId
 const orderTickets = orderId ? tickets.filter(t => t.orderId === orderId) : tickets
 if (orderTickets.length && orderTickets.every(t => t.stage === 3)) return 'entregado'
 return meta?.prepStatus || 'recibido'
}

export function derivePaymentStatus(s, place) {
 const lines = s.orders?.[place] || []
 if (!lines.length) return 'pagado'
 return s.paid?.[place]?.length ? 'parcial' : 'pendiente'
}

export function orderSummary(s, place) {
 const lines = s.orders?.[place] || []
 const meta = s.orderMeta?.[place]
 const paidIds = new Set(s.paid?.[place] || [])
 const paidSales = paidIds.size ? s.log.filter(x => paidIds.has(x.id) && !x.voided) : []
 const rounds = roundsOf(lines, paidSales, s.service?.[place]?.since)
 const pendingTotal = total(lines)
 const paidTotal = paidSales.reduce((acc, x) => acc + x.value, 0)
 const prepStatus = derivePrepStatus(s, place)
 const paymentStatus = derivePaymentStatus(s, place)
 const channels = meta?.channels || (lines.length ? [inferChannel(place)] : [])
 return {
  orderId: meta?.orderId || null,
  number: meta?.number || null,
  place,
  channel: meta?.channel || inferChannel(place),
  channels,
  hasQR: channels.includes('qr') || (s.tickets || []).some(t => t.open && t.place === place && t.channel === 'qr'),
  prepStatus,
  prepLabel: PREP_LABELS[prepStatus] || prepStatus,
  paymentStatus,
  paymentLabel: PAYMENT_LABELS[paymentStatus] || paymentStatus,
  pendingTotal,
  paidTotal,
  grossTotal: pendingTotal + paidTotal,
  rounds,
  roundMeta: meta?.roundMeta || {},
  createdAt: meta?.createdAt || s.service?.[place]?.since || null,
  updatedAt: meta?.updatedAt || null
 }
}

export function syncOrderMeta(s, e) {
 s.orderMeta ??= {}
 s.orderSeq ??= 0
 s.closedOrders ??= []
 const p = e.place
 if (!p) return
 if (e.type === 'order') {
  if (!e.lines?.length) {
   const prev = s.orderMeta[p]
   if (prev) {
    s.closedOrders.unshift({
     ...prev,
     prepStatus: 'cancelado',
     paymentStatus: s.paid?.[p]?.length ? 'parcial' : 'anulado',
     closedAt: e.time,
     reason: e.reason || ''
    })
    if (s.closedOrders.length > 120) s.closedOrders.length = 120
   }
   delete s.orderMeta[p]
   return
  }
  const channel = inferChannel(p, e.channel)
  let meta = s.orderMeta[p]
  if (!meta) {
   s.orderSeq += 1
   meta = {
    orderId: 'ORD-' + s.orderSeq,
    number: s.orderSeq,
    place: p,
    channel,
    channels: [channel],
    roundMeta: {},
    prepStatus: e.qrRequireAccept ? 'pendiente_aceptacion' : 'recibido',
    paymentStatus: 'pendiente',
    createdAt: e.time,
    updatedAt: e.time
   }
   s.orderMeta[p] = meta
  } else {
   if (!meta.channels.includes(channel)) meta.channels.push(channel)
   meta.updatedAt = e.time
  }
  for (const l of e.lines) {
   const rn = numberOf(l)
   if (!meta.roundMeta[rn]) {
    meta.roundMeta[rn] = {
     channel,
     createdAt: l.roundAt || e.time,
     actor: e.actor || '',
     actorType: channel === 'qr' ? 'customer' : 'staff',
     ...(e.customerName ? { customerName: e.customerName } : {}),
     ...(e.customerNote ? { note: e.customerNote } : {})
    }
   }
  }
  meta.prepStatus = derivePrepStatus(s, p)
  meta.paymentStatus = derivePaymentStatus(s, p)
 } else if (e.type === 'table' && e.action === 'transfer') {
  const srcMeta = s.orderMeta[p]
  const destMeta = s.orderMeta[e.to]
  if (!srcMeta) return
  const movedLines = e.moved || e.selected || []
  if (!e.remaining?.length) delete s.orderMeta[p]
  if (!destMeta) {
   s.orderMeta[e.to] = {
    ...srcMeta,
    place: e.to,
    updatedAt: e.time,
    roundMeta: { ...srcMeta.roundMeta }
   }
   if (e.remaining?.length) {
    // Source still remains open, keep original orderMeta on source and assign new orderId to split destination
    s.orderSeq += 1
    s.orderMeta[e.to].orderId = 'ORD-' + s.orderSeq
    s.orderMeta[e.to].number = s.orderSeq
   }
  } else {
   for (const ch of srcMeta.channels || []) {
    if (!destMeta.channels.includes(ch)) destMeta.channels.push(ch)
   }
   for (const l of movedLines) {
    const rn = numberOf(l)
    if (!destMeta.roundMeta[rn]) {
     destMeta.roundMeta[rn] = {
      channel: srcMeta.channel,
      createdAt: l.roundAt || e.time,
      actor: e.actor || 'Traslado'
     }
    }
   }
   destMeta.updatedAt = e.time
  }
 } else if (e.type === 'sale') {
  const meta = s.orderMeta[p]
  if (!e.remaining?.length) {
   if (meta) {
    s.closedOrders.unshift({
     ...meta,
     prepStatus: derivePrepStatus(s, p),
     paymentStatus: 'pagado',
     bill: e.bill,
     closedAt: e.time
    })
    if (s.closedOrders.length > 120) s.closedOrders.length = 120
    delete s.orderMeta[p]
   }
  } else if (meta) {
   meta.paymentStatus = 'parcial'
   meta.updatedAt = e.time
  }
 } else if (e.type === 'void') {
  const sale = s.log?.find(x => x.id === e.ref)
  const target = sale?.place || p
  if (target && s.orders?.[target]?.length) {
   if (!s.orderMeta[target]) {
    s.orderSeq += 1
    s.orderMeta[target] = {
     orderId: sale?.orderId || 'ORD-' + s.orderSeq,
     number: s.orderSeq,
     place: target,
     channel: inferChannel(target, sale?.channel),
     channels: sale?.channels || [inferChannel(target)],
     roundMeta: {},
     prepStatus: derivePrepStatus(s, target),
     paymentStatus: derivePaymentStatus(s, target),
     createdAt: sale?.time || e.time,
     updatedAt: e.time
    }
   } else {
    s.orderMeta[target].paymentStatus = derivePaymentStatus(s, target)
    s.orderMeta[target].updatedAt = e.time
   }
  }
 } else if (e.type === 'staff' && e.kind === 'consume' && p) {
  delete s.orderMeta[p]
 } else if (e.type === 'kitchen') {
  if (s.orderMeta[p]) {
   s.orderMeta[p].prepStatus = derivePrepStatus(s, p)
   s.orderMeta[p].updatedAt = e.time
  }
 }
}
