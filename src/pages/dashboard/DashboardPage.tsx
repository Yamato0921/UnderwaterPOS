import React, { useEffect, useState, useCallback } from 'react';
import {
  DollarSign,
  TrendingUp,
  ShoppingBag,
  AlertTriangle,
  Clock,
  Receipt,
  Package,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime, ORDER_STATUS_META, PAYMENT_METHOD_LABELS, getIngredientStock } from '@/lib/format';
import type { Order, Ingredient } from '@/types/database';

const PIE_COLORS = ['#20C6C3', '#1687D9', '#60B4F7', '#A7B4C2'];

export function DashboardPage() {
  const { profile, settings } = useAuth();
  const currency = settings?.currency || 'COP';
  const [period, setPeriod] = useState<'7d' | '30d' | 'month'>('7d');
  const [loading, setLoading] = useState(true);

  const [kpis, setKpis] = useState({
    salesToday: 0,
    salesPeriod: 0,
    estimatedCost: 0,
    expensesPeriod: 0,
    ordersCount: 0,
    pendingOrders: 0,
    occupiedTables: 0,
    totalTables: 0,
    unitsSold: 0,
    lowStockCount: 0,
  });

  const [salesByDay, setSalesByDay] = useState<{ date: string; total: number }[]>([]);
  const [topProducts, setTopProducts] = useState<{ name: string; qty: number; total: number }[]>([]);
  const [paymentMix, setPaymentMix] = useState<{ name: string; value: number }[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [lowStockItems, setLowStockItems] = useState<Ingredient[]>([]);

  const loadDashboard = useCallback(async () => {
    if (!profile?.business_id) return;
    setLoading(true);
    const bizId = profile.business_id;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const startDate = new Date(now);
    if (period === '7d') startDate.setDate(now.getDate() - 6);
    else if (period === '30d') startDate.setDate(now.getDate() - 29);
    else startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);
    const startIso = startDate.toISOString();

    const [
      { data: ordersData },
      { data: itemsData },
      { data: paymentsData },
      { data: expensesData },
      { data: tablesData },
      { data: ingredientsData },
    ] = await Promise.all([
      supabase
        .from('orders')
        .select('*, table:tables!orders_table_id_fkey(name, table_number)')
        .eq('business_id', bizId)
        .gte('created_at', startIso)
        .order('created_at', { ascending: false }),
      supabase
        .from('order_items')
        .select('product_name, quantity, unit_cost, line_total, created_at, order:orders!inner(status, business_id)')
        .eq('business_id', bizId)
        .gte('created_at', startIso),
      supabase
        .from('payments')
        .select('method, amount, created_at')
        .eq('business_id', bizId)
        .gte('created_at', startIso),
      supabase
        .from('expenses')
        .select('amount, expense_date')
        .eq('business_id', bizId)
        .gte('expense_date', startIso.slice(0, 10)),
      supabase.from('tables').select('id, status').eq('business_id', bizId).eq('is_active', true),
      supabase.from('ingredients').select('*, inventory(quantity)').eq('business_id', bizId).eq('is_active', true),
    ]);

    const orders = (ordersData as Order[]) || [];
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const salesToday = validOrders
      .filter((o) => o.created_at >= startOfToday)
      .reduce((acc, o) => acc + Number(o.total_amount), 0);
    const salesPeriod = validOrders.reduce((acc, o) => acc + Number(o.total_amount), 0);

    const validItems = (itemsData || []).filter((it: { order?: { status?: string } | { status?: string }[] }) => {
      const st = Array.isArray(it.order) ? it.order[0]?.status : it.order?.status;
      return st !== 'cancelled';
    });
    const estimatedCost = validItems.reduce((acc: number, it: { unit_cost: number; quantity: number }) => acc + Number(it.unit_cost) * it.quantity, 0);
    const unitsSold = validItems.reduce((acc: number, it: { quantity: number }) => acc + it.quantity, 0);

    const expensesPeriod = (expensesData || []).reduce((acc: number, e: { amount: number }) => acc + Number(e.amount), 0);

    const tables = tablesData || [];
    const occupiedTables = tables.filter((t) => t.status !== 'available').length;

    const ingList = (ingredientsData as Ingredient[]) || [];
    const lowStock = ingList.filter((ing) => getIngredientStock(ing) <= Number(ing.min_stock));

    setKpis({
      salesToday,
      salesPeriod,
      estimatedCost,
      expensesPeriod,
      ordersCount: validOrders.length,
      pendingOrders: orders.filter((o) => ['received', 'confirmed', 'preparing'].includes(o.status)).length,
      occupiedTables,
      totalTables: tables.length,
      unitsSold,
      lowStockCount: lowStock.length,
    });

    // Agrupar ventas por día
    const dayMap = new Map<string, number>();
    validOrders.forEach((o) => {
      const d = o.created_at.slice(0, 10);
      dayMap.set(d, (dayMap.get(d) ?? 0) + Number(o.total_amount));
    });
    const sortedDays = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, total]) => ({ date: date.slice(5), total }));
    setSalesByDay(sortedDays);

    // Top productos
    const prodMap = new Map<string, { qty: number; total: number }>();
    validItems.forEach((it: { product_name: string; quantity: number; line_total: number }) => {
      const cur = prodMap.get(it.product_name) ?? { qty: 0, total: 0 };
      prodMap.set(it.product_name, { qty: cur.qty + it.quantity, total: cur.total + Number(it.line_total) });
    });
    setTopProducts(
      Array.from(prodMap.entries())
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 6)
    );

    // Métodos de pago
    const payMap = new Map<string, number>();
    (paymentsData || []).forEach((p: { method: keyof typeof PAYMENT_METHOD_LABELS; amount: number }) => {
      const label = PAYMENT_METHOD_LABELS[p.method] || p.method;
      payMap.set(label, (payMap.get(label) ?? 0) + Number(p.amount));
    });
    setPaymentMix(Array.from(payMap.entries()).map(([name, value]) => ({ name, value })));

    setRecentOrders(orders.slice(0, 8));
    setLowStockItems(lowStock.slice(0, 6));
    setLoading(false);
  }, [profile?.business_id, period]);

  useEffect(() => {
    loadDashboard();
    if (!profile?.business_id) return;
    const ch = supabase
      .channel(`dashboard_sync:${profile.business_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `business_id=eq.${profile.business_id}` }, () => loadDashboard())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tables', filter: `business_id=eq.${profile.business_id}` }, () => loadDashboard())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory', filter: `business_id=eq.${profile.business_id}` }, () => loadDashboard())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [loadDashboard, profile?.business_id]);

  const grossProfit = kpis.salesPeriod - kpis.estimatedCost;
  const netProfit = grossProfit - kpis.expensesPeriod;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Dashboard Comercial</h1>
          <p className="text-sm text-[#A7B4C2]">Indicadores en tiempo real calculados desde operaciones confirmadas</p>
        </div>
        <div className="inline-flex rounded-xl bg-[#0B253B] border border-[#173F61] p-1">
          {[
            { id: '7d', label: '7 días' },
            { id: '30d', label: '30 días' },
            { id: 'month', label: 'Mes actual' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id as '7d' | '30d' | 'month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                period === opt.id ? 'bg-[#1687D9] text-white' : 'text-[#A7B4C2] hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard icon={DollarSign} label="Ventas del día" value={formatCurrency(kpis.salesToday, currency)} accent="text-[#20C6C3]" />
        <KpiCard icon={TrendingUp} label="Ingresos del periodo" value={formatCurrency(kpis.salesPeriod, currency)} sub={`Ganancia bruta est.: ${formatCurrency(grossProfit, currency)}`} accent="text-[#1687D9]" />
        <KpiCard icon={Receipt} label="Utilidad neta estimada" value={formatCurrency(netProfit, currency)} sub={`Gastos: ${formatCurrency(kpis.expensesPeriod, currency)}`} accent={netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
        <KpiCard icon={ShoppingBag} label="Pedidos y Mesas" value={`${kpis.ordersCount} pedidos`} sub={`${kpis.pendingOrders} pendientes • ${kpis.occupiedTables}/${kpis.totalTables} mesas ocupadas`} accent="text-amber-400" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[#F5F8FC] mb-4">Evolución de ventas diarias</h2>
          <div className="h-64">
            {salesByDay.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#A7B4C2]">
                {loading ? 'Cargando gráfica...' : 'Sin ventas registradas en este periodo.'}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesByDay}>
                  <defs>
                    <linearGradient id="oceanFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#20C6C3" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#20C6C3" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#173F61" />
                  <XAxis dataKey="date" stroke="#A7B4C2" fontSize={11} />
                  <YAxis stroke="#A7B4C2" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#071B2B', borderColor: '#173F61', borderRadius: 12, fontSize: 12 }}
                    formatter={(v: number) => formatCurrency(v, currency)}
                  />
                  <Area type="monotone" dataKey="total" stroke="#20C6C3" strokeWidth={2} fill="url(#oceanFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[#F5F8FC] mb-4">Métodos de pago</h2>
          <div className="h-64">
            {paymentMix.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#A7B4C2]">Sin pagos registrados.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={paymentMix} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                    {paymentMix.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#071B2B', borderColor: '#173F61', borderRadius: 12, fontSize: 12 }}
                    formatter={(v: number) => formatCurrency(v, currency)}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Top Products + Alerts + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[#F5F8FC] mb-4 flex items-center gap-2">
            <Package className="w-4 h-4 text-[#20C6C3]" /> Productos más vendidos ({kpis.unitsSold} und)
          </h2>
          <div className="h-56">
            {topProducts.length === 0 ? (
              <p className="text-xs text-[#A7B4C2]">Sin productos vendidos en el periodo.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical">
                  <XAxis type="number" stroke="#A7B4C2" fontSize={11} />
                  <YAxis dataKey="name" type="category" width={110} stroke="#A7B4C2" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#071B2B', borderColor: '#173F61', borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="qty" fill="#1687D9" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[#F5F8FC] mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" /> Alertas de inventario ({kpis.lowStockCount})
          </h2>
          {lowStockItems.length === 0 ? (
            <p className="text-xs text-[#A7B4C2]">Todos los insumos tienen existencias sobre el mínimo.</p>
          ) : (
            <div className="space-y-2.5">
              {lowStockItems.map((ing) => (
                <div key={ing.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#071B2B]/70 border border-amber-500/20 text-xs">
                  <span className="font-medium text-[#F5F8FC]">{ing.name}</span>
                  <span className="text-amber-300 font-semibold">
                    {getIngredientStock(ing)} / {ing.min_stock} {ing.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-[#F5F8FC] mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#20C6C3]" /> Últimos pedidos
          </h2>
          {recentOrders.length === 0 ? (
            <p className="text-xs text-[#A7B4C2]">Aún no hay pedidos recientes.</p>
          ) : (
            <div className="space-y-2">
              {recentOrders.map((o) => (
                <div key={o.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#071B2B]/70 border border-[#173F61]/60 text-xs">
                  <div>
                    <p className="font-semibold text-[#F5F8FC]">
                      #{o.order_number} • {o.table?.name || o.source.toUpperCase()}
                    </p>
                    <p className="text-[11px] text-[#A7B4C2]">{formatDateTime(o.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-[#20C6C3]">{formatCurrency(o.total_amount, currency)}</p>
                    <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] border ${ORDER_STATUS_META[o.status].color}`}>
                      {ORDER_STATUS_META[o.status].label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
  accent: string;
}) {
  return (
    <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5 flex items-start justify-between gap-3">
      <div>
        <p className="text-xs text-[#A7B4C2]">{label}</p>
        <p className={`text-2xl font-bold mt-1 ${accent}`}>{value}</p>
        {sub && <p className="text-[11px] text-[#A7B4C2] mt-1">{sub}</p>}
      </div>
      <div className="p-2.5 rounded-xl bg-[#0F2F4A] border border-[#173F61] text-[#20C6C3]">
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}
