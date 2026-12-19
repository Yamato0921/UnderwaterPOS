export const ROLE_LABELS = {
 superadmin: 'Superadministrador',
 admin: 'Administrador',
 cajero: 'Cajera',
 mesero: 'Mesero'
}

const ADMIN_RIGHTS = [
 'revise', 'staff', 'open', 'close', 'cashMove', 'order', 'sale', 'item',
 'expense', 'void', 'material', 'example', 'shop', 'purchase', 'supplier',
 'table', 'kitchen', 'promo', 'historical'
]

export const DEFAULT_SHOP_SETTINGS = {
 currency: 'COP',
 timezone: 'America/Bogota',
 qrRequireAccept: true,
 cashierCanOpenClose: false,
 cashierCanDiscount: false,
 maxCashierDiscountPct: 10,
 lowStockThreshold: 5,
 soundNotifications: true,
 paymentMethods: ['Efectivo', 'Nequi', 'Transferencia', 'Tarjeta']
}

export function effectiveRole(user) {
 if (!user) return null
 if (user.isSuperadmin && user.asSuperadmin !== false) return 'superadmin'
 return user.role
}

export function shopSettings(shop) {
 return { ...DEFAULT_SHOP_SETTINGS, ...(shop?.settings || {}) }
}

const UI_PERMISSIONS = {
 superadmin: new Set([
  'platform:dashboard', 'platform:shops', 'platform:users',
  'platform:stats', 'platform:settings', 'platform:audit', 'platform:incidents'
 ]),
 admin: new Set([
  'dashboard', 'pos', 'catalog', 'search', 'tables', 'orders', 'qr:manage', 'qr:orders',
  'kitchen', 'checkout', 'payments', 'cash:view', 'cash:open', 'cash:close', 'cash:move',
  'history:full', 'void', 'products:manage', 'categories:manage', 'ingredients:manage',
  'inventory:manage', 'recipes:manage', 'profit', 'finance', 'expenses', 'purchases',
  'suppliers', 'staff:manage', 'payroll', 'settings', 'team', 'activity', 'promos',
  'historical', 'revise', 'discount:manual'
 ]),
 cajero: new Set([
  'pos', 'catalog', 'search', 'tables', 'orders', 'qr:orders',
  'kitchen', 'checkout', 'payments', 'cash:view', 'history:operative'
 ]),
 mesero: new Set([
  'pos', 'catalog', 'search', 'tables', 'orders', 'kitchen'
 ])
}

export function hasPermission(user, perm, shop = null) {
 if (!user) return false
 if (user.isSuperadmin && perm.startsWith('platform:')) return true
 const role = user.role
 const base = UI_PERMISSIONS[role]
 if (!base) return false
 if (base.has(perm)) return true
 if (role === 'cajero') {
  const cfg = shopSettings(shop)
  if (cfg.cashierCanOpenClose && ['cash:open', 'cash:close', 'cash:move'].includes(perm)) return true
  if (cfg.cashierCanDiscount && perm === 'discount:manual') return true
 }
 return false
}

export function allowedEventsFor(user, shop = null) {
 if (!user) return []
 if (user.role === 'admin') return [...ADMIN_RIGHTS]
 if (user.role === 'cajero') {
  const cfg = shopSettings(shop)
  return [
   'order', 'sale', 'table', 'kitchen',
   ...(cfg.cashierCanOpenClose ? ['open', 'close', 'cashMove'] : [])
  ]
 }
 if (user.role === 'mesero') return ['order', 'table', 'kitchen']
 return []
}

export function canExecuteEvent(user, eventType, shop = null) {
 return allowedEventsFor(user, shop).includes(eventType)
}
