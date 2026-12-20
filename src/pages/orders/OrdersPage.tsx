import React, { useEffect, useState, useCallback } from 'react';
import { UtensilsCrossed, CreditCard, CheckCircle2, XCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Order, OrderStatus, PaymentMethod, CashSession } from '@/types/database';
import { formatCurrency, formatDateTime, ORDER_STATUS_META, ORDER_SOURCE_LABELS } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { toast } from 'sonner';

export function OrdersPage() {
  const { profile, settings, hasRole } = useAuth();
  const currency = settings?.currency || 'COP';
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<string>('active');
  const [openSession, setOpenSession] = useState<CashSession | null>(null);

  const [payOrder, setPayOrder] = useState<Order | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payRef, setPayRef] = useState('');

  const loadOrders = useCallback(async () => {
    if (!profile?.business_id) return;
    const bizId = profile.business_id;
    const [{ data, error }, { data: sess }] = await Promise.all([
      supabase
        .from('orders')
        .select('*, table:tables!orders_table_id_fkey(name, table_number), items:order_items(*)')
        .eq('business_id', bizId)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('cash_sessions').select('*').eq('business_id', bizId).eq('status', 'open').limit(1).maybeSingle(),
    ]);
    if (error) toast.error('Error cargando pedidos: ' + error.message);
    setOrders((data as Order[]) || []);
    setOpenSession((sess as CashSession) || null);
  }, [profile?.business_id]);

  useEffect(() => {
    loadOrders();
    if (!profile?.business_id) return;
    const ch = supabase
      .channel(`orders:${profile.business_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `business_id=eq.${profile.business_id}` }, () => {
        loadOrders();
      })
      .subscribe();
    const timer = window.setInterval(loadOrders, 5000);
    return () => {
      window.clearInterval(timer);
      supabase.removeChannel(ch);
    };
  }, [profile?.business_id, loadOrders]);

  const changeStatus = async (orderId: string, status: OrderStatus) => {
    const { error } = await supabase.rpc('update_order_status', { p_order_id: orderId, p_new_status: status });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Pedido actualizado a ${ORDER_STATUS_META[status].label}`);
    loadOrders();
  };

  const handlePayOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payOrder) return;
    const { error } = await supabase.rpc('record_order_payment', {
      p_order_id: payOrder.id,
      p_payments: [{ method: payMethod, amount: payOrder.total_amount, reference_code: payRef || null }],
      p_cash_session_id: openSession?.id || null,
      p_idempotency_key: `ordpay:${payOrder.id}:${Date.now()}`,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Pago registrado para pedido #${payOrder.order_number}`);
    setPayOrder(null);
    setPayRef('');
    loadOrders();
  };

  const filtered = orders.filter((o) => {
    if (filter === 'active') return !['paid', 'cancelled'].includes(o.status);
    if (filter === 'qr') return o.source === 'qr';
    return true;
  });

  const canPay = hasRole(['business_admin', 'cashier']);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Gestión de Pedidos</h1>
          <p className="text-sm text-[#A7B4C2]">Seguimiento en tiempo real de pedidos POS, Mesero y QR</p>
        </div>
        <div className="inline-flex rounded-xl bg-[#0B253B] border border-[#173F61] p-1">
          {[
            { id: 'active', label: 'Activos' },
            { id: 'qr', label: 'Solo QR' },
            { id: 'all', label: 'Todos' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${filter === f.id ? 'bg-[#1687D9] text-white' : 'text-[#A7B4C2]'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((o) => (
          <div key={o.id} className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#F5F8FC] flex items-center gap-1.5">
                  <UtensilsCrossed className="w-4 h-4 text-[#20C6C3]" /> #{o.order_number}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] border ${ORDER_STATUS_META[o.status].color}`}>
                  {ORDER_STATUS_META[o.status].label}
                </span>
              </div>
              <p className="text-xs text-[#A7B4C2]">
                {o.table?.name || 'Mostrador'} • Origen: <strong className="text-[#20C6C3]">{ORDER_SOURCE_LABELS[o.source] || o.source}</strong> • {formatDateTime(o.created_at)}
              </p>
              <div className="border-t border-[#173F61]/60 pt-2 space-y-1 text-xs">
                {(o.items || []).map((it) => (
                  <div key={it.id} className="flex justify-between">
                    <span>{it.quantity}x {it.product_name} {it.variant_name ? `(${it.variant_name})` : ''}</span>
                    <span className="text-[#A7B4C2]">{formatCurrency(it.line_total, currency)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#173F61]/60 space-y-2">
              <div className="flex justify-between items-center font-bold text-sm">
                <span>Total</span>
                <span className="text-[#20C6C3]">{formatCurrency(o.total_amount, currency)}</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {o.status === 'received' && (
                  <button type="button" onClick={() => changeStatus(o.id, 'confirmed')} className="px-2.5 py-1.5 rounded-lg bg-[#20C6C3]/20 text-[#20C6C3] text-xs font-medium cursor-pointer">
                    Confirmar
                  </button>
                )}
                {o.status === 'ready' && (
                  <button type="button" onClick={() => changeStatus(o.id, 'delivered')} className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-medium cursor-pointer flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Entregar
                  </button>
                )}
                {canPay && !['paid', 'cancelled'].includes(o.status) && (
                  <button type="button" onClick={() => setPayOrder(o)} className="px-2.5 py-1.5 rounded-lg bg-[#1687D9] text-white text-xs font-medium cursor-pointer flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5" /> Cobrar
                  </button>
                )}
                {!['paid', 'cancelled'].includes(o.status) && (
                  <button type="button" onClick={() => changeStatus(o.id, 'cancelled')} className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 text-xs cursor-pointer flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" /> Cancelar
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={Boolean(payOrder)} onClose={() => setPayOrder(null)} title={`Cobrar pedido #${payOrder?.order_number ?? ''}`} maxWidth="sm">
        <form onSubmit={handlePayOrder} className="space-y-3">
          <div className="p-3 rounded-xl bg-[#071B2B] flex justify-between text-sm font-bold">
            <span>Total</span>
            <span className="text-[#20C6C3]">{formatCurrency(payOrder?.total_amount ?? 0, currency)}</span>
          </div>
          <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
            <option value="cash">Efectivo</option>
            <option value="transfer">Transferencia</option>
            <option value="card">Tarjeta</option>
            <option value="other">Otro</option>
          </select>
          <input placeholder="Referencia (opcional)" value={payRef} onChange={(e) => setPayRef(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Confirmar pago</button>
        </form>
      </Modal>
    </div>
  );
}
