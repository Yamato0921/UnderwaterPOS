import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { AuditLog } from '@/types/database';
import { formatDateTime } from '@/lib/format';
import { Pagination } from '@/components/ui/Pagination';

export function AuditPage() {
  const { profile } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [moduleFilter, setModuleFilter] = useState('all');
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    if (!profile) return;
    let query = supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200);
    if (profile.business_id) {
      query = query.eq('business_id', profile.business_id);
    }
    const { data } = await query;
    setLogs((data as AuditLog[]) || []);
  }, [profile]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = logs.filter((l) => moduleFilter === 'all' || l.module === moduleFilter);
  const pageSize = 20;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC] flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#20C6C3]" /> Auditoría y Trazabilidad
          </h1>
          <p className="text-sm text-[#A7B4C2]">Registro inmutable de operaciones críticas del sistema</p>
        </div>
        <select value={moduleFilter} onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }} className="px-3.5 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-sm">
          <option value="all">Todos los módulos</option>
          <option value="orders">Pedidos</option>
          <option value="payments">Pagos</option>
          <option value="cash">Caja</option>
          <option value="inventory">Inventario</option>
          <option value="purchases">Compras</option>
          <option value="employees">Empleados</option>
        </select>
      </div>

      <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-4 space-y-3">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
              <tr>
                <th className="px-3 py-2.5">Fecha</th>
                <th className="px-3 py-2.5">Usuario</th>
                <th className="px-3 py-2.5">Módulo</th>
                <th className="px-3 py-2.5">Acción</th>
                <th className="px-3 py-2.5">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#173F61]/60 text-xs">
              {paged.map((l) => (
                <tr key={l.id}>
                  <td className="px-3 py-2.5 text-[#A7B4C2]">{formatDateTime(l.created_at)}</td>
                  <td className="px-3 py-2.5 font-medium">{l.user_name || 'Sistema'}</td>
                  <td className="px-3 py-2.5 uppercase text-[#20C6C3]">{l.module}</td>
                  <td className="px-3 py-2.5 font-mono">{l.action}</td>
                  <td className="px-3 py-2.5 text-[#A7B4C2] font-mono max-w-md truncate">
                    {l.after_data ? JSON.stringify(l.after_data) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
      </div>
    </div>
  );
}
