import React, { useEffect, useState, useCallback } from 'react';
import { UserPlus, Users, KeyRound, Power, Edit2, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { AppRole, EmployeeRow, EmployeeStatus } from '@/types/database';
import { ROLE_LABELS, formatDateTime } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from 'sonner';

export function EmployeesPage() {
  const { profile } = useAuth();
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    role: 'cashier' as AppRole,
    password: '',
    can_open_close_cash: true,
  });

  const [editEmp, setEditEmp] = useState<EmployeeRow | null>(null);
  const [editRole, setEditRole] = useState<AppRole>('cashier');
  const [editName, setEditName] = useState('');

  const [resetEmp, setResetEmp] = useState<EmployeeRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadEmployees = useCallback(async () => {
    if (!profile?.business_id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('employees')
      .select('*, profile:profiles(*)')
      .eq('business_id', profile.business_id)
      .order('created_at', { ascending: false });

    if (error) toast.error(error.message);
    setEmployees((data as EmployeeRow[]) || []);
    setLoading(false);
  }, [profile?.business_id]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { data, error } = await supabase.functions.invoke('manage-employees', {
      body: { action: 'create', ...form },
    });
    setSaving(false);

    if (error || data?.error) {
      toast.error(data?.error || error?.message || 'Error al crear empleado');
      return;
    }

    toast.success('Empleado creado. Deberá cambiar su contraseña al ingresar.');
    setCreateOpen(false);
    setForm({ full_name: '', username: '', email: '', phone: '', role: 'cashier', password: '', can_open_close_cash: true });
    loadEmployees();
  };

  const handleStatus = async (emp: EmployeeRow, status: EmployeeStatus) => {
    const { data, error } = await supabase.functions.invoke('manage-employees', {
      body: { action: 'set_status', user_id: emp.profile_id, status },
    });
    if (error || data?.error) {
      toast.error(data?.error || error?.message);
      return;
    }
    toast.success(`Estado actualizado a ${status}`);
    loadEmployees();
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editEmp) return;
    setSaving(true);
    const { error: pErr } = await supabase
      .from('profiles')
      .update({ full_name: editName, role: editRole })
      .eq('id', editEmp.profile_id);
    const { error: eErr } = await supabase
      .from('employees')
      .update({ role: editRole })
      .eq('id', editEmp.id);

    setSaving(false);
    if (pErr || eErr) {
      toast.error(pErr?.message || eErr?.message);
      return;
    }
    toast.success('Empleado actualizado');
    setEditEmp(null);
    loadEmployees();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmp) return;
    setSaving(true);
    const { data, error } = await supabase.functions.invoke('manage-employees', {
      body: { action: 'reset_password', user_id: resetEmp.profile_id, new_password: newPassword },
    });
    setSaving(false);
    if (error || data?.error) {
      toast.error(data?.error || error?.message);
      return;
    }
    toast.success('Contraseña temporal restablecida');
    setResetEmp(null);
    setNewPassword('');
  };

  const filtered = employees.filter((e) => {
    const q = search.toLowerCase();
    return (
      e.profile?.full_name.toLowerCase().includes(q) ||
      e.profile?.username.toLowerCase().includes(q) ||
      e.profile?.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Empleados y Accesos</h1>
          <p className="text-sm text-[#A7B4C2]">Administra cuentas, roles, contraseñas temporales y estado de acceso</p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white text-sm font-semibold cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> Nuevo empleado
        </button>
      </div>

      <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[#173F61]">
          <div className="relative max-w-xs">
            <Search className="w-4 h-4 text-[#A7B4C2] absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre, usuario o correo..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm text-[#F5F8FC] focus:outline-none focus:border-[#20C6C3]"
            />
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-center text-sm text-[#A7B4C2]">Cargando empleados...</p>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={Users} title="Sin empleados registrados" description="Crea cuentas para cajeras, meseros y cocina con acceso controlado por rol." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
                <tr>
                  <th className="px-4 py-3">Empleado</th>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Último acceso</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#173F61]/60">
                {filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#0F2F4A]/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#F5F8FC]">{emp.profile?.full_name}</p>
                      <p className="text-xs text-[#A7B4C2]">{emp.profile?.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#20C6C3]">@{emp.profile?.username}</td>
                    <td className="px-4 py-3">{ROLE_LABELS[emp.role]}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                        emp.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' :
                        emp.status === 'suspended' ? 'bg-amber-500/20 text-amber-300' :
                        'bg-rose-500/20 text-rose-300'
                      }`}>
                        {emp.status === 'active' ? 'Activo' : emp.status === 'suspended' ? 'Suspendido' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#A7B4C2]">{formatDateTime(emp.profile?.last_login_at)}</td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditEmp(emp);
                          setEditName(emp.profile?.full_name || '');
                          setEditRole(emp.role);
                        }}
                        className="p-1.5 rounded-lg bg-[#0F2F4A] text-[#A7B4C2] hover:text-white cursor-pointer"
                        title="Editar"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetEmp(emp)}
                        className="p-1.5 rounded-lg bg-[#0F2F4A] text-[#20C6C3] hover:bg-[#1687D9]/20 cursor-pointer"
                        title="Restablecer contraseña"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatus(emp, emp.status === 'active' ? 'suspended' : 'active')}
                        className="p-1.5 rounded-lg bg-[#0F2F4A] text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                        title={emp.status === 'active' ? 'Suspender' : 'Reactivar'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Crear cuenta de empleado">
        <form onSubmit={handleCreate} className="space-y-3">
          <input required placeholder="Nombre completo" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Usuario (sin espacios)" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
            <input placeholder="Teléfono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <input required type="email" placeholder="Correo electrónico" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as AppRole })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
            <option value="cashier">Cajera / POS</option>
            <option value="waiter">Mesero</option>
            <option value="kitchen">Preparación / Cocina</option>
            <option value="business_admin">Administrador</option>
          </select>
          <input required type="password" minLength={8} placeholder="Contraseña temporal (mín. 8 caracteres)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <label className="flex items-center gap-2 text-xs text-[#A7B4C2]">
            <input type="checkbox" checked={form.can_open_close_cash} onChange={(e) => setForm({ ...form, can_open_close_cash: e.target.checked })} />
            Autorizado para abrir y cerrar caja
          </label>
          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            {saving ? 'Creando...' : 'Crear empleado'}
          </button>
        </form>
      </Modal>

      <Modal open={Boolean(editEmp)} onClose={() => setEditEmp(null)} title="Editar empleado">
        <form onSubmit={handleEdit} className="space-y-3">
          <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <select value={editRole} onChange={(e) => setEditRole(e.target.value as AppRole)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
            <option value="cashier">Cajera / POS</option>
            <option value="waiter">Mesero</option>
            <option value="kitchen">Preparación / Cocina</option>
            <option value="business_admin">Administrador</option>
          </select>
          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            Guardar cambios
          </button>
        </form>
      </Modal>

      <Modal open={Boolean(resetEmp)} onClose={() => setResetEmp(null)} title="Restablecer contraseña">
        <form onSubmit={handleResetPassword} className="space-y-3">
          <p className="text-xs text-[#A7B4C2]">Define una nueva contraseña temporal para {resetEmp?.profile?.full_name}.</p>
          <input required type="password" minLength={8} placeholder="Nueva contraseña temporal" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
            Restablecer
          </button>
        </form>
      </Modal>
    </div>
  );
}
