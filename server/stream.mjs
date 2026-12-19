const shopStreams = new Map()
const qrStreams = new Map()

function sendEvent(res, event, data) {
 try {
  res.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n')
 } catch {}
}

setInterval(() => {
 for (const clients of shopStreams.values()) {
  for (const client of clients) {
   try { client.res.write(': ping\n\n') } catch {}
  }
 }
 for (const clients of qrStreams.values()) {
  for (const client of clients) {
   try { client.res.write(': ping\n\n') } catch {}
  }
 }
}, 20000).unref()

export function subscribeShop(req, res, user) {
 res.writeHead(200, {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store',
  'Connection': 'keep-alive',
  'X-Accel-Buffering': 'no'
 })
 res.write(': connected\n\n')
 const shop = user.shop
 if (!shopStreams.has(shop)) shopStreams.set(shop, new Set())
 const entry = { res, userId: user.id }
 shopStreams.get(shop).add(entry)
 sendEvent(res, 'ready', { shop, time: Date.now() })
 req.on('close', () => {
  const set = shopStreams.get(shop)
  if (!set) return
  set.delete(entry)
  if (!set.size) shopStreams.delete(shop)
 })
}

export function subscribeQR(req, res, { shop, place, trackingToken }) {
 res.writeHead(200, {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store',
  'Connection': 'keep-alive',
  'X-Accel-Buffering': 'no'
 })
 res.write(': connected\n\n')
 if (!qrStreams.has(trackingToken)) qrStreams.set(trackingToken, new Set())
 const entry = { res, shop, place, trackingToken }
 qrStreams.get(trackingToken).add(entry)
 sendEvent(res, 'ready', { ok: true, time: Date.now() })
 req.on('close', () => {
  const set = qrStreams.get(trackingToken)
  if (!set) return
  set.delete(entry)
  if (!set.size) qrStreams.delete(trackingToken)
 })
}

export function broadcastShop(shop, payload) {
 const staff = shopStreams.get(shop)
 if (staff) {
  for (const client of staff) sendEvent(client.res, 'sync', payload)
 }
 for (const clients of qrStreams.values()) {
  for (const client of clients) {
   if (client.shop === shop && (!payload.place || client.place === payload.place)) {
    sendEvent(client.res, 'order', {
     rev: payload.rev,
     eventType: payload.eventType,
     place: payload.place,
     time: payload.time || Date.now()
    })
   }
  }
 }
}
