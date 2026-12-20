import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  QrCode,
  UtensilsCrossed,
  Package,
  Boxes,
  BookOpen,
  Truck,
  Wallet,
  Receipt,
  TrendingUp,
  FileBarChart,
  Users,
  ShieldCheck,
  Settings,
  LogOut,
  Bell,
  Menu,
  X,
  Waves,
  ChefHat,
  Building2,
  CheckCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { ROLE_LABELS, formatDateTime, ORDER_SOURCE_LABELS } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { AppNotification, AppRole, Order } from '@/types/database';
import { Modal } from '@/components/ui/Modal';
import { toast } from 'sonner';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: AppRole[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/superadmin', label: 'Plataforma Global', icon: Building2, roles: ['superadmin'] },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['business_admin'] },
  { to: '/pos', label: 'Punto de Venta', icon: ShoppingCart, roles: ['business_admin', 'cashier'] },
  { to: '/tables', label: 'Mesas y QR', icon: QrCode, roles: ['business_admin', 'cashier', 'waiter'] },
  { to: '/orders', label: 'Pedidos', icon: UtensilsCrossed, roles: ['business_admin', 'cashier', 'waiter'] },
  { to: '/kitchen', label: 'Preparación', icon: ChefHat, roles: ['business_admin', 'kitchen'] },
  { to: '/cash', label: 'Caja', icon: Wallet, roles: ['business_admin', 'cashier'] },
  { to: '/products', label: 'Productos', icon: Package, roles: ['business_admin'] },
  { to: '/recipes', label: 'Recetas', icon: BookOpen, roles: ['business_admin'] },
  { to: '/inventory', label: 'Inventarios', icon: Boxes, roles: ['business_admin', 'kitchen'] },
  { to: '/purchases', label: 'Compras y Proveedores', icon: Truck, roles: ['business_admin'] },
  { to: '/expenses', label: 'Gastos', icon: Receipt, roles: ['business_admin'] },
  { to: '/finance', label: 'Finanzas', icon: TrendingUp, roles: ['business_admin'] },
  { to: '/reports', label: 'Reportes', icon: FileBarChart, roles: ['business_admin'] },
  { to: '/employees', label: 'Empleados', icon: Users, roles: ['business_admin'] },
  { to: '/audit', label: 'Auditoría', icon: ShieldCheck, roles: ['business_admin', 'superadmin'] },
  { to: '/settings', label: 'Configuración', icon: Settings, roles: ['business_admin'] },
];

