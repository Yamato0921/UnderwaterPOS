import React, { useEffect, useState, useCallback } from 'react';
import { Truck, Plus, CheckCircle2, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Ingredient, Supplier, PurchaseStatus } from '@/types/database';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { toast } from 'sonner';

interface PurchaseRow {
  id: string;
  invoice_number: string | null;
  status: PurchaseStatus;
  total_amount: number;
  purchased_at: string;
  received_at: string | null;
  supplier?: { name: string } | null;
}

export function PurchasesPage() {
  const { profile, settings } = useAuth();
  const currency = settings?.currency || 'COP';

  const [tab, setTab] = useState<'purchases' | 'suppliers'>('purchases');
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);

  const [supModal, setSupModal] = useState(false);
  const [supForm, setSupForm] = useState({ name: '', tax_id: '', contact_name: '', phone: '', email: '', address: '' });

  const [purModal, setPurModal] = useState(false);
  const [purHeader, setPurHeader] = useState({ supplier_id: '', invoice_number: '', notes: '' });
  const [purItems, setPurItems] = useState<{ ingredient_id: string; quantity: number; unit_cost: number }[]>([]);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    if (!profile?.business_id) return;
    const bizId = profile.business_id;
    const [{ data: pData }, { data: sData }, { data: iData }] = await Promise.all([
      supabase.from('purchases').select('*, supplier:suppliers(name)').eq('business_id', bizId).order('created_at', { ascending: false }),
      supabase.from('suppliers').select('*').eq('business_id', bizId).eq('is_active', true).order('name'),
      supabase.from('ingredients').select('*').eq('business_id', bizId).eq('is_active', true).order('name'),
    ]);
    setPurchases((pData as PurchaseRow[]) || []);
    setSuppliers((sData as Supplier[]) || []);
    setIngredients((iData as Ingredient[]) || []);
  }, [profile?.business_id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id) return;
    const { error } = await supabase.from('suppliers').insert({ business_id: profile.business_id, ...supForm });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Proveedor registrado');
    setSupModal(false);
    setSupForm({ name: '', tax_id: '', contact_name: '', phone: '', email: '', address: '' });
    loadAll();
  };

  const handleCreatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id || purItems.length === 0) {
      toast.error('Agrega al menos un insumo a la compra');
      return;
    }
    setSaving(true);
    const total = purItems.reduce((acc, it) => acc + it.quantity * it.unit_cost, 0);

    const { data: purchase, error } = await supabase
      .from('purchases')
      .insert({
        business_id: profile.business_id,
        supplier_id: purHeader.supplier_id || null,
        invoice_number: purHeader.invoice_number || null,
        notes: purHeader.notes || null,
        total_amount: total,
        created_by: profile.id,
      })
      .select()
      .single();

    if (error || !purchase) {
      toast.error(error?.message || 'Error al registrar compra');
      setSaving(false);
      return;
    }

    await supabase.from('purchase_items').insert(
      purItems.map((it) => ({
        business_id: profile.business_id,
        purchase_id: purchase.id,
        ingredient_id: it.ingredient_id,
        quantity: it.quantity,
        unit_cost: it.unit_cost,
        subtotal: it.quantity * it.unit_cost,
      }))
    );

    toast.success('Compra registrada (pendiente de recepción)');
    setSaving(false);
    setPurModal(false);
    setPurItems([]);
    setPurHeader({ supplier_id: '', invoice_number: '', notes: '' });
    loadAll();
  };

  const handleReceive = async (purchaseId: string) => {
    const { error } = await supabase.rpc('receive_purchase', { p_purchase_id: purchaseId });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Mercancía recibida e inventario actualizado');
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Compras y Proveedores</h1>
          <p className="text-sm text-[#A7B4C2]">Control de abastecimiento, costos de insumos y recepción atómica en inventario</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSupModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#20C6C3]" /> Proveedor
          </button>
          <button
            type="button"
            onClick={() => {
              if (ingredients.length > 0 && purItems.length === 0) {
                setPurItems([{ ingredient_id: ingredients[0].id, quantity: 1, unit_cost: ingredients[0].unit_cost }]);
              }
              setPurModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1687D9] text-white text-sm font-semibold cursor-pointer"
          >
            <Truck className="w-4 h-4" /> Registrar compra
          </button>
        </div>
      </div>

      <div className="inline-flex rounded-xl bg-[#0B253B] border border-[#173F61] p-1">
        <button
          type="button"
          onClick={() => setTab('purchases')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${tab === 'purchases' ? 'bg-[#1687D9] text-white' : 'text-[#A7B4C2]'}`}
        >
          Compras ({purchases.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('suppliers')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${tab === 'suppliers' ? 'bg-[#1687D9] text-white' : 'text-[#A7B4C2]'}`}
        >
          Proveedores ({suppliers.length})
        </button>
      </div>

      {tab === 'purchases' ? (
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
              <tr>
                <th className="px-4 py-3">Factura</th>
                <th className="px-4 py-3">Proveedor</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#173F61]/60">
              {purchases.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.invoice_number || p.id.slice(0, 8)}</td>
                  <td className="px-4 py-3">{p.supplier?.name || 'General'}</td>
                  <td className="px-4 py-3 text-xs text-[#A7B4C2]">{formatDateTime(p.purchased_at)}</td>
                  <td className="px-4 py-3 font-semibold text-[#20C6C3]">{formatCurrency(p.total_amount, currency)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs ${
                      p.status === 'received' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {p.status === 'received' ? 'Recibida' : 'Pendiente'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleReceive(p.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-medium cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Recibir mercancía
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map((s) => (
            <div key={s.id} className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-4 space-y-1.5">
              <h3 className="font-semibold text-[#F5F8FC]">{s.name}</h3>
              <p className="text-xs text-[#20C6C3]">{s.contact_name || 'Sin contacto'} • {s.phone || '—'}</p>
              <p className="text-xs text-[#A7B4C2]">{s.email || 'Sin correo'}</p>
              <p className="text-xs text-[#A7B4C2]">{s.address || 'Sin dirección'}</p>
            </div>
          ))}
        </div>
      )}

      <Modal open={supModal} onClose={() => setSupModal(false)} title="Nuevo proveedor">
        <form onSubmit={handleCreateSupplier} className="space-y-3">
          <input required placeholder="Razón social / Nombre" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="NIT / ID" value={supForm.tax_id} onChange={(e) => setSupForm({ ...supForm, tax_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input placeholder="Contacto" value={supForm.contact_name} onChange={(e) => setSupForm({ ...supForm, contact_name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Teléfono" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input type="email" placeholder="Correo" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <input placeholder="Dirección" value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Guardar proveedor</button>
        </form>
      </Modal>

      <Modal open={purModal} onClose={() => setPurModal(false)} title="Registrar compra de insumos" maxWidth="lg">
        <form onSubmit={handleCreatePurchase} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <select value={purHeader.supplier_id} onChange={(e) => setPurHeader({ ...purHeader, supplier_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
              <option value="">Proveedor general</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input placeholder="N° Factura / Remisión" value={purHeader.invoice_number} onChange={(e) => setPurHeader({ ...purHeader, invoice_number: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-[#A7B4C2]">Detalle de insumos</span>
              <button
                type="button"
                onClick={() => ingredients[0] && setPurItems([...purItems, { ingredient_id: ingredients[0].id, quantity: 1, unit_cost: ingredients[0].unit_cost }])}
                className="text-xs text-[#20C6C3] cursor-pointer"
              >
                + Añadir línea
              </button>
            </div>
            {purItems.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select value={it.ingredient_id} onChange={(e) => {
                  const next = [...purItems];
                  next[idx].ingredient_id = e.target.value;
                  setPurItems(next);
                }} className="col-span-5 px-2.5 py-2 rounded-lg bg-[#071B2B] border border-[#173F61] text-xs">
                  {ingredients.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
                </select>
                <input type="number" step="0.001" min="0.001" placeholder="Cant." value={it.quantity} onChange={(e) => {
                  const next = [...purItems];
                  next[idx].quantity = Number(e.target.value);
                  setPurItems(next);
                }} className="col-span-3 px-2.5 py-2 rounded-lg bg-[#071B2B] border border-[#173F61] text-xs" />
                <input type="number" step="0.01" min="0" placeholder="Costo unit." value={it.unit_cost} onChange={(e) => {
                  const next = [...purItems];
                  next[idx].unit_cost = Number(e.target.value);
                  setPurItems(next);
                }} className="col-span-3 px-2.5 py-2 rounded-lg bg-[#071B2B] border border-[#173F61] text-xs" />
                <button type="button" onClick={() => setPurItems(purItems.filter((_, i) => i !== idx))} className="col-span-1 text-rose-400 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            {saving ? 'Guardando...' : 'Registrar compra'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
