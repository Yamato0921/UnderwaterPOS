import React, { useEffect, useState, useCallback } from 'react';
import { Building2, Plus, ShieldCheck, UserPlus, Power, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Business, BusinessStatus } from '@/types/database';
import { formatDateTime, BUSINESS_STATUS_LABELS } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { toast } from 'sonner';

export function SuperadminPage() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stats, setStats] = useState({ totalBiz: 0, activeBiz: 0, totalOrders: 0, totalUsers: 0 });

  const [bizModal, setBizModal] = useState(false);
  const [bizForm, setBizForm] = useState({ name: '', slug: '', tax_id: '', phone: '', email: '', address: '', plan: 'standard' });

  const [adminModal, setAdminModal] = useState<Business | null>(null);
  const [adminForm, setAdminForm] = useState({ full_name: '', username: '', email: '', password: '', phone: '' });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [{ data: bizData }, { count: ordersCount }, { count: usersCount }] = await Promise.all([
      supabase.from('businesses').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*', { count: 'exact', head: true }),
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
    ]);

    const list = (bizData as Business[]) || [];
    setBusinesses(list);
    setStats({
      totalBiz: list.length,
      activeBiz: list.filter((b) => b.status === 'active').length,
      totalOrders: ordersCount ?? 0,
      totalUsers: usersCount ?? 0,
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const slug = bizForm.slug || bizForm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const { data, error } = await supabase
      .from('businesses')
      .insert({ ...bizForm, slug })
      .select()
      .single();

    if (error) {
      toast.error(error.message);
      setSaving(false);
      return;
    }

    await supabase.from('business_settings').insert({ business_id: data.id });
    await supabase.from('cash_registers').insert({ business_id: data.id, name: 'Caja Principal' });

    toast.success(`Establecimiento "${data.name}" creado`);
    setBizModal(false);
    setBizForm({ name: '', slug: '', tax_id: '', phone: '', email: '', address: '', plan: 'standard' });
    setSaving(false);
    loadData();
  };

  const handleStatusChange = async (biz: Business, status: BusinessStatus) => {
    const { error } = await supabase.from('businesses').update({ status }).eq('id', biz.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Estado actualizado a ${status}`);
    loadData();
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminModal) return;
    setSaving(true);

    const { data, error } = await supabase.functions.invoke('manage-employees', {
      body: {
        action: 'create',
        business_id: adminModal.id,
        role: 'business_admin',
        ...adminForm,
      },
    });

    setSaving(false);
    if (error || data?.error) {
      toast.error(data?.error || error?.message || 'Error al crear administrador');
      return;
    }
    toast.success(`Administrador creado para ${adminModal.name}`);
    setAdminModal(null);
    setAdminForm({ full_name: '', username: '', email: '', password: '', phone: '' });
    loadData();
  };

  const filtered = businesses.filter((b) => b.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Plataforma Global UNDERWATER</h1>
          <p className="text-sm text-[#A7B4C2]">Gestión multi-establecimiento, planes y administradores</p>
        </div>
        <button
          type="button"
          onClick={() => setBizModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white text-sm font-semibold transition cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Nuevo establecimiento
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <p className="text-xs text-[#A7B4C2]">Establecimientos</p>
          <p className="text-2xl font-bold text-[#F5F8FC] mt-1">{stats.totalBiz}</p>
        </div>
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <p className="text-xs text-[#A7B4C2]">Negocios activos</p>
          <p className="text-2xl font-bold text-[#20C6C3] mt-1">{stats.activeBiz}</p>
        </div>
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <p className="text-xs text-[#A7B4C2]">Pedidos globales</p>
          <p className="text-2xl font-bold text-[#F5F8FC] mt-1">{stats.totalOrders}</p>
        </div>
        <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-5">
          <p className="text-xs text-[#A7B4C2]">Usuarios registrados</p>
          <p className="text-2xl font-bold text-[#F5F8FC] mt-1">{stats.totalUsers}</p>
        </div>
      </div>

      <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#173F61] flex items-center justify-between gap-3">
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-[#A7B4C2] absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar establecimiento..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm text-[#F5F8FC] focus:outline-none focus:border-[#20C6C3]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
              <tr>
                <th className="px-4 py-3">Establecimiento</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Creado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#173F61]/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#A7B4C2]">Cargando...</td>
                </tr>
              ) : filtered.map((b) => (
                <tr key={b.id} className="hover:bg-[#0F2F4A]/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-4 h-4 text-[#20C6C3]" />
                      <div>
                        <p className="font-semibold text-[#F5F8FC]">{b.name}</p>
                        <p className="text-xs text-[#A7B4C2]">{b.email || b.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 capitalize">{b.plan}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                      b.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' :
                      b.status === 'suspended' ? 'bg-amber-500/20 text-amber-300' :
                      'bg-rose-500/20 text-rose-300'
                    }`}>
                      {BUSINESS_STATUS_LABELS[b.status] || b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#A7B4C2]">{formatDateTime(b.created_at)}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => setAdminModal(b)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F2F4A] hover:bg-[#1687D9]/30 text-xs text-[#20C6C3] cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Crear Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(b, b.status === 'active' ? 'suspended' : 'active')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F2F4A] hover:bg-amber-500/20 text-xs text-[#A7B4C2] cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" /> {b.status === 'active' ? 'Suspender' : 'Activar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={bizModal} onClose={() => setBizModal(false)} title="Registrar nuevo establecimiento">
        <form onSubmit={handleCreateBusiness} className="space-y-3">
          <input required placeholder="Nombre comercial" value={bizForm.name} onChange={(e) => setBizForm({ ...bizForm, name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input placeholder="Slug URL (opcional)" value={bizForm.slug} onChange={(e) => setBizForm({ ...bizForm, slug: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="NIT / Tax ID" value={bizForm.tax_id} onChange={(e) => setBizForm({ ...bizForm, tax_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input placeholder="Teléfono" value={bizForm.phone} onChange={(e) => setBizForm({ ...bizForm, phone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <input type="email" placeholder="Correo del negocio" value={bizForm.email} onChange={(e) => setBizForm({ ...bizForm, email: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input placeholder="Dirección" value={bizForm.address} onChange={(e) => setBizForm({ ...bizForm, address: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <select value={bizForm.plan} onChange={(e) => setBizForm({ ...bizForm, plan: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
            <option value="standard">Plan Standard</option>
            <option value="pro">Plan Pro</option>
            <option value="enterprise">Plan Enterprise</option>
          </select>
          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            {saving ? 'Creando...' : 'Crear establecimiento'}
          </button>
        </form>
      </Modal>

      <Modal open={Boolean(adminModal)} onClose={() => setAdminModal(null)} title={`Crear administrador: ${adminModal?.name ?? ''}`}>
        <form onSubmit={handleCreateAdmin} className="space-y-3">
          <div className="p-3 rounded-xl bg-[#0F2F4A]/50 border border-[#173F61] text-xs text-[#A7B4C2] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#20C6C3] shrink-0" />
            El administrador deberá cambiar esta contraseña temporal en su primer inicio de sesión.
          </div>
          <input required placeholder="Nombre completo" value={adminForm.full_name} onChange={(e) => setAdminForm({ ...adminForm, full_name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input required placeholder="Nombre de usuario" value={adminForm.username} onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input required type="email" placeholder="Correo electrónico" value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input required type="password" minLength={8} placeholder="Contraseña temporal (mín. 8 caracteres)" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            {saving ? 'Creando cuenta...' : 'Crear Administrador'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
