import React, { useEffect, useState, useCallback } from 'react';
import { Wallet, Lock, Unlock, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { CashRegister, CashSession } from '@/types/database';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { toast } from 'sonner';

export function CashPage() {
  const { profile, settings } = useAuth();
  const currency = settings?.currency || 'COP';

  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [sessions, setSessions] = useState<CashSession[]>([]);
  const [openModal, setOpenModal] = useState(false);
  const [openForm, setOpenForm] = useState({ register_id: '', opening_amount: '0' });

  const [movModal, setMovModal] = useState<CashSession | null>(null);
  const [movForm, setMovForm] = useState({ type: 'inflow', amount: '', reason: '' });

  const [closeTarget, setCloseTarget] = useState<CashSession | null>(null);
  const [countedCash, setCountedCash] = useState('');
  const [closeNotes, setCloseNotes] = useState('');

  const loadData = useCallback(async () => {
    if (!profile?.business_id) return;
    const bizId = profile.business_id;
    const [{ data: regs }, { data: sess }] = await Promise.all([
      supabase.from('cash_registers').select('*').eq('business_id', bizId).eq('is_active', true),
      supabase.from('cash_sessions').select('*, register:cash_registers(name), cashier:profiles!cash_sessions_cashier_id_fkey(full_name)').eq('business_id', bizId).order('opened_at', { ascending: false }).limit(50),
    ]);
    const rList = (regs as CashRegister[]) || [];
    setRegisters(rList);
    if (rList.length > 0 && !openForm.register_id) {
      setOpenForm((f) => ({ ...f, register_id: rList[0].id }));
    }
    setSessions((sess as CashSession[]) || []);
  }, [profile?.business_id, openForm.register_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSession = sessions.find((s) => s.status === 'open');

  const handleOpenCash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id || !openForm.register_id) return;
    const { error } = await supabase.from('cash_sessions').insert({
      business_id: profile.business_id,
      register_id: openForm.register_id,
      cashier_id: profile.id,
      opening_amount: Number(openForm.opening_amount) || 0,
      expected_cash: Number(openForm.opening_amount) || 0,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Caja abierta');
    setOpenModal(false);
    loadData();
  };

  const handleMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movModal) return;
    const { error } = await supabase.rpc('register_cash_movement', {
      p_session_id: movModal.id,
      p_movement_type: movForm.type,
      p_amount: Number(movForm.amount),
      p_reason: movForm.reason,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Movimiento de caja registrado');
    setMovModal(null);
    setMovForm({ type: 'inflow', amount: '', reason: '' });
    loadData();
  };

  const handleCloseCash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closeTarget) return;
    const { error } = await supabase.rpc('close_cash_session', {
      p_session_id: closeTarget.id,
      p_counted_cash: Number(countedCash),
      p_notes: closeNotes || null,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Caja cerrada y auditada');
    setCloseTarget(null);
    setCountedCash('');
    setCloseNotes('');
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Control de Caja</h1>
          <p className="text-sm text-[#A7B4C2]">Apertura, ingresos, egresos, arqueo y cierre inmutable de sesiones</p>
        </div>
        {!activeSession && (
          <button
            type="button"
            onClick={() => setOpenModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1687D9] text-white text-sm font-semibold cursor-pointer"
          >
            <Unlock className="w-4 h-4" /> Abrir caja
          </button>
        )}
      </div>

      {activeSession && (
        <div className="bg-[#0B253B] border border-[#20C6C3]/40 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#20C6C3]/15 text-[#20C6C3]">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-[#F5F8FC]">Sesión Abierta • {activeSession.register?.name}</p>
                <p className="text-xs text-[#A7B4C2]">Responsable: {activeSession.cashier?.full_name} • Apertura: {formatDateTime(activeSession.opened_at)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMovModal(activeSession)}
                className="px-3.5 py-2 rounded-xl bg-[#0F2F4A] border border-[#173F61] text-xs font-medium cursor-pointer"
              >
                Registrar movimiento
              </button>
              <button
                type="button"
                onClick={() => {
                  setCloseTarget(activeSession);
                  setCountedCash(String(activeSession.expected_cash));
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" /> Cerrar caja
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#071B2B]">
              <span className="text-[#A7B4C2]">Base inicial</span>
              <p className="text-sm font-bold mt-1">{formatCurrency(activeSession.opening_amount, currency)}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#071B2B]">
              <span className="text-[#A7B4C2]">Ventas efectivo</span>
              <p className="text-sm font-bold text-emerald-400 mt-1">{formatCurrency(activeSession.total_sales_cash, currency)}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#071B2B]">
              <span className="text-[#A7B4C2]">Otros métodos</span>
              <p className="text-sm font-bold text-[#1687D9] mt-1">{formatCurrency(activeSession.total_sales_other, currency)}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#071B2B]">
              <span className="text-[#A7B4C2]">Entradas / Salidas</span>
              <p className="text-sm font-bold mt-1">
                <span className="text-emerald-400">+{formatCurrency(activeSession.total_inflows, currency)}</span> /{' '}
                <span className="text-rose-400">-{formatCurrency(activeSession.total_outflows, currency)}</span>
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#071B2B] border border-[#20C6C3]/30">
              <span className="text-[#A7B4C2]">Efectivo esperado</span>
              <p className="text-sm font-bold text-[#20C6C3] mt-1">{formatCurrency(activeSession.expected_cash, currency)}</p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
            <tr>
              <th className="px-4 py-3">Caja / Cajera</th>
              <th className="px-4 py-3">Apertura</th>
              <th className="px-4 py-3">Cierre</th>
              <th className="px-4 py-3">Esperado</th>
              <th className="px-4 py-3">Contado</th>
              <th className="px-4 py-3">Diferencia</th>
              <th className="px-4 py-3">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#173F61]/60 text-xs">
            {sessions.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#F5F8FC]">{s.register?.name}</p>
                  <p className="text-[#A7B4C2]">{s.cashier?.full_name}</p>
                </td>
                <td className="px-4 py-3 text-[#A7B4C2]">{formatDateTime(s.opened_at)}</td>
                <td className="px-4 py-3 text-[#A7B4C2]">{formatDateTime(s.closed_at)}</td>
                <td className="px-4 py-3 font-medium">{formatCurrency(s.expected_cash, currency)}</td>
                <td className="px-4 py-3">{s.counted_cash !== null ? formatCurrency(s.counted_cash, currency) : '—'}</td>
                <td className={`px-4 py-3 font-bold ${
                  s.difference === null ? '' : s.difference === 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}>
                  {s.difference !== null ? formatCurrency(s.difference, currency) : '—'}
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full ${s.status === 'open' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-[#0F2F4A] text-[#A7B4C2]'}`}>
                    {s.status === 'open' ? 'Abierta' : 'Cerrada'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={openModal} onClose={() => setOpenModal(false)} title="Abrir sesión de caja" maxWidth="sm">
        <form onSubmit={handleOpenCash} className="space-y-3">
          <select value={openForm.register_id} onChange={(e) => setOpenForm({ ...openForm, register_id: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
            {registers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <input required type="number" min="0" placeholder="Base inicial en efectivo" value={openForm.opening_amount} onChange={(e) => setOpenForm({ ...openForm, opening_amount: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Abrir caja</button>
        </form>
      </Modal>

      <Modal open={Boolean(movModal)} onClose={() => setMovModal(null)} title="Movimiento de caja" maxWidth="sm">
        <form onSubmit={handleMovement} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setMovForm({ ...movForm, type: 'inflow' })} className={`p-2.5 rounded-xl border text-xs flex items-center justify-center gap-1.5 cursor-pointer ${movForm.type === 'inflow' ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300' : 'border-[#173F61]'}`}>
              <ArrowDownCircle className="w-4 h-4" /> Ingreso
            </button>
            <button type="button" onClick={() => setMovForm({ ...movForm, type: 'outflow' })} className={`p-2.5 rounded-xl border text-xs flex items-center justify-center gap-1.5 cursor-pointer ${movForm.type === 'outflow' ? 'border-rose-400 bg-rose-500/15 text-rose-300' : 'border-[#173F61]'}`}>
              <ArrowUpCircle className="w-4 h-4" /> Egreso
            </button>
          </div>
          <input required type="number" min="1" placeholder="Monto" value={movForm.amount} onChange={(e) => setMovForm({ ...movForm, amount: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input required placeholder="Motivo del movimiento" value={movForm.reason} onChange={(e) => setMovForm({ ...movForm, reason: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Registrar</button>
        </form>
      </Modal>

      <Modal open={Boolean(closeTarget)} onClose={() => setCloseTarget(null)} title="Arqueo y cierre de caja" maxWidth="sm">
        <form onSubmit={handleCloseCash} className="space-y-3">
          <div className="p-3 rounded-xl bg-[#071B2B] border border-[#173F61] text-xs flex justify-between">
            <span className="text-[#A7B4C2]">Efectivo esperado:</span>
            <strong className="text-[#20C6C3]">{formatCurrency(closeTarget?.expected_cash ?? 0, currency)}</strong>
          </div>
          <input required type="number" min="0" placeholder="Efectivo contado" value={countedCash} onChange={(e) => setCountedCash(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <textarea placeholder="Observaciones de cierre" value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" rows={2} />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm cursor-pointer">Cerrar sesión definitivamente</button>
        </form>
      </Modal>
    </div>
  );
}
