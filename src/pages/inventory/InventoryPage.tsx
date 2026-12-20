import React, { useEffect, useState, useCallback } from 'react';
import { Boxes, Plus, ArrowUpDown, AlertTriangle, Search, History } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Ingredient, InventoryMovement, InventoryMovementType, Supplier } from '@/types/database';
import { formatCurrency, formatDateTime, getIngredientStock, MOVEMENT_TYPE_LABELS } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { toast } from 'sonner';

export function InventoryPage() {
  const { profile, settings } = useAuth();
  const currency = settings?.currency || 'COP';

  const [tab, setTab] = useState<'stock' | 'movements'>('stock');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [newOpen, setNewOpen] = useState(false);
  const [newForm, setNewForm] = useState({ name: '', unit: 'g', min_stock: '0', unit_cost: '0', initial_stock: '0', supplier_id: '' });

  const [adjTarget, setAdjTarget] = useState<Ingredient | null>(null);
  const [adjForm, setAdjForm] = useState({ movement_type: 'entry' as InventoryMovementType, quantity: '', unit_cost: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!profile?.business_id) return;
    setLoading(true);
    const bizId = profile.business_id;
    const [{ data: ingData }, { data: supData }, { data: movData }] = await Promise.all([
      supabase.from('ingredients').select('*, inventory(quantity, reserved_quantity), supplier:suppliers(name)').eq('business_id', bizId).eq('is_active', true).order('name'),
      supabase.from('suppliers').select('*').eq('business_id', bizId).eq('is_active', true).order('name'),
      supabase.from('inventory_movements').select('*, ingredient:ingredients(name, unit), creator:profiles(full_name)').eq('business_id', bizId).order('created_at', { ascending: false }).limit(200),
    ]);
    setIngredients((ingData as Ingredient[]) || []);
    setSuppliers((supData as Supplier[]) || []);
    setMovements((movData as InventoryMovement[]) || []);
    setLoading(false);
  }, [profile?.business_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id) return;
    setSaving(true);

    const { data: ing, error } = await supabase
      .from('ingredients')
      .insert({
        business_id: profile.business_id,
        name: newForm.name,
        unit: newForm.unit,
        min_stock: Number(newForm.min_stock) || 0,
        unit_cost: Number(newForm.unit_cost) || 0,
        supplier_id: newForm.supplier_id || null,
      })
      .select()
      .single();

    if (error || !ing) {
      toast.error(error?.message || 'Error al crear insumo');
      setSaving(false);
      return;
    }

    const initialQty = Number(newForm.initial_stock) || 0;
    if (initialQty > 0) {
      await supabase.rpc('adjust_inventory', {
        p_ingredient_id: ing.id,
        p_movement_type: 'entry',
        p_quantity_delta: initialQty,
        p_unit_cost: Number(newForm.unit_cost) || 0,
        p_notes: 'Inventario inicial',
        p_idempotency_key: `init:${ing.id}`,
      });
    } else {
      await supabase.from('inventory').insert({ business_id: profile.business_id, ingredient_id: ing.id, quantity: 0 });
    }

    toast.success('Insumo registrado');
    setSaving(false);
    setNewOpen(false);
    setNewForm({ name: '', unit: 'g', min_stock: '0', unit_cost: '0', initial_stock: '0', supplier_id: '' });
    loadData();
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjTarget) return;
    setSaving(true);

    const qty = Number(adjForm.quantity);
    const isNegative = ['exit', 'waste'].includes(adjForm.movement_type);
    const delta = isNegative ? -Math.abs(qty) : qty;

    const { error } = await supabase.rpc('adjust_inventory', {
      p_ingredient_id: adjTarget.id,
      p_movement_type: adjForm.movement_type,
      p_quantity_delta: delta,
      p_unit_cost: adjForm.unit_cost ? Number(adjForm.unit_cost) : null,
      p_notes: adjForm.notes || null,
      p_idempotency_key: `adj:${adjTarget.id}:${Date.now()}`,
    });

    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Movimiento registrado con auditoría');
    setAdjTarget(null);
    setAdjForm({ movement_type: 'entry', quantity: '', unit_cost: '', notes: '' });
    loadData();
  };

  const filteredIngs = ingredients.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));
  const lowCount = ingredients.filter((i) => getIngredientStock(i) <= Number(i.min_stock)).length;

  const pageSize = 15;
  const pagedMovements = movements.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Inventarios Inteligentes</h1>
          <p className="text-sm text-[#A7B4C2]">Materias primas, empaques, alertas de reposición y trazabilidad de movimientos</p>
        </div>
        <div className="flex items-center gap-2">
          {lowCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
              <AlertTriangle className="w-4 h-4" /> {lowCount} en stock bajo
            </span>
          )}
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nuevo insumo
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#0B253B] border border-[#173F61] p-1">
          <button
            type="button"
            onClick={() => setTab('stock')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
              tab === 'stock' ? 'bg-[#1687D9] text-white' : 'text-[#A7B4C2]'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" /> Existencias ({ingredients.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('movements')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
              tab === 'movements' ? 'bg-[#1687D9] text-white' : 'text-[#A7B4C2]'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Historial ({movements.length})
          </button>
        </div>

        {tab === 'stock' && (
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#A7B4C2] absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar insumo..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-sm"
            />
          </div>
        )}
      </div>

      {tab === 'stock' ? (
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl overflow-hidden">
          {loading ? (
            <p className="p-8 text-center text-sm text-[#A7B4C2]">Cargando inventario...</p>
          ) : filteredIngs.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={Boxes} title="Sin insumos registrados" description="Registra pulpas, vasos, tapas, hielo y materias primas." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
                  <tr>
                    <th className="px-4 py-3">Insumo</th>
                    <th className="px-4 py-3">Existencia</th>
                    <th className="px-4 py-3">Stock mínimo</th>
                    <th className="px-4 py-3">Costo unit.</th>
                    <th className="px-4 py-3">Proveedor</th>
                    <th className="px-4 py-3 text-right">Movimiento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#173F61]/60">
                  {filteredIngs.map((ing) => {
                    const stock = getIngredientStock(ing);
                    const isLow = stock <= Number(ing.min_stock);
                    return (
                      <tr key={ing.id} className="hover:bg-[#0F2F4A]/40">
                        <td className="px-4 py-3 font-semibold text-[#F5F8FC]">{ing.name}</td>
                        <td className="px-4 py-3">
                          <span className={`font-bold ${isLow ? 'text-amber-300' : 'text-[#20C6C3]'}`}>
                            {stock} {ing.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#A7B4C2]">{ing.min_stock} {ing.unit}</td>
                        <td className="px-4 py-3 text-xs">{formatCurrency(ing.unit_cost, currency)}</td>
                        <td className="px-4 py-3 text-xs text-[#A7B4C2]">{ing.supplier?.name || '—'}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setAdjTarget(ing);
                              setAdjForm({ movement_type: 'entry', quantity: '', unit_cost: String(ing.unit_cost), notes: '' });
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2F4A] hover:bg-[#1687D9]/20 text-xs text-[#20C6C3] cursor-pointer"
                          >
                            <ArrowUpDown className="w-3.5 h-3.5" /> Ajustar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-4 space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
                <tr>
                  <th className="px-3 py-2.5">Fecha</th>
                  <th className="px-3 py-2.5">Insumo</th>
                  <th className="px-3 py-2.5">Tipo</th>
                  <th className="px-3 py-2.5">Delta</th>
                  <th className="px-3 py-2.5">Stock final</th>
                  <th className="px-3 py-2.5">Notas</th>
                  <th className="px-3 py-2.5">Usuario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#173F61]/60 text-xs">
                {pagedMovements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2.5 text-[#A7B4C2]">{formatDateTime(m.created_at)}</td>
                    <td className="px-3 py-2.5 font-medium">{m.ingredient?.name}</td>
                    <td className="px-3 py-2.5 text-[#20C6C3] font-medium">{MOVEMENT_TYPE_LABELS[m.movement_type] || m.movement_type}</td>
                    <td className={`px-3 py-2.5 font-semibold ${m.quantity_delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {m.quantity_delta >= 0 ? `+${m.quantity_delta}` : m.quantity_delta} {m.ingredient?.unit}
                    </td>
                    <td className="px-3 py-2.5">{m.new_stock} {m.ingredient?.unit}</td>
                    <td className="px-3 py-2.5 text-[#A7B4C2]">{m.notes || '—'}</td>
                    <td className="px-3 py-2.5 text-[#A7B4C2]">{m.creator?.full_name || 'Sistema'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageSize={pageSize} total={movements.length} onPageChange={setPage} />
        </div>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Nuevo insumo o materia prima">
        <form onSubmit={handleCreateIngredient} className="space-y-3">
          <input required placeholder="Nombre (ej. Pulpa de Mango)" value={newForm.name} onChange={(e) => setNewForm({ ...newForm, name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <select value={newForm.unit} onChange={(e) => setNewForm({ ...newForm, unit: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
              <option value="g">Gramos (g)</option>
              <option value="ml">Mililitros (ml)</option>
              <option value="und">Unidades (und)</option>
              <option value="kg">Kilogramos (kg)</option>
              <option value="l">Litros (l)</option>
            </select>
            <select value={newForm.supplier_id} onChange={(e) => setNewForm({ ...newForm, supplier_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
              <option value="">Sin proveedor</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <input type="number" step="0.001" min="0" placeholder="Stock inicial" value={newForm.initial_stock} onChange={(e) => setNewForm({ ...newForm, initial_stock: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input type="number" step="0.001" min="0" placeholder="Stock mín." value={newForm.min_stock} onChange={(e) => setNewForm({ ...newForm, min_stock: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input type="number" step="0.01" min="0" placeholder="Costo unit." value={newForm.unit_cost} onChange={(e) => setNewForm({ ...newForm, unit_cost: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            {saving ? 'Guardando...' : 'Guardar insumo'}
          </button>
        </form>
      </Modal>

      <Modal open={Boolean(adjTarget)} onClose={() => setAdjTarget(null)} title={`Movimiento: ${adjTarget?.name ?? ''}`}>
        <form onSubmit={handleAdjust} className="space-y-3">
          <select value={adjForm.movement_type} onChange={(e) => setAdjForm({ ...adjForm, movement_type: e.target.value as InventoryMovementType })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
            <option value="entry">Entrada</option>
            <option value="exit">Salida</option>
            <option value="waste">Merma / Desperdicio</option>
            <option value="return">Devolución</option>
            <option value="adjustment">Ajuste (+/-)</option>
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input required type="number" step="0.001" placeholder={`Cantidad (${adjTarget?.unit})`} value={adjForm.quantity} onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input type="number" step="0.01" min="0" placeholder="Costo unitario (opc.)" value={adjForm.unit_cost} onChange={(e) => setAdjForm({ ...adjForm, unit_cost: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <input required placeholder="Motivo / observación obligatoria" value={adjForm.notes} onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            {saving ? 'Registrando...' : 'Aplicar movimiento'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
