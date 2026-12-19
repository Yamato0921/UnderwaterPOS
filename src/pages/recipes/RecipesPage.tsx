import { useEffect, useState, useCallback } from 'react';
import { BookOpen, Plus, Trash2, Save, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Ingredient, Product } from '@/types/database';
import { formatCurrency, getIngredientStock } from '@/lib/format';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from 'sonner';

interface RecipeItemDraft {
  ingredient_id: string;
  quantity: number;
  unit: string;
}

export function RecipesPage() {
  const { profile, settings } = useAuth();
  const currency = settings?.currency || 'COP';

  const [products, setProducts] = useState<Product[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [selectedProd, setSelectedProd] = useState<Product | null>(null);
  const [items, setItems] = useState<RecipeItemDraft[]>([]);
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadBase = useCallback(async () => {
    if (!profile?.business_id) return;
    const [{ data: prods }, { data: ings }] = await Promise.all([
      supabase.from('products').select('*').eq('business_id', profile.business_id).eq('is_active', true).order('name'),
      supabase.from('ingredients').select('*, inventory(quantity)').eq('business_id', profile.business_id).eq('is_active', true).order('name'),
    ]);
    const pList = (prods as Product[]) || [];
    setProducts(pList);
    setIngredients((ings as Ingredient[]) || []);
    if (pList.length > 0 && !selectedProd) {
      setSelectedProd(pList[0]);
    }
  }, [profile?.business_id, selectedProd]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  const loadRecipeForProduct = useCallback(async (product: Product) => {
    const { data: rec } = await supabase
      .from('recipes')
      .select('id, items:recipe_items(ingredient_id, quantity, unit)')
      .eq('product_id', product.id)
      .maybeSingle();

    if (rec) {
      setRecipeId(rec.id);
      setItems((rec.items as RecipeItemDraft[]) || []);
    } else {
      setRecipeId(null);
      setItems([]);
    }
  }, []);

  useEffect(() => {
    if (selectedProd) loadRecipeForProduct(selectedProd);
  }, [selectedProd, loadRecipeForProduct]);

  const addItem = () => {
    if (ingredients.length === 0) {
      toast.error('Primero registra ingredientes en Inventarios.');
      return;
    }
    const first = ingredients[0];
    setItems([...items, { ingredient_id: first.id, quantity: 1, unit: first.unit }]);
  };

  const calculatedCost = items.reduce((sum, it) => {
    const ing = ingredients.find((i) => i.id === it.ingredient_id);
    return sum + (ing ? Number(ing.unit_cost) * Number(it.quantity) : 0);
  }, 0);

  const maxProducible = items.length === 0
    ? null
    : Math.floor(
        Math.min(
          ...items.map((it) => {
            const ing = ingredients.find((i) => i.id === it.ingredient_id);
            if (!ing || it.quantity <= 0) return 0;
            return getIngredientStock(ing) / Number(it.quantity);
          })
        )
      );

  const handleSaveRecipe = async () => {
    if (!profile?.business_id || !selectedProd) return;
    setSaving(true);

    let targetRecipeId = recipeId;
    if (!targetRecipeId) {
      const { data: created, error } = await supabase
        .from('recipes')
        .insert({ business_id: profile.business_id, product_id: selectedProd.id, yield_qty: 1 })
        .select()
        .single();
      if (error || !created) {
        toast.error(error?.message || 'Error al crear receta');
        setSaving(false);
        return;
      }
      targetRecipeId = created.id;
      setRecipeId(targetRecipeId);
    }

    await supabase.from('recipe_items').delete().eq('recipe_id', targetRecipeId);
    if (items.length > 0) {
      const { error } = await supabase.from('recipe_items').insert(
        items.map((it) => ({
          business_id: profile.business_id,
          recipe_id: targetRecipeId,
          ingredient_id: it.ingredient_id,
          quantity: Number(it.quantity),
          unit: it.unit,
        }))
      );
      if (error) {
        toast.error(error.message);
        setSaving(false);
        return;
      }
    }

    // Actualizar costo estimado del producto y disponibilidad
    await supabase
      .from('products')
      .update({
        estimated_cost: calculatedCost,
        is_available: maxProducible === null ? true : maxProducible > 0,
      })
      .eq('id', selectedProd.id);

    toast.success('Receta guardada y costo actualizado');
    setSaving(false);
    loadBase();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F8FC]">Recetas y Costos de Producción</h1>
        <p className="text-sm text-[#A7B4C2]">Define los insumos exactos por producto para descuento automático y cálculo de margen</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-4 space-y-2 max-h-[600px] overflow-y-auto">
          <p className="text-xs font-semibold text-[#A7B4C2] uppercase px-2">Selecciona un producto</p>
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProd(p)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition cursor-pointer flex items-center justify-between ${
                selectedProd?.id === p.id
                  ? 'bg-[#1687D9]/20 border border-[#20C6C3]/40 text-[#F5F8FC]'
                  : 'hover:bg-[#0F2F4A]/50 text-[#A7B4C2]'
              }`}
            >
              <span className="truncate">{p.name}</span>
              <span className="text-xs text-[#20C6C3]">{formatCurrency(p.base_price, currency)}</span>
            </button>
          ))}
        </div>

        <div className="lg:col-span-2 bg-[#0B253B] border border-[#173F61] rounded-2xl p-6 space-y-5">
          {!selectedProd ? (
            <EmptyState icon={BookOpen} title="Sin productos" description="Crea productos primero para asignarles recetas." />
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#173F61]">
                <div>
                  <h2 className="text-lg font-bold text-[#F5F8FC]">{selectedProd.name}</h2>
                  <p className="text-xs text-[#A7B4C2]">
                    Precio venta: {formatCurrency(selectedProd.base_price, currency)} • Costo receta:{' '}
                    <strong className="text-[#20C6C3]">{formatCurrency(calculatedCost, currency)}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {maxProducible !== null && (
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium ${
                      maxProducible > 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                    }`}>
                      {maxProducible > 0 ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                      Capacidad actual: {maxProducible} und
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F2F4A] border border-[#173F61] text-xs font-medium hover:border-[#20C6C3] cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-[#20C6C3]" /> Agregar insumo
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <p className="text-sm text-[#A7B4C2] py-6 text-center">Este producto aún no tiene ingredientes asociados.</p>
              ) : (
                <div className="space-y-2.5">
                  {items.map((it, idx) => {
                    const ing = ingredients.find((i) => i.id === it.ingredient_id);
                    return (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#071B2B]/60 p-3 rounded-xl border border-[#173F61]/60">
                        <select
                          value={it.ingredient_id}
                          onChange={(e) => {
                            const found = ingredients.find((x) => x.id === e.target.value);
                            const next = [...items];
                            next[idx].ingredient_id = e.target.value;
                            if (found) next[idx].unit = found.unit;
                            setItems(next);
                          }}
                          className="col-span-6 px-3 py-2 rounded-lg bg-[#0B253B] border border-[#173F61] text-xs"
                        >
                          {ingredients.map((i) => (
                            <option key={i.id} value={i.id}>{i.name} (disp: {getIngredientStock(i)} {i.unit})</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          value={it.quantity}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx].quantity = Number(e.target.value);
                            setItems(next);
                          }}
                          className="col-span-3 px-3 py-2 rounded-lg bg-[#0B253B] border border-[#173F61] text-xs"
                        />
                        <span className="col-span-2 text-xs text-[#A7B4C2] text-center">
                          {it.unit} ({formatCurrency((ing?.unit_cost ?? 0) * it.quantity, currency)})
                        </span>
                        <button
                          type="button"
                          onClick={() => setItems(items.filter((_, i) => i !== idx))}
                          className="col-span-1 flex justify-center text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveRecipe}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" /> {saving ? 'Guardando...' : 'Guardar receta'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
