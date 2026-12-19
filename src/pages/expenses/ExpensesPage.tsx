import React, { useEffect, useState, useCallback } from 'react';
import { Receipt, Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import type { Expense, ExpenseCategory } from '@/types/database';
import { EXPENSE_CATEGORY_LABELS, formatCurrency, formatDate } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { toast } from 'sonner';

export function ExpensesPage() {
  const { profile, settings } = useAuth();
  const currency = settings?.currency || 'COP';
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    category: 'other' as ExpenseCategory,
    description: '',
    amount: '',
    expense_date: new Date().toISOString().slice(0, 10),
  });

  const loadExpenses = useCallback(async () => {
    if (!profile?.business_id) return;
    const { data } = await supabase
      .from('expenses')
      .select('*')
      .eq('business_id', profile.business_id)
      .order('expense_date', { ascending: false })
      .limit(100);
    setExpenses((data as Expense[]) || []);
  }, [profile?.business_id]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.business_id) return;
    const { error } = await supabase.from('expenses').insert({
      business_id: profile.business_id,
      category: form.category,
      description: form.description,
      amount: Number(form.amount),
      expense_date: form.expense_date,
      created_by: profile.id,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Gasto registrado');
    setOpen(false);
    setForm({ category: 'other', description: '', amount: '', expense_date: new Date().toISOString().slice(0, 10) });
    loadExpenses();
  };

  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F8FC]">Control de Gastos</h1>
          <p className="text-sm text-[#A7B4C2]">Arriendo, servicios, nómina, transporte y gastos operativos</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1687D9] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Registrar gasto
        </button>
      </div>

      <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-4 flex items-center justify-between">
        <span className="text-sm text-[#A7B4C2] flex items-center gap-2"><Receipt className="w-4 h-4 text-[#20C6C3]" /> Total gastos listados</span>
        <span className="text-lg font-bold text-rose-400">{formatCurrency(total, currency)}</span>
      </div>

      <div className="bg-[#0B253B] border border-[#173F61] rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#071B2B]/60 text-xs text-[#A7B4C2] uppercase">
            <tr>
              <th className="px-4 py-3">Fecha</th>
              <th className="px-4 py-3">Categoría</th>
              <th className="px-4 py-3">Descripción</th>
              <th className="px-4 py-3 text-right">Monto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#173F61]/60 text-xs">
            {expenses.map((ex) => (
              <tr key={ex.id}>
                <td className="px-4 py-3 text-[#A7B4C2]">{formatDate(ex.expense_date)}</td>
                <td className="px-4 py-3 text-[#20C6C3]">{EXPENSE_CATEGORY_LABELS[ex.category]}</td>
                <td className="px-4 py-3 font-medium text-[#F5F8FC]">{ex.description}</td>
                <td className="px-4 py-3 text-right font-semibold text-rose-300">{formatCurrency(ex.amount, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Registrar gasto operativo" maxWidth="sm">
        <form onSubmit={handleCreate} className="space-y-3">
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm">
            {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input required placeholder="Descripción" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input required type="number" min="1" placeholder="Monto" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <input required type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">Guardar gasto</button>
        </form>
      </Modal>
    </div>
  );
}
