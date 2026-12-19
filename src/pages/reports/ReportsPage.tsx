import { useState, useCallback, useEffect } from 'react';
import { FileBarChart, FileSpreadsheet, FileText, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { formatCurrency, formatDateTime, getIngredientStock } from '@/lib/format';
import { toast } from 'sonner';

type ReportType = 'sales' | 'inventory' | 'expenses' | 'cash';

export function ReportsPage() {
  const { profile, business, settings } = useAuth();
  const currency = settings?.currency || 'COP';
  const [type, setType] = useState<ReportType>('sales');
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<Record<string, string | number>[]>([]);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    if (!profile?.business_id) return;
    setLoading(true);
    const bizId = profile.business_id;
    const startIso = `${fromDate}T00:00:00.000Z`;
    const endIso = `${toDate}T23:59:59.999Z`;

    if (type === 'sales') {
      const { data } = await supabase
        .from('orders')
        .select('order_number, source, status, total_amount, created_at')
        .eq('business_id', bizId)
        .gte('created_at', startIso)
        .lte('created_at', endIso)
        .order('created_at', { ascending: false });
      setRows(
        (data || []).map((o) => ({
          Pedido: `#${o.order_number}`,
          Origen: o.source.toUpperCase(),
          Estado: o.status,
          Total: Number(o.total_amount),
          Fecha: formatDateTime(o.created_at),
        }))
      );
    } else if (type === 'inventory') {
      const { data } = await supabase.from('ingredients').select('name, unit, min_stock, unit_cost, inventory(quantity)').eq('business_id', bizId);
      setRows(
        (data || []).map((i) => ({
          Insumo: i.name,
          Unidad: i.unit,
          Existencia: getIngredientStock(i),
          Minimo: Number(i.min_stock),
          CostoUnitario: Number(i.unit_cost),
        }))
      );
    } else if (type === 'expenses') {
      const { data } = await supabase.from('expenses').select('*').eq('business_id', bizId).gte('expense_date', fromDate).lte('expense_date', toDate);
      setRows(
        (data || []).map((e) => ({
          Fecha: e.expense_date,
          Categoria: e.category,
          Descripcion: e.description,
          Monto: Number(e.amount),
        }))
      );
    } else {
      const { data } = await supabase.from('cash_sessions').select('*').eq('business_id', bizId).gte('opened_at', startIso).lte('opened_at', endIso);
      setRows(
        (data || []).map((c) => ({
          Apertura: formatDateTime(c.opened_at),
          Cierre: formatDateTime(c.closed_at),
          Base: Number(c.opening_amount),
          Esperado: Number(c.expected_cash),
          Contado: c.counted_cash !== null ? Number(c.counted_cash) : 0,
          Diferencia: c.difference !== null ? Number(c.difference) : 0,
          Estado: c.status,
        }))
      );
    }
    setLoading(false);
  }, [profile?.business_id, type, fromDate, toDate]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const exportExcel = () => {
    if (rows.length === 0) return toast.error('No hay datos para exportar');
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, type.toUpperCase());
    XLSX.writeFile(wb, `UNDERWATER_${type}_${fromDate}_${toDate}.xlsx`);
    toast.success('Excel generado');
  };

  const exportCsv = () => {
    if (rows.length === 0) return toast.error('No hay datos para exportar');
    const ws = XLSX.utils.json_to_sheet(rows);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `UNDERWATER_${type}_${fromDate}_${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV generado');
  };

  const exportPdf = () => {
    if (rows.length === 0) return toast.error('No hay datos para exportar');
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`${business?.name || 'UNDERWATER'} - Reporte de ${type.toUpperCase()}`, 14, 16);
    doc.setFontSize(9);
    doc.text(`Periodo: ${fromDate} a ${toDate} | Generado: ${new Date().toLocaleString('es-CO')}`, 14, 23);
    const headers = Object.keys(rows[0]);
    const body = rows.map((r) => headers.map((h) => String(r[h] ?? '')));
    autoTable(doc, { head: [headers], body, startY: 28 });
    doc.save(`UNDERWATER_${type}_${fromDate}_${toDate}.pdf`);
    toast.success('PDF generado');
  };

  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Reportes y Exportaciones</h1>
          <p className="text-sm text-[#A7B4C2]">Consulta y exporta en Excel, PDF o CSV con encabezado comercial</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={exportExcel} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer">
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </button>
          <button type="button" onClick={exportPdf} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer">
            <FileText className="w-4 h-4" /> PDF
          </button>
          <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-[#20C6C3] text-xs font-semibold cursor-pointer">
            <Download className="w-4 h-4" /> CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select value={type} onChange={(e) => setType(e.target.value as ReportType)} className="px-3.5 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-sm">
          <option value="sales">Ventas y Pedidos</option>
          <option value="inventory">Inventario Actual</option>
          <option value="expenses">Gastos</option>
          <option value="cash">Sesiones de Caja</option>
        </select>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-xs" />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-3 py-2 rounded-xl bg-[#0B253B] border border-[#173F61] text-xs" />
      </div>

      <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl overflow-x-auto">
        {loading ? (
          <p className="p-8 text-center text-sm text-[#A7B4C2]">Generando vista...</p>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#A7B4C2] flex flex-col items-center gap-2">
            <FileBarChart className="w-8 h-8 text-[#173F61]" />
            Sin registros en el periodo seleccionado.
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
              <tr>
                {headers.map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#173F61]/60 text-xs">
              {rows.map((r, i) => (
                <tr key={i}>
                  {headers.map((h) => (
                    <td key={h} className="px-4 py-3">
                      {typeof r[h] === 'number' && ['Total', 'Monto', 'Base', 'Esperado', 'Contado', 'Diferencia', 'CostoUnitario'].includes(h)
                        ? formatCurrency(r[h] as number, currency)
                        : String(r[h])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
