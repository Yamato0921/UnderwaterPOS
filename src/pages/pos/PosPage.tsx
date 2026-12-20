import { useEffect, useState, useCallback } from 'react';
import { Search, ShoppingCart, Plus, Minus, Trash2, CreditCard, Banknote, Smartphone, Printer, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Category, Product, ProductVariant, ProductAddon, CashSession, DiningTable, PaymentMethod } from '@/types/database';
import { formatCurrency } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { ProductArtwork } from '@/components/ui/ProductArtwork';
import { toast } from 'sonner';

interface CartItem {
  key: string;
  product: Product;
  variant: ProductVariant | null;
  addons: ProductAddon[];
  quantity: number;
  notes: string;
}

export function PosPage() {
  const { profile, business, settings } = useAuth();
  const currency = settings?.currency || 'COP';

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [addons, setAddons] = useState<ProductAddon[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [openSession, setOpenSession] = useState<CashSession | null>(null);

  const [selectedCat, setSelectedCat] = useState('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedTableId, setSelectedTableId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [discount, setDiscount] = useState(0);

  // Customization modal
  const [customProd, setCustomProd] = useState<Product | null>(null);
  const [selVariant, setSelVariant] = useState<ProductVariant | null>(null);
  const [selAddons, setSelAddons] = useState<ProductAddon[]>([]);
  const [itemNotes, setItemNotes] = useState('');

  // Checkout modal
  const [payModal, setPayModal] = useState(false);
  const [payments, setPayments] = useState<{ method: PaymentMethod; amount: number; reference_code: string }[]>([
    { method: 'cash', amount: 0, reference_code: '' },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<{ orderNumber: number; total: number; items: CartItem[] } | null>(null);

  const loadData = useCallback(async () => {
    if (!profile?.business_id) return;
    const bizId = profile.business_id;
    const [{ data: cats }, { data: prods }, { data: adds }, { data: tbls }, { data: sess }] = await Promise.all([
      supabase.from('categories').select('*').eq('business_id', bizId).eq('is_active', true).order('sort_order'),
      supabase.from('products').select('*, variants:product_variants(*)').eq('business_id', bizId).eq('is_active', true).order('name'),
      supabase.from('product_addons').select('*').eq('business_id', bizId).eq('is_active', true),
      supabase.from('tables').select('*').eq('business_id', bizId).eq('is_active', true).order('table_number'),
      supabase.from('cash_sessions').select('*').eq('business_id', bizId).eq('status', 'open').order('opened_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    setCategories((cats as Category[]) || []);
    setProducts((prods as Product[]) || []);
    setAddons((adds as ProductAddon[]) || []);
    setTables((tbls as DiningTable[]) || []);
    setOpenSession((sess as CashSession) || null);
  }, [profile?.business_id]);

  useEffect(() => {
    loadData();
    if (!profile?.business_id) return;
    const ch = supabase
      .channel(`pos_sync:${profile.business_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products', filter: `business_id=eq.${profile.business_id}` }, () => loadData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tables', filter: `business_id=eq.${profile.business_id}` }, () => loadData())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [loadData, profile?.business_id]);

  const handleProductClick = (p: Product) => {
    if (p.out_of_stock_manual || !p.is_available) {
      toast.error('Producto agotado');
      return;
    }
    const activeVariants = (p.variants || []).filter((v) => v.is_active);
    if (activeVariants.length === 0 && addons.length === 0) {
      addToCart(p, null, [], '');
    } else {
      setCustomProd(p);
      setSelVariant(activeVariants[0] ?? null);
      setSelAddons([]);
      setItemNotes('');
    }
  };

  const addToCart = (product: Product, variant: ProductVariant | null, chosenAddons: ProductAddon[], notes: string) => {
    const addonKey = chosenAddons.map((a) => a.id).sort().join(',');
    const key = `${product.id}:${variant?.id || 'base'}:${addonKey}:${notes}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { key, product, variant, addons: chosenAddons, quantity: 1, notes }];
    });
  };

  const unitPriceOf = (it: CartItem) =>
    Number(it.product.base_price) +
    Number(it.variant?.price_delta || 0) +
    it.addons.reduce((s, a) => s + Number(a.price), 0);

  const subtotal = cart.reduce((sum, it) => sum + unitPriceOf(it) * it.quantity, 0);
  const total = Math.max(subtotal - (Number(discount) || 0), 0);

  const openCheckout = () => {
    if (cart.length === 0) return;
    setPayments([{ method: 'cash', amount: total, reference_code: '' }]);
    setPayModal(true);
  };

  const handleConfirmSale = async () => {
    const paidSum = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    if (paidSum < total) {
      toast.error('El monto pagado es menor al total de la venta');
      return;
    }
    setSubmitting(true);
    const idempotencyKey = `pos:${profile?.id}:${Date.now()}`;

    const { data, error } = await supabase.rpc('create_staff_order', {
      p_source: 'pos',
      p_table_id: selectedTableId || null,
      p_customer_name: customerName || null,
      p_discount_amount: Number(discount) || 0,
      p_items: cart.map((it) => ({
        product_id: it.product.id,
        variant_id: it.variant?.id || null,
        quantity: it.quantity,
        addon_ids: it.addons.map((a) => a.id),
        notes: it.notes || null,
      })),
      p_payments: payments.filter((p) => Number(p.amount) > 0),
      p_cash_session_id: openSession?.id || null,
      p_idempotency_key: idempotencyKey,
    });

    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(`Venta #${data.order_number} registrada`);
    setLastReceipt({ orderNumber: data.order_number, total, items: [...cart] });
    setCart([]);
    setDiscount(0);
    setCustomerName('');
    setSelectedTableId('');
    setPayModal(false);
  };

  const filteredProds = products.filter((p) => {
    const catOk = selectedCat === 'all' || p.category_id === selectedCat;
    const searchOk = p.name.toLowerCase().includes(search.toLowerCase());
    return catOk && searchOk;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-7rem)]">
      {/* Left: Catalog */}
      <div className="lg:col-span-8 flex flex-col gap-4 min-h-0">
        {!openSession && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>No hay una sesión de caja abierta. Abre una caja en el módulo <strong>Caja</strong> para cuadrar efectivo automáticamente.</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A7B4C2] absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar bebida o producto..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-sm"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedCat('all')}
              className={`px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                selectedCat === 'all' ? 'bg-[#1687D9] text-white' : 'bg-[#0B253B] border border-[#173F61] text-[#A7B4C2]'
              }`}
            >
              Todos
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCat(c.id)}
                className={`px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                  selectedCat === c.id ? 'bg-[#1687D9] text-white' : 'bg-[#0B253B] border border-[#173F61] text-[#A7B4C2]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 content-start pr-1">
          {filteredProds.map((p) => {
            const disabled = p.out_of_stock_manual || !p.is_available;
            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                onClick={() => handleProductClick(p)}
                className={`text-left bg-[#0B253B] border rounded-2xl overflow-hidden transition flex flex-col cursor-pointer ${
                  disabled ? 'opacity-45 border-rose-500/30 cursor-not-allowed' : 'border-[#173F61] hover:border-[#20C6C3]'
                }`}
              >
                <ProductArtwork imageUrl={p.image_url} name={p.name} className="h-28 w-full" />
                <div className="p-3 flex-1 flex flex-col justify-between">
                  <p className="text-xs font-semibold text-[#F5F8FC] line-clamp-2">{p.name}</p>
                  <p className="text-sm font-bold text-[#20C6C3] mt-1.5">{formatCurrency(p.base_price, currency)}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Cart */}
      <div className="lg:col-span-4 bg-[#0B253B] border border-[#173F61] rounded-2xl p-4 flex flex-col min-h-0">
        <div className="flex items-center justify-between pb-3 border-b border-[#173F61]">
          <h2 className="font-bold text-[#F5F8FC] flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-[#20C6C3]" /> Ticket actual
          </h2>
          {cart.length > 0 && (
            <button type="button" onClick={() => setCart([])} className="text-xs text-rose-400 hover:underline cursor-pointer">
              Vaciar
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 py-3 border-b border-[#173F61]">
          <select value={selectedTableId} onChange={(e) => setSelectedTableId(e.target.value)} className="px-2.5 py-1.5 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs">
            <option value="">Para llevar / Mostrador</option>
            {tables.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <input placeholder="Cliente (opcional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="px-2.5 py-1.5 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs" />
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-2">
          {cart.length === 0 ? (
            <p className="text-xs text-[#A7B4C2] text-center py-10">Selecciona productos del catálogo para iniciar la venta.</p>
          ) : (
            cart.map((it) => (
              <div key={it.key} className="p-2.5 rounded-xl bg-[#071B2B]/70 border border-[#173F61]/60 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#F5F8FC]">
                      {it.product.name} {it.variant ? `(${it.variant.name})` : ''}
                    </p>
                    {it.addons.length > 0 && (
                      <p className="text-[11px] text-[#20C6C3]">+ {it.addons.map((a) => a.name).join(', ')}</p>
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#F5F8FC]">{formatCurrency(unitPriceOf(it) * it.quantity, currency)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setCart((prev) => prev.map((x) => x.key === it.key ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))} className="p-1 rounded bg-[#0F2F4A] cursor-pointer"><Minus className="w-3 h-3" /></button>
                    <span className="text-xs font-semibold w-6 text-center">{it.quantity}</span>
                    <button type="button" onClick={() => setCart((prev) => prev.map((x) => x.key === it.key ? { ...x, quantity: x.quantity + 1 } : x))} className="p-1 rounded bg-[#0F2F4A] cursor-pointer"><Plus className="w-3 h-3" /></button>
                  </div>
                  <button type="button" onClick={() => setCart((prev) => prev.filter((x) => x.key !== it.key))} className="text-rose-400 p-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="pt-3 border-t border-[#173F61] space-y-2.5">
          <div className="flex justify-between text-xs text-[#A7B4C2]">
            <span>Subtotal</span>
            <span>{formatCurrency(subtotal, currency)}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-[#A7B4C2]">
            <span>Descuento</span>
            <input type="number" min="0" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-24 px-2 py-1 rounded-lg bg-[#071B2B] border border-[#173F61] text-right text-xs text-[#F5F8FC]" />
          </div>
          <div className="flex justify-between text-base font-bold text-[#F5F8FC]">
            <span>Total a pagar</span>
            <span className="text-[#20C6C3]">{formatCurrency(total, currency)}</span>
          </div>
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={openCheckout}
            className="w-full py-3 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-40"
          >
            Cobrar {formatCurrency(total, currency)}
          </button>
        </div>
      </div>

      {/* Customize Product Modal */}
      <Modal open={Boolean(customProd)} onClose={() => setCustomProd(null)} title={customProd?.name || ''}>
        {customProd && (
          <div className="space-y-4">
            {(customProd.variants || []).filter((v) => v.is_active).length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#A7B4C2]">Tamaño / Variante</p>
                <div className="grid grid-cols-2 gap-2">
                  {(customProd.variants || []).filter((v) => v.is_active).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelVariant(v)}
                      className={`p-2.5 rounded-xl border text-xs text-left cursor-pointer ${
                        selVariant?.id === v.id ? 'border-[#20C6C3] bg-[#20C6C3]/15 text-[#F5F8FC]' : 'border-[#173F61] bg-[#071B2B]'
                      }`}
                    >
                      <p className="font-semibold">{v.name}</p>
                      <p className="text-[#20C6C3]">+{formatCurrency(v.price_delta, currency)}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {addons.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#A7B4C2]">Adiciones</p>
                <div className="grid grid-cols-2 gap-2">
                  {addons.map((a) => {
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

            <input placeholder="Observaciones (ej. poco hielo)" value={itemNotes} onChange={(e) => setItemNotes(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />

            <button
              type="button"
              onClick={() => {
                addToCart(customProd, selVariant, selAddons, itemNotes);
                setCustomProd(null);
              }}
              className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer"
            >
              Agregar al ticket
            </button>
          </div>
        )}
      </Modal>

      {/* Payment Modal */}
      <Modal open={payModal} onClose={() => setPayModal(false)} title="Registrar pago">
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-[#071B2B] border border-[#173F61] flex justify-between items-center">
            <span className="text-xs text-[#A7B4C2]">Total a cobrar</span>
            <span className="text-xl font-bold text-[#20C6C3]">{formatCurrency(total, currency)}</span>
          </div>

          <div className="space-y-2.5">
            {payments.map((pay, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select value={pay.method} onChange={(e) => {
                  const next = [...payments];
                  next[idx].method = e.target.value as PaymentMethod;
                  setPayments(next);
                }} className="col-span-5 px-3 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs">
                  <option value="cash">Efectivo</option>
                  <option value="transfer">Transferencia</option>
                  <option value="card">Tarjeta</option>
                  <option value="other">Otro</option>
                </select>
                <input type="number" min="0" value={pay.amount} onChange={(e) => {
                  const next = [...payments];
                  next[idx].amount = Number(e.target.value);
                  setPayments(next);
                }} className="col-span-4 px-3 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs" />
                <input placeholder="Ref." value={pay.reference_code} onChange={(e) => {
                  const next = [...payments];
                  next[idx].reference_code = e.target.value;
                  setPayments(next);
                }} className="col-span-3 px-2.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs" />
              </div>
            ))}
            <button
              type="button"
              onClick={() => setPayments([...payments, { method: 'transfer', amount: 0, reference_code: '' }])}
              className="text-xs text-[#20C6C3] hover:underline cursor-pointer"
            >
              + Pago combinado
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#A7B4C2]">
            <Banknote className="w-4 h-4 text-[#20C6C3]" />
            <Smartphone className="w-4 h-4 text-[#1687D9]" />
            <CreditCard className="w-4 h-4 text-[#A7B4C2]" />
            <span>Cambio: {formatCurrency(Math.max(payments.reduce((s, p) => s + Number(p.amount || 0), 0) - total, 0), currency)}</span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirmSale}
            className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Procesando...' : 'Confirmar venta y descontar inventario'}
          </button>
        </div>
      </Modal>

      {/* Receipt Modal */}
      <Modal open={Boolean(lastReceipt)} onClose={() => setLastReceipt(null)} title="Comprobante de Venta" maxWidth="sm">
        {lastReceipt && (
          <div className="space-y-4 text-xs">
            <div className="text-center border-b border-[#173F61] pb-3">
              <p className="text-base font-bold text-[#F5F8FC]">{business?.name || 'UNDERWATER'}</p>
              <p className="text-[#A7B4C2]">Pedido #{lastReceipt.orderNumber}</p>
            </div>
            <div className="space-y-1.5">
              {lastReceipt.items.map((it) => (
                <div key={it.key} className="flex justify-between">
                  <span>{it.quantity}x {it.product.name}</span>
                  <span>{formatCurrency(unitPriceOf(it) * it.quantity, currency)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#173F61] pt-3 flex justify-between text-sm font-bold text-[#20C6C3]">
              <span>TOTAL</span>
              <span>{formatCurrency(lastReceipt.total, currency)}</span>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2 rounded-xl bg-[#0F2F4A] border border-[#173F61] text-white flex items-center justify-center gap-2 cursor-pointer no-print"
            >
              <Printer className="w-4 h-4" /> Imprimir comprobante
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
