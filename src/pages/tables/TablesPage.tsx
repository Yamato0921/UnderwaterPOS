import React, { useEffect, useState, useCallback } from 'react';
import { QrCode, Plus, Printer, ArrowRightLeft, ExternalLink, Unlock } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { DiningTable } from '@/types/database';
import { TABLE_STATUS_META } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { toast } from 'sonner';

export function TablesPage() {
  const { profile, business, hasRole } = useAuth();
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ table_number: '', name: '', capacity: '4' });
  const [qrModal, setQrModal] = useState<DiningTable | null>(null);
  const [transferModal, setTransferModal] = useState<DiningTable | null>(null);
  const [targetTableId, setTargetTableId] = useState('');

  const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;

  const loadTables = useCallback(async () => {
    if (!profile?.business_id) return;
    const { data } = await supabase
      .from('tables')
      .select('*')
      .eq('business_id', profile.business_id)
      .eq('is_active', true)
      .order('table_number');
    setTables((data as DiningTable[]) || []);
  }, [profile?.business_id]);

  useEffect(() => {
    loadTables();
    if (!profile?.business_id) return;
    const ch = supabase
      .channel(`tables:${profile.business_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tables', filter: `business_id=eq.${profile.business_id}` }, () => {
        loadTables();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [profile?.business_id, loadTables]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id) return;
    const { error } = await supabase.from('tables').insert({
      business_id: profile.business_id,
      table_number: Number(form.table_number),
      name: form.name || `Mesa ${form.table_number}`,
      capacity: Number(form.capacity) || 4,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Mesa creada con código QR único');
    setCreateOpen(false);
    setForm({ table_number: '', name: '', capacity: '4' });
    loadTables();
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferModal || !targetTableId) return;
    const { error } = await supabase.rpc('transfer_table_order', {
      p_from_table_id: transferModal.id,
      p_to_table_id: targetTableId,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Pedido trasladado de mesa');
    setTransferModal(null);
    setTargetTableId('');
    loadTables();
  };

  const releaseTable = async (t: DiningTable) => {
    await supabase
      .from('tables')
      .update({ status: 'available', current_order_id: null, opened_at: null })
      .eq('id', t.id);
    toast.success(`${t.name} liberada`);
    loadTables();
  };

  const canManage = hasRole(['business_admin']);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Mesas y Códigos QR</h1>
          <p className="text-sm text-[#A7B4C2]">Estado en vivo del salón, generación de QR por mesa y traslados</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1687D9] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nueva mesa
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {tables.map((t) => {
          const meta = TABLE_STATUS_META[t.status];
          return (
            <div key={t.id} className={`border rounded-2xl p-4 space-y-3 transition ${meta.card}`}>
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs text-[#A7B4C2]">Capacidad: {t.capacity} pers.</span>
                  <h3 className="text-lg font-bold text-[#F5F8FC]">{t.name}</h3>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5F8FC]">
                  <span className={`w-2.5 h-2.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setQrModal(t)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#071B2B]/80 hover:bg-[#1687D9]/20 text-xs text-[#20C6C3] cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" /> Ver QR
                </button>
                {t.current_order_id && (
                  <button
                    type="button"
                    onClick={() => setTransferModal(t)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#071B2B]/80 text-xs text-[#A7B4C2] hover:text-white cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" /> Trasladar
                  </button>
                )}
                {t.status !== 'available' && (
                  <button
                    type="button"
                    onClick={() => releaseTable(t)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#071B2B]/80 text-xs text-emerald-300 cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" /> Liberar
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Crear nueva mesa" maxWidth="sm">
        <form onSubmit={handleCreate} className="space-y-3">
          <input required type="number" min="1" placeholder="Número de mesa" value={form.table_number} onChange={(e) => setForm({ ...form, table_number: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input placeholder="Nombre (ej. Mesa 5 - Coral)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input required type="number" min="1" placeholder="Capacidad" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Crear mesa</button>
        </form>
      </Modal>

      <Modal open={Boolean(qrModal)} onClose={() => setQrModal(null)} title={`Código QR - ${qrModal?.name ?? ''}`} maxWidth="sm">
        {qrModal && (
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="p-4 bg-white rounded-2xl">
              <QRCodeSVG value={`${appUrl}/menu/${qrModal.qr_token}`} size={200} level="H" />
            </div>
            <div>
              <p className="font-bold text-[#F5F8FC]">{business?.name || 'UNDERWATER'}</p>
              <p className="text-xs text-[#20C6C3]">{qrModal.name} • Escanea para pedir desde tu mesa</p>
            </div>
            <div className="flex gap-2 w-full no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2 rounded-xl bg-[#0F2F4A] border border-[#173F61] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Imprimir QR
              </button>
              <a
                href={`/menu/${qrModal.qr_token}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2 rounded-xl bg-[#1687D9] text-white text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-4 h-4" /> Probar menú
              </a>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(transferModal)} onClose={() => setTransferModal(null)} title={`Trasladar pedido de ${transferModal?.name ?? ''}`} maxWidth="sm">
        <form onSubmit={handleTransfer} className="space-y-3">
          <select required value={targetTableId} onChange={(e) => setTargetTableId(e.target.value)} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
            <option value="">Selecciona mesa destino disponible</option>
            {tables.filter((x) => x.id !== transferModal?.id && !x.current_order_id).map((x) => (
              <option key={x.id} value={x.id}>{x.name}</option>
            ))}
          </select>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Confirmar traslado</button>
        </form>
      </Modal>
    </div>
  );
}
