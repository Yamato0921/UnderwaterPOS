import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, Info } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/format';

export function FinancePage() {
  const { profile, settings } = useAuth();
  const currency = settings?.currency || 'COP';
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [metrics, setMetrics] = useState({
    revenue: 0,
    cogs: 0,
    expenses: 0,
    purchases: 0,
  });

  const loadFinance = useCallback(async () => {
    if (!profile?.business_id) return;
    const bizId = profile.business_id;
    const startIso = `${fromDate}T00:00:00.000Z`;
    const endIso = `${toDate}T23:59:59.999Z`;

    const [{ data: orders }, { data: items }, { data: exps }, { data: purs }] = await Promise.all([
      supabase.from('orders').select('total_amount, status').eq('business_id', bizId).gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('order_items').select('unit_cost, quantity, order:orders!inner(status)').eq('business_id', bizId).gte('created_at', startIso).lte('created_at', endIso),
      supabase.from('expenses').select('amount').eq('business_id', bizId).gte('expense_date', fromDate).lte('expense_date', toDate),
      supabase.from('purchases').select('total_amount, status').eq('business_id', bizId).eq('status', 'received').gte('purchased_at', startIso).lte('purchased_at', endIso),
    ]);

    const revenue = (orders || []).filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total_amount), 0);
    const cogs = (items || [])
      .filter((i: { order?: { status?: string } | { status?: string }[] }) => {
        const st = Array.isArray(i.order) ? i.order[0]?.status : i.order?.status;
        return st !== 'cancelled';
      })
      .reduce((s, i: { unit_cost: number; quantity: number }) => s + Number(i.unit_cost) * i.quantity, 0);
    const expenses = (exps || []).reduce((s, e) => s + Number(e.amount), 0);
    const purchases = (purs || []).reduce((s, p) => s + Number(p.total_amount), 0);

    setMetrics({ revenue, cogs, expenses, purchases });
  }, [profile?.business_id, fromDate, toDate]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const grossProfit = metrics.revenue - metrics.cogs;
  const netProfit = grossProfit - metrics.expenses;
  const marginPct = metrics.revenue > 0 ? ((netProfit / metrics.revenue) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Finanzas y Rentabilidad</h1>
          <p className="text-sm text-[#A7B4C2]">Estado de resultados operativo basado en ventas, costos de receta y gastos</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-xs" />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-xs" />
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-[#0F2F4A]/60 border border-[#173F61] text-xs text-[#A7B4C2] flex items-center gap-2">
        <Info className="w-4 h-4 text-[#20C6C3] shrink-0" />
        <span>Las cifras de ganancia bruta y utilidad neta son estimaciones operativas basadas en costos de receta y gastos registrados; no sustituyen estados financieros contables certificados.</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <FinCard label="Ingresos por ventas" value={formatCurrency(metrics.revenue, currency)} color="text-[#20C6C3]" />
        <FinCard label="Costo estimado de ventas" value={formatCurrency(metrics.cogs, currency)} color="text-amber-300" />
        <FinCard label="Ganancia bruta estimada" value={formatCurrency(grossProfit, currency)} color="text-[#1687D9]" />
        <FinCard label="Gastos operativos" value={formatCurrency(metrics.expenses, currency)} color="text-rose-400" />
        <FinCard label="Utilidad neta estimada" value={formatCurrency(netProfit, currency)} color={netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
        <FinCard label="Margen neto estimado" value={`${marginPct}%`} color="text-[#20C6C3]" sub={`Compras recibidas: ${formatCurrency(metrics.purchases, currency)}`} />
      </div>
    </div>
  );
}

function FinCard({ label, value, color, sub }: { label: string; value: string; color: string; sub?: string }) {
  return (
    <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#A7B4C2]">{label}</p>
        <TrendingUp className="w-4 h-4 text-[#20C6C3]" />
      </div>
      <p className={`text-2xl font-bold mt-2 ${color}`}>{value}</p>
      {sub && <p className="text-xs text-[#A7B4C2] mt-1">{sub}</p>}
    </div>
  );
}
