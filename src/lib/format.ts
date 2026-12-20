import type {
  AppRole,
  BusinessStatus,
  InventoryMovementType,
  OrderSource,
  OrderStatus,
  TableStatus,
  PaymentMethod,
  ExpenseCategory,
} from '@/types/database';

export function formatCurrency(amount: number, currency = 'COP'): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
  }).format(new Date(iso));
}

export const ROLE_LABELS: Record<AppRole, string> = {
  superadmin: 'Superadministrador',
  business_admin: 'Administrador',
  cashier: 'Cajera / POS',
  waiter: 'Mesero',
  kitchen: 'Preparación / Cocina',
};

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; color: string }> = {
  received: { label: 'Recibido', color: 'bg-[#1687D9]/20 text-[#60B4F7] border-[#1687D9]/40' },
  confirmed: { label: 'Confirmado', color: 'bg-[#20C6C3]/20 text-[#20C6C3] border-[#20C6C3]/40' },
  preparing: { label: 'En preparación', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  ready: { label: 'Listo', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  delivered: { label: 'Entregado', color: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  paid: { label: 'Pagado', color: 'bg-emerald-600/20 text-emerald-400 border-emerald-600/40' },
  cancelled: { label: 'Cancelado', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
};

export const TABLE_STATUS_META: Record<TableStatus, { label: string; dot: string; card: string }> = {
  available: { label: 'Disponible', dot: 'bg-emerald-400', card: 'border-[#173F61] bg-[#0B253B]' },
  occupied: { label: 'Ocupada', dot: 'bg-[#1687D9]', card: 'border-[#1687D9]/60 bg-[#0F2F4A]' },
  pending_order: { label: 'Pedido pendiente', dot: 'bg-amber-400', card: 'border-amber-500/60 bg-amber-950/20' },
  preparing: { label: 'En preparación', dot: 'bg-amber-400', card: 'border-amber-500/60 bg-amber-950/20' },
  ready: { label: 'Pedido listo', dot: 'bg-[#20C6C3]', card: 'border-[#20C6C3] bg-[#20C6C3]/10' },
  awaiting_payment: { label: 'Esperando pago', dot: 'bg-rose-400', card: 'border-rose-500/60 bg-rose-950/20' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  card: 'Tarjeta',
  other: 'Otro',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  rent: 'Arriendo',
  utilities: 'Servicios públicos',
  payroll: 'Nómina',
  purchases: 'Compras e insumos',
  transport: 'Transporte',
  maintenance: 'Mantenimiento',
  other: 'Otros gastos',
};

export const BUSINESS_STATUS_LABELS: Record<BusinessStatus, string> = {
  active: 'Activo',
  suspended: 'Suspendido',
  inactive: 'Inactivo',
};

export const MOVEMENT_TYPE_LABELS: Record<InventoryMovementType, string> = {
  entry: 'Entrada',
  exit: 'Salida',
  purchase: 'Compra',
  adjustment: 'Ajuste',
  waste: 'Merma',
  return: 'Devolución',
  sale_deduction: 'Descuento por venta',
};

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  pos: 'Punto de Venta',
  waiter: 'Mesero',
  qr: 'Menú QR',
};

export function getIngredientStock(ing: { inventory?: { quantity: number } | { quantity: number }[] }): number {
  if (!ing.inventory) return 0;
  if (Array.isArray(ing.inventory)) {
    return Number(ing.inventory[0]?.quantity ?? 0);
  }
  return Number(ing.inventory.quantity ?? 0);
}
