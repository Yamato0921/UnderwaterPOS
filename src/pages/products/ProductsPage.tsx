import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Package, Search, Edit2, Star, Ban, FolderPlus, Upload, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Category, Product, ProductVariant, ProductAddon } from '@/types/database';
import { formatCurrency } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from 'sonner';

export function ProductsPage() {
  const { profile, settings } = useAuth();
  const currency = settings?.currency || 'COP';

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [addons, setAddons] = useState<ProductAddon[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<string>('all');

  const [catModal, setCatModal] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const [prodModal, setProdModal] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    description: '',
    category_id: '',
    base_price: '',
    estimated_cost: '',
    image_url: '',
    is_featured: false,
    track_recipe_stock: true,
  });
  const [variantsDraft, setVariantsDraft] = useState<{ name: string; price_delta: number }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [addonModal, setAddonModal] = useState(false);
  const [addonForm, setAddonForm] = useState({ name: '', price: '', estimated_cost: '' });

  const loadAll = useCallback(async () => {
    if (!profile?.business_id) return;
    setLoading(true);
    const bizId = profile.business_id;
    const [{ data: cats }, { data: prods }, { data: adds }] = await Promise.all([
      supabase.from('categories').select('*').eq('business_id', bizId).order('sort_order'),
      supabase
        .from('products')
        .select('*, category:categories(*), variants:product_variants(*)')
        .eq('business_id', bizId)
        .order('created_at', { ascending: false }),
      supabase.from('product_addons').select('*').eq('business_id', bizId).order('name'),
    ]);
    setCategories((cats as Category[]) || []);
    setProducts((prods as Product[]) || []);
    setAddons((adds as ProductAddon[]) || []);
    setLoading(false);
  }, [profile?.business_id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id) return;
    const { error } = await supabase.from('categories').insert({
      business_id: profile.business_id,
      name: catName,
      description: catDesc || null,
      sort_order: categories.length + 1,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Categoría creada');
    setCatModal(false);
    setCatName('');
    setCatDesc('');
    loadAll();
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile?.business_id) return;
    setUploading(true);
    const ext = file.name.split('.').pop();
    const path = `${profile.business_id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file, { upsert: true });
    if (error) {
      toast.error('Error subiendo imagen: ' + error.message);
      setUploading(false);
      return;
    }
    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    setProdForm((f) => ({ ...f, image_url: data.publicUrl }));
    setUploading(false);
    toast.success('Imagen cargada');
  };

  const openNewProduct = () => {
    setEditingProd(null);
    setProdForm({
      name: '',
      description: '',
      category_id: categories[0]?.id || '',
      base_price: '',
      estimated_cost: '',
      image_url: '',
      is_featured: false,
      track_recipe_stock: true,
    });
    setVariantsDraft([]);
    setProdModal(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProd(p);
    setProdForm({
      name: p.name,
      description: p.description || '',
      category_id: p.category_id || '',
      base_price: String(p.base_price),
      estimated_cost: String(p.estimated_cost),
      image_url: p.image_url || '',
      is_featured: p.is_featured,
      track_recipe_stock: p.track_recipe_stock,
    });
    setVariantsDraft((p.variants || []).map((v: ProductVariant) => ({ name: v.name, price_delta: v.price_delta })));
    setProdModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id) return;
    setSaving(true);

    const payload = {
      business_id: profile.business_id,
      category_id: prodForm.category_id || null,
      name: prodForm.name,
      description: prodForm.description || null,
      base_price: Number(prodForm.base_price) || 0,
      estimated_cost: Number(prodForm.estimated_cost) || 0,
      image_url: prodForm.image_url || null,
      is_featured: prodForm.is_featured,
      track_recipe_stock: prodForm.track_recipe_stock,
    };

    let productId = editingProd?.id;

    if (editingProd) {
      const { error } = await supabase.from('products').update(payload).eq('id', editingProd.id);
      if (error) {
        toast.error(error.message);
        setSaving(false);
        return;
      }
      await supabase.from('product_variants').delete().eq('product_id', editingProd.id);
    } else {
      const { data, error } = await supabase.from('products').insert(payload).select().single();
      if (error || !data) {
        toast.error(error?.message || 'Error al crear producto');
        setSaving(false);
        return;
      }
      productId = data.id;
    }

    if (productId && variantsDraft.length > 0) {
      await supabase.from('product_variants').insert(
        variantsDraft
          .filter((v) => v.name.trim())
          .map((v, i) => ({
            business_id: profile.business_id,
            product_id: productId,
            name: v.name.trim(),
            price_delta: Number(v.price_delta) || 0,
            sort_order: i + 1,
          }))
      );
    }

    toast.success(editingProd ? 'Producto actualizado' : 'Producto creado');
    setSaving(false);
    setProdModal(false);
    loadAll();
  };

  const toggleOutOfStock = async (p: Product) => {
    await supabase.from('products').update({ out_of_stock_manual: !p.out_of_stock_manual }).eq('id', p.id);
    toast.success(!p.out_of_stock_manual ? 'Marcado como agotado' : 'Disponible nuevamente');
    loadAll();
  };

  const toggleFeatured = async (p: Product) => {
    await supabase.from('products').update({ is_featured: !p.is_featured }).eq('id', p.id);
    loadAll();
  };

  const handleCreateAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id) return;
    const { error } = await supabase.from('product_addons').insert({
      business_id: profile.business_id,
      name: addonForm.name,
      price: Number(addonForm.price) || 0,
      estimated_cost: Number(addonForm.estimated_cost) || 0,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Adición creada');
    setAddonModal(false);
    setAddonForm({ name: '', price: '', estimated_cost: '' });
    loadAll();
  };

  const filtered = products.filter((p) => {
    const matchesCat = selectedCat === 'all' || p.category_id === selectedCat;
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Productos y Categorías</h1>
          <p className="text-sm text-[#A7B4C2]">Catálogo comercial, tamaños, adiciones y disponibilidad para POS y Menú QR</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCatModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] hover:border-[#20C6C3] text-sm cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 text-[#20C6C3]" /> Categoría
          </button>
          <button
            type="button"
            onClick={() => setAddonModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] hover:border-[#20C6C3] text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#20C6C3]" /> Adición
          </button>
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nuevo producto
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
              selectedCat === 'all' ? 'bg-[#1687D9] text-white' : 'bg-[#0B253B] border border-[#173F61] text-[#A7B4C2]'
            }`}
          >
            Todas ({products.length})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCat(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                selectedCat === c.id ? 'bg-[#1687D9] text-white' : 'bg-[#0B253B] border border-[#173F61] text-[#A7B4C2]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-[#A7B4C2] absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar producto..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-sm text-[#F5F8FC] focus:outline-none focus:border-[#20C6C3]"
          />
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#A7B4C2]">Cargando catálogo...</p>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No hay productos en esta vista"
          description="Crea categorías y productos para empezar a vender en POS y Menú QR."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((p) => (
            <div key={p.id} className="bg-[#0B253B] border border-[#173F61] rounded-2xl overflow-hidden flex flex-col">
              <div className="h-36 bg-[#071B2B] relative flex items-center justify-center">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                ) : (
                  <Package className="w-10 h-10 text-[#173F61]" />
                )}
                {p.out_of_stock_manual && (
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                    AGOTADO
                  </span>
                )}
                {p.is_featured && (
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#20C6C3] text-[#071B2B] text-[10px] font-bold">
                    DESTACADO
                  </span>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <span className="text-[11px] text-[#20C6C3] font-medium">{p.category?.name || 'Sin categoría'}</span>
                  <h3 className="font-semibold text-[#F5F8FC] mt-0.5">{p.name}</h3>
                  <p className="text-xs text-[#A7B4C2] line-clamp-2 mt-1">{p.description}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#173F61]/60">
                  <div>
                    <p className="text-base font-bold text-[#F5F8FC]">{formatCurrency(p.base_price, currency)}</p>
                    <p className="text-[11px] text-[#A7B4C2]">Costo est.: {formatCurrency(p.estimated_cost, currency)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleFeatured(p)}
                      className={`p-1.5 rounded-lg bg-[#0F2F4A] cursor-pointer ${p.is_featured ? 'text-[#20C6C3]' : 'text-[#A7B4C2]'}`}
                      title="Destacar"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleOutOfStock(p)}
                      className={`p-1.5 rounded-lg bg-[#0F2F4A] cursor-pointer ${p.out_of_stock_manual ? 'text-rose-400' : 'text-[#A7B4C2]'}`}
                      title="Marcar agotado"
                    >
                      <Ban className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className="p-1.5 rounded-lg bg-[#0F2F4A] text-[#A7B4C2] hover:text-white cursor-pointer"
                      title="Editar"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Global Addons summary */}
      {addons.length > 0 && (
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-[#F5F8FC] mb-2">Adiciones disponibles ({addons.length})</h2>
          <div className="flex flex-wrap gap-2">
            {addons.map((a) => (
              <span key={a.id} className="px-3 py-1 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs">
                {a.name} • <strong className="text-[#20C6C3]">{formatCurrency(a.price, currency)}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      <Modal open={catModal} onClose={() => setCatModal(false)} title="Nueva categoría" maxWidth="sm">
        <form onSubmit={handleCreateCategory} className="space-y-3">
          <input required placeholder="Nombre (ej. Granizados)" value={catName} onChange={(e) => setCatName(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input placeholder="Descripción breve" value={catDesc} onChange={(e) => setCatDesc(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Crear categoría</button>
        </form>
      </Modal>

      <Modal open={addonModal} onClose={() => setAddonModal(false)} title="Nueva adición / topping" maxWidth="sm">
        <form onSubmit={handleCreateAddon} className="space-y-3">
          <input required placeholder="Nombre (ej. Leche Condensada)" value={addonForm.name} onChange={(e) => setAddonForm({ ...addonForm, name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required type="number" min="0" placeholder="Precio venta" value={addonForm.price} onChange={(e) => setAddonForm({ ...addonForm, price: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input type="number" min="0" placeholder="Costo est." value={addonForm.estimated_cost} onChange={(e) => setAddonForm({ ...addonForm, estimated_cost: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Crear adición</button>
        </form>
      </Modal>

      <Modal open={prodModal} onClose={() => setProdModal(false)} title={editingProd ? 'Editar producto' : 'Nuevo producto'} maxWidth="lg">
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Nombre del producto" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <select value={prodForm.category_id} onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
              <option value="">Sin categoría</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <textarea placeholder="Descripción comercial" rows={2} value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required type="number" min="0" placeholder="Precio de venta" value={prodForm.base_price} onChange={(e) => setProdForm({ ...prodForm, base_price: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input type="number" min="0" placeholder="Costo estimado" value={prodForm.estimated_cost} onChange={(e) => setProdForm({ ...prodForm, estimated_cost: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>

          <div className="flex items-center gap-3">
            <input placeholder="URL de imagen (o sube un archivo)" value={prodForm.image_url} onChange={(e) => setProdForm({ ...prodForm, image_url: e.target.value })} className="flex-1 px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F2F4A] border border-[#173F61] text-xs cursor-pointer">
              <Upload className="w-4 h-4 text-[#20C6C3]" />
              {uploading ? 'Subiendo...' : 'Subir foto'}
              <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
            </label>
          </div>

          {/* Variantes / Tamaños */}
          <div className="space-y-2 border-t border-[#173F61] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#A7B4C2]">Tamaños / Variantes</span>
              <button
                type="button"
                onClick={() => setVariantsDraft([...variantsDraft, { name: '', price_delta: 0 }])}
                className="text-xs text-[#20C6C3] hover:underline cursor-pointer"
              >
                + Agregar tamaño
              </button>
            </div>
            {variantsDraft.map((v, i) => (
              <div key={i} className="flex items-center gap-2">
                <input placeholder="Nombre (ej. Grande 22oz)" value={v.name} onChange={(e) => {
                  const next = [...variantsDraft];
                  next[i].name = e.target.value;
                  setVariantsDraft(next);
                }} className="flex-1 px-3 py-1.5 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs" />
                <input type="number" placeholder="+ Precio" value={v.price_delta} onChange={(e) => {
                  const next = [...variantsDraft];
                  next[i].price_delta = Number(e.target.value);
                  setVariantsDraft(next);
                }} className="w-28 px-3 py-1.5 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs" />
                <button type="button" onClick={() => setVariantsDraft(variantsDraft.filter((_, idx) => idx !== i))} className="p-1.5 text-rose-400 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-6 text-xs text-[#A7B4C2]">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prodForm.is_featured} onChange={(e) => setProdForm({ ...prodForm, is_featured: e.target.checked })} />
              Producto destacado
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={prodForm.track_recipe_stock} onChange={(e) => setProdForm({ ...prodForm, track_recipe_stock: e.target.checked })} />
              Descontar inventario por receta
            </label>
          </div>

          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            {saving ? 'Guardando...' : 'Guardar producto'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
