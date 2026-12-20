import { useEffect, useState, useCallback } from 'react';
import { ChefHat, Clock, Flame, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Order, OrderStatus } from '@/types/database';
import { formatDateTime, ORDER_STATUS_META } from '@/lib/format';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from 'sonner';

export function KitchenPage() {
  const { profile } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);

  const loadQueue = useCallback(async () => {
    if (!profile?.business_id) return;
    const { data, error } = await supabase
      .from('orders')
      .select('*, table:tables!orders_table_id_fkey(name, table_number), items:order_items(*)')
      .eq('business_id', profile.business_id)
      .in('status', ['received', 'confirmed', 'preparing'])
      .order('created_at', { ascending: true });
    if (error) toast.error('Error cargando cocina: ' + error.message);
    setOrders((data as Order[]) || []);
  }, [profile?.business_id]);

  useEffect(() => {
    loadQueue();
    if (!profile?.business_id) return;
    const ch = supabase
      .channel(`kitchen:${profile.business_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `business_id=eq.${profile.business_id}` }, () => {
        loadQueue();
      })
      .subscribe();
    const timer = window.setInterval(loadQueue, 5000);
    return () => {
      window.clearInterval(timer);
      supabase.removeChannel(ch);
    };
  }, [profile?.business_id, loadQueue]);

  const advance = async (orderId: string, nextStatus: OrderStatus) => {
    const { error } = await supabase.rpc('update_order_status', { p_order_id: orderId, p_new_status: nextStatus });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Pedido actualizado a ${ORDER_STATUS_META[nextStatus].label}`);
    loadQueue();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F8FC]">Pantalla de Preparación (KDS)</h1>
        <p className="text-sm text-[#A7B4C2]">Cola de pedidos en tiempo real ordenada por llegada</p>
      </div>

      {orders.length === 0 ? (
        <EmptyState icon={ChefHat} title="Sin pedidos pendientes" description="Los nuevos pedidos de POS, meseros y QR aparecerán aquí al instante." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {orders.map((o) => (
            <div key={o.id} className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-4 flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-[#F5F8FC]">#{o.order_number}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs border ${ORDER_STATUS_META[o.status].color}`}>
                    {ORDER_STATUS_META[o.status].label}
                  </span>
                </div>
                <p className="text-xs text-[#20C6C3] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> {o.table?.name || 'Mostrador'} • {formatDateTime(o.created_at)}
                </p>

                <div className="border-t border-[#173F61] pt-2.5 space-y-1.5">
                  {(o.items || []).map((it) => (
                    <div key={it.id} className="text-sm">
                      <p className="font-semibold text-[#F5F8FC]">
                        {it.quantity}x {it.product_name} {it.variant_name ? `(${it.variant_name})` : ''}
                      </p>
                      {it.notes && <p className="text-xs text-amber-300">Nota: {it.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                {o.status !== 'preparing' && (
                  <button
                    type="button"
                    onClick={() => advance(o.id, 'preparing')}
                    className="flex-1 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Flame className="w-4 h-4" /> Preparar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => advance(o.id, 'ready')}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> Marcar listo
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
