import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Waves, ShoppingBag, Wifi, BellRing, Receipt, Plus, Minus, Sparkles, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { formatCurrency, ORDER_STATUS_META } from '@/lib/format';
import type { OrderStatus } from '@/types/database';
import { Modal } from '@/components/ui/Modal';
import { toast } from 'sonner';

interface QrVariant { id: string; name: string; price_delta: number }
interface QrAddon { id: string; name: string; price: number }
interface QrProduct {
  id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  image_url: string | null;
  base_price: number;
  is_featured: boolean;
  is_available: boolean;
  variants: QrVariant[];
  addons: QrAddon[];
}
interface QrCartItem {
  key: string;
  product: QrProduct;
  variant: QrVariant | null;
  addons: QrAddon[];
  quantity: number;
  notes: string;
}

export function QrCustomerMenuPage() {
  const { qrToken } = useParams<{ qrToken: string }>();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [context, setContext] = useState<{
    business: { id: string; name: string; address: string | null };
    settings: { wifi_ssid: string | null; wifi_password: string | null; currency: string; allow_qr_ordering: boolean };
    table: { id: string; table_number: number; name: string };
    categories: { id: string; name: string }[];
    products: QrProduct[];
    active_order: { id: string; order_number: number; status: OrderStatus; total_amount: number } | null;
  } | null>(null);

  const [selectedCat, setSelectedCat] = useState('all');
  const [cart, setCart] = useState<QrCartItem[]>([]);
  const [customProd, setCustomProd] = useState<QrProduct | null>(null);
  const [selVar, setSelVar] = useState<QrVariant | null>(null);
  const [selAddons, setSelAddons] = useState<QrAddon[]>([]);
  const [itemNotes, setItemNotes] = useState('');

  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [wifiOpen, setWifiOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const getSessionToken = () => {
    const key = `uw_qr_session_${qrToken}`;
    let tok = localStorage.getItem(key);
    if (!tok) {
      tok = crypto.randomUUID();
      localStorage.setItem(key, tok);
    }
    return tok;
  };

  const loadContext = useCallback(async () => {
    if (!qrToken) return;
    const { data, error } = await supabase.rpc('get_qr_table_context', { p_qr_token: qrToken });
    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }
    setContext(data);
    setLoading(false);
  }, [qrToken]);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  useEffect(() => {
    if (!context?.active_order?.id) return;
    const ch = supabase
      .channel(`qr_order:${context.active_order.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${context.active_order.id}` },
        () => {
          loadContext();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [context?.active_order?.id, loadContext]);

  const currency = context?.settings?.currency || 'COP';

  const unitPriceOf = (it: QrCartItem) =>
    Number(it.product.base_price) +
    Number(it.variant?.price_delta || 0) +
    it.addons.reduce((s, a) => s + Number(a.price), 0);

  const cartTotal = cart.reduce((sum, it) => sum + unitPriceOf(it) * it.quantity, 0);

  const addCustomized = () => {
    if (!customProd) return;
    const key = `${customProd.id}:${selVar?.id || 'base'}:${selAddons.map((a) => a.id).sort().join(',')}:${itemNotes}`;
    setCart((prev) => {
      const existing = prev.find((x) => x.key === key);
      if (existing) return prev.map((x) => (x.key === key ? { ...x, quantity: x.quantity + 1 } : x));
      return [...prev, { key, product: customProd, variant: selVar, addons: selAddons, quantity: 1, notes: itemNotes }];
    });
    toast.success(`${customProd.name} añadido`);
    setCustomProd(null);
  };

  const handleSubmitOrder = async () => {
    if (!qrToken || cart.length === 0) return;
    setSubmitting(true);
    const { data, error } = await supabase.rpc('submit_qr_order', {
      p_qr_token: qrToken,
      p_session_token: getSessionToken(),
      p_customer_name: customerName || null,
      p_items: cart.map((it) => ({
        product_id: it.product.id,
        variant_id: it.variant?.id || null,
        quantity: it.quantity,
        addon_ids: it.addons.map((a) => a.id),
        notes: it.notes || null,
      })),
      p_idempotency_key: `qr:${qrToken}:${Date.now()}`,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Pedido #${data.order_number} enviado a preparación`);
    setCart([]);
    setCartOpen(false);
    loadContext();
  };

  const handleQuickAction = async (action: 'call_waiter' | 'request_bill') => {
    if (!qrToken) return;
    const { error } = await supabase.rpc('qr_table_action', { p_qr_token: qrToken, p_action: action });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(action === 'call_waiter' ? 'Hemos avisado al mesero' : 'Hemos enviado tu solicitud de cuenta');
    loadContext();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#071B2B] flex flex-col items-center justify-center text-[#20C6C3] gap-3">
        <Waves className="w-8 h-8 animate-pulse" />
        <p className="text-sm text-[#A7B4C2]">Cargando menú digital UNDERWATER...</p>
      </div>
    );
  }

  if (errorMsg || !context) {
    return (
      <div className="min-h-screen bg-[#071B2B] flex items-center justify-center p-6 text-center">
        <div className="max-w-sm bg-[#0B253B] border border-[#173F61] rounded-2xl p-6 space-y-2">
          <Waves className="w-8 h-8 text-rose-400 mx-auto" />
          <h1 className="font-bold text-lg text-[#F5F8FC]">Menú no disponible</h1>
          <p className="text-sm text-[#A7B4C2]">{errorMsg || 'Código QR inválido'}</p>
        </div>
      </div>
    );
  }

  const visibleProducts = context.products.filter(
    (p) => selectedCat === 'all' || p.category_id === selectedCat
  );

  return (
    <div className="min-h-screen bg-[#071B2B] text-[#F5F8FC] pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#071B2B]/90 backdrop-blur border-b border-[#173F61] px-4 py-3.5">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B253B] border border-[#20C6C3]/40 flex items-center justify-center text-[#20C6C3]">
              <Waves className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-sm tracking-wide">{context.business.name}</h1>
              <p className="text-xs text-[#20C6C3]">{context.table.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {context.settings?.wifi_ssid && (
              <button type="button" onClick={() => setWifiOpen(true)} className="p-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-[#20C6C3] cursor-pointer" aria-label="Wi-Fi">
                <Wifi className="w-4 h-4" />
              </button>
            )}
            <button type="button" onClick={() => handleQuickAction('call_waiter')} className="p-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-amber-300 cursor-pointer" aria-label="Llamar mesero">
              <BellRing className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => handleQuickAction('request_bill')} className="p-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-emerald-300 cursor-pointer" aria-label="Solicitar cuenta">
              <Receipt className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-xl mx-auto px-4 pt-4 space-y-5">
        {/* Active Order Tracker */}
        {context.active_order && (
          <div className="p-4 rounded-2xl bg-[#0B253B] border border-[#20C6C3]/40 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#20C6C3] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Pedido #{context.active_order.order_number}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] border ${ORDER_STATUS_META[context.active_order.status].color}`}>
                {ORDER_STATUS_META[context.active_order.status].label}
              </span>
            </div>
            <p className="text-xs text-[#A7B4C2]">
              Total actual: <strong className="text-[#F5F8FC]">{formatCurrency(context.active_order.total_amount, currency)}</strong>
            </p>
          </div>
        )}

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
              selectedCat === 'all' ? 'bg-[#20C6C3] text-[#071B2B]' : 'bg-[#0B253B] border border-[#173F61] text-[#A7B4C2]'
            }`}
          >
            Todo el menú
          </button>
          {context.categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCat(c.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                selectedCat === c.id ? 'bg-[#20C6C3] text-[#071B2B]' : 'bg-[#0B253B] border border-[#173F61] text-[#A7B4C2]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Product List */}
        <div className="space-y-3">
          {visibleProducts.map((p) => (
            <div
              key={p.id}
              className={`bg-[#0B253B] border border-[#173F61] rounded-2xl p-3 flex gap-3.5 items-center ${!p.is_available ? 'opacity-50' : ''}`}
            >
              <div className="w-20 h-20 rounded-xl bg-[#071B2B] shrink-0 overflow-hidden flex items-center justify-center">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                ) : (
                  <Sparkles className="w-6 h-6 text-[#20C6C3]/40" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-sm text-[#F5F8FC]">{p.name}</h3>
                <p className="text-xs text-[#A7B4C2] line-clamp-2 mt-0.5">{p.description}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-bold text-sm text-[#20C6C3]">{formatCurrency(p.base_price, currency)}</span>
                  <button
                    type="button"
                    disabled={!p.is_available || !context.settings?.allow_qr_ordering}
                    onClick={() => {
                      setCustomProd(p);
                      setSelVar(p.variants?.[0] ?? null);
                      setSelAddons([]);
                      setItemNotes('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#1687D9] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {p.is_available ? 'Agregar' : 'Agotado'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Floating Cart Bar */}
      {cart.length > 0 && (
        <div className="fixed bottom-4 inset-x-4 z-40 max-w-xl mx-auto">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#1687D9] shadow-2xl flex items-center justify-between text-white font-semibold text-sm cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" /> Ver pedido ({cart.reduce((s, i) => s + i.quantity, 0)})
            </span>
            <span>{formatCurrency(cartTotal, currency)}</span>
          </button>
        </div>
      )}

      {/* Customize Modal */}
      <Modal open={Boolean(customProd)} onClose={() => setCustomProd(null)} title={customProd?.name || ''}>
        {customProd && (
          <div className="space-y-4">
            {customProd.variants?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#A7B4C2]">Elige el tamaño</p>
                <div className="grid grid-cols-2 gap-2">
                  {customProd.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelVar(v)}
                      className={`p-2.5 rounded-xl border text-xs text-left cursor-pointer ${
                        selVar?.id === v.id ? 'border-[#20C6C3] bg-[#20C6C3]/15' : 'border-[#173F61] bg-[#071B2B]'
                      }`}
                    >
                      <p className="font-semibold">{v.name}</p>
                      <p className="text-[#20C6C3]">+{formatCurrency(v.price_delta, currency)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {customProd.addons?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#A7B4C2]">Adiciones opcionales</p>
                <div className="grid grid-cols-2 gap-2">
                  {customProd.addons.map((a) => {
                    const active = selAddons.some((x) => x.id === a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setSelAddons((prev) => active ? prev.filter((x) => x.id !== a.id) : [...prev, a])}
                        className={`p-2 rounded-xl border text-xs text-left cursor-pointer ${
                          active ? 'border-[#20C6C3] bg-[#20C6C3]/15' : 'border-[#173F61] bg-[#071B2B]'
                        }`}
                      >
                        <p className="font-medium">{a.name}</p>
                        <p className="text-[#20C6C3]">+{formatCurrency(a.price, currency)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <input placeholder="¿Alguna preferencia? (ej. sin pitillo)" value={itemNotes} onChange={(e) => setItemNotes(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />

            <button
              type="button"
              onClick={addCustomized}
              className="w-full py-2.5 rounded-xl bg-[#20C6C3] text-[#071B2B] font-bold text-sm cursor-pointer"
            >
              Añadir al pedido
            </button>
          </div>
        )}
      </Modal>

      {/* Cart Checkout Modal */}
      <Modal open={cartOpen} onClose={() => setCartOpen(false)} title="Tu pedido en mesa">
        <div className="space-y-4">
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {cart.map((it) => (
              <div key={it.key} className="flex items-center justify-between p-2.5 rounded-xl bg-[#071B2B] text-xs">
                <div>
                  <p className="font-semibold">{it.product.name} {it.variant ? `(${it.variant.name})` : ''}</p>
                  <p className="text-[#20C6C3]">{formatCurrency(unitPriceOf(it) * it.quantity, currency)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setCart((p) => p.map((x) => x.key === it.key ? { ...x, quantity: x.quantity - 1 } : x).filter((x) => x.quantity > 0))} className="p-1 rounded bg-[#0F2F4A]"><Minus className="w-3 h-3" /></button>
                  <span>{it.quantity}</span>
                  <button type="button" onClick={() => setCart((p) => p.map((x) => x.key === it.key ? { ...x, quantity: x.quantity + 1 } : x))} className="p-1 rounded bg-[#0F2F4A]"><Plus className="w-3 h-3" /></button>
                </div>
              </div>
            ))}
          </div>

          <input placeholder="Tu nombre (opcional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />

          <div className="flex justify-between font-bold text-base">
            <span>Total</span>
            <span className="text-[#20C6C3]">{formatCurrency(cartTotal, currency)}</span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmitOrder}
            className="w-full py-3 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Enviando pedido...' : 'Confirmar y enviar a cocina'}
          </button>
        </div>
      </Modal>

      <Modal open={wifiOpen} onClose={() => setWifiOpen(false)} title="Red Wi-Fi del Establecimiento" maxWidth="sm">
        <div className="space-y-2 text-sm">
          <p className="text-[#A7B4C2]">Red: <strong className="text-[#F5F8FC]">{context.settings?.wifi_ssid}</strong></p>
          <p className="text-[#A7B4C2]">Clave: <strong className="text-[#20C6C3] font-mono">{context.settings?.wifi_password || 'Sin clave'}</strong></p>
        </div>
      </Modal>
    </div>
  );
}