export function AppLayout() {
  const { profile, business, signOut } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [badges, setBadges] = useState({
    orders: 0,
    kitchen: 0,
    tables: 0,
    inventory: 0,
  });

  const loadBadges = useCallback(async () => {
    if (!profile?.business_id) return;
    const bizId = profile.business_id;
    const [{ data: ordData }, { data: tblData }, { data: ingData }] = await Promise.all([
      supabase
        .from('orders')
        .select('status')
        .eq('business_id', bizId)
        .not('status', 'in', '("paid","cancelled")'),
      supabase
        .from('tables')
        .select('status')
        .eq('business_id', bizId)
        .eq('is_active', true)
        .in('status', ['pending_order', 'ready', 'awaiting_payment']),
      supabase
        .from('ingredients')
        .select('min_stock, inventory(quantity)')
        .eq('business_id', bizId)
        .eq('is_active', true),
    ]);

    const activeOrders = ordData || [];
    const kitchenCount = activeOrders.filter((o) => ['received', 'confirmed', 'preparing'].includes(o.status)).length;
    const lowStockCount = (ingData || []).filter((ing) => {
      const inv = Array.isArray(ing.inventory) ? ing.inventory[0] : ing.inventory;
      return Number(inv?.quantity ?? 0) <= Number(ing.min_stock);
    }).length;

    setBadges({
      orders: activeOrders.length,
      kitchen: kitchenCount,
      tables: (tblData || []).length,
      inventory: lowStockCount,
    });
  }, [profile?.business_id]);

  useEffect(() => {
    if (!profile) return;
    const key = `uw_welcomed_${profile.id}`;
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      setWelcomeOpen(true);
    }
  }, [profile]);

  const loadNotifications = useCallback(async () => {
    if (!profile?.business_id) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('business_id', profile.business_id)
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setNotifications(data as AppNotification[]);
  }, [profile?.business_id]);

  useEffect(() => {
    loadNotifications();
    loadBadges();
    if (!profile?.business_id) return;

    const channel = supabase
      .channel(`realtime_staff:${profile.business_id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `business_id=eq.${profile.business_id}` },
        (payload) => {
          const n = payload.new as AppNotification;
          if (!n.target_role || n.target_role === profile.role || profile.role === 'business_admin') {
            setNotifications((prev) => [n, ...prev].slice(0, 20));
            toast.info(n.title, { description: n.message });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `business_id=eq.${profile.business_id}` },
        (payload) => {
          loadBadges();
          if (payload.eventType === 'INSERT') {
            const ord = payload.new as Order;
            const dest = profile.role === 'kitchen' ? '/kitchen' : '/orders';
            toast.success(`Nuevo pedido #${ord.order_number}`, {
              description: `Origen: ${ORDER_SOURCE_LABELS[ord.source] || ord.source}`,
              action: {
                label: 'Ver ahora',
                onClick: () => navigate(dest),
              },
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tables', filter: `business_id=eq.${profile.business_id}` },
        () => loadBadges()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory', filter: `business_id=eq.${profile.business_id}` },
        () => loadBadges()
      )
      .subscribe();

    const timer = window.setInterval(loadBadges, 6000);
    return () => {
      window.clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [profile?.business_id, profile?.role, loadNotifications, loadBadges, navigate]);

  const markAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (!unreadIds.length) return;
    await supabase.from('notifications').update({ is_read: true }).in('id', unreadIds);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const visibleNav = NAV_ITEMS.filter((item) => profile && item.roles.includes(profile.role));

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#071B2B] text-[#F5F8FC] flex">
      {/* Overlay móvil */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-[#0B253B] border-r border-[#173F61] flex flex-col transition-transform duration-200 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#173F61]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F2F4A] border border-[#20C6C3]/40 flex items-center justify-center text-[#20C6C3]">
              <Waves className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold tracking-wide text-sm text-[#F5F8FC] block">UNDERWATER</span>
              <span className="text-[11px] text-[#20C6C3] block truncate max-w-[140px]">
                {business?.name || 'Plataforma Global'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-[#A7B4C2] hover:text-white"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const badgeCount =
              item.to === '/orders'
                ? badges.orders
                : item.to === '/kitchen'
                  ? badges.kitchen
                  : item.to === '/tables'
                    ? badges.tables
                    : item.to === '/inventory'
                      ? badges.inventory
                      : 0;
            const isAlertRed = item.to === '/orders' || item.to === '/kitchen';

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#1687D9]/20 text-[#20C6C3] border border-[#20C6C3]/30'
                      : 'text-[#A7B4C2] hover:text-[#F5F8FC] hover:bg-[#0F2F4A]/70 border border-transparent'
                  }`
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span className="flex items-center gap-1.5 shrink-0">
                    {isAlertRed && (
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    )}
                    <span
                      className={`px-1.5 py-0.5 min-w-[20px] text-center rounded-full text-[10px] font-bold ${
                        isAlertRed
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#173F61] space-y-2">
          <div className="px-3 py-2 rounded-xl bg-[#071B2B]/70 border border-[#173F61]/60">
            <p className="text-xs font-semibold text-[#F5F8FC] truncate">{profile?.full_name}</p>
            <p className="text-[11px] text-[#20C6C3]">{profile ? ROLE_LABELS[profile.role] : ''}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#A7B4C2] hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 lg:px-6 bg-[#0B253B]/80 backdrop-blur border-b border-[#173F61] flex items-center justify-between sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="relative lg:hidden p-2 rounded-xl bg-[#0F2F4A] text-[#F5F8FC]"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
              {(badges.orders > 0 || badges.kitchen > 0) && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
              )}
            </button>
            <span className="text-xs text-[#A7B4C2] hidden sm:inline">
              Operación en tiempo real • {business?.name ?? 'Administración Central'}
            </span>
          </div>

          <div className="flex items-center gap-3 relative">
            {profile?.business_id && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative p-2 rounded-xl bg-[#0F2F4A] border border-[#173F61] text-[#A7B4C2] hover:text-[#F5F8FC] transition cursor-pointer"
                  aria-label="Notificaciones"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#20C6C3] text-[#071B2B] text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-[#0B253B] border border-[#173F61] rounded-2xl shadow-2xl overflow-hidden z-50">
                    <div className="px-4 py-3 border-b border-[#173F61] flex items-center justify-between">
                      <span className="text-sm font-semibold">Notificaciones</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs text-[#20C6C3] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" /> Marcar leídas
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#173F61]/60">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-xs text-[#A7B4C2] text-center">Sin notificaciones recientes.</p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className={`p-3 text-xs ${n.is_read ? 'opacity-65' : 'bg-[#0F2F4A]/40'}`}>
                            <p className="font-semibold text-[#F5F8FC]">{n.title}</p>
                            <p className="text-[#A7B4C2] mt-0.5">{n.message}</p>
                            <p className="text-[10px] text-[#A7B4C2]/70 mt-1">{formatDateTime(n.created_at)}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>

      {/* Ventana emergente de bienvenida al iniciar sesión */}
      <Modal
        open={welcomeOpen}
        onClose={() => setWelcomeOpen(false)}
        title={`¡Bienvenido/a, ${profile?.full_name ?? ''}!`}
        subtitle={business?.name || 'Plataforma Global UNDERWATER'}
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#071B2B] border border-[#20C6C3]/30">
            <div className="w-10 h-10 rounded-xl bg-[#0F2F4A] flex items-center justify-center text-[#20C6C3] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="text-xs">
              <p className="text-[#F5F8FC] font-semibold">
                Rol activo: <span className="text-[#20C6C3]">{profile ? ROLE_LABELS[profile.role] : ''}</span>
              </p>
              <p className="text-[#A7B4C2] mt-0.5">
                La sincronización en tiempo real está conectada. Todas tus operaciones se guardan automáticamente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setWelcomeOpen(false)}
            className="w-full py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white font-semibold text-sm cursor-pointer"
          >
            Comenzar a operar
          </button>
        </div>
      </Modal>
    </div>
  );
}
