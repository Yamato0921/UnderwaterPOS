import React, { useState, useEffect } from 'react';
import { Settings, Save } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export function SettingsPage() {
  const { business, settings, refreshProfile } = useAuth();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    wifi_ssid: '',
    wifi_password: '',
    currency: 'COP',
    receipt_footer: '',
    allow_qr_ordering: true,
    qr_auto_confirm: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (business && settings) {
      setForm({
        name: business.name,
        phone: business.phone || '',
        address: business.address || '',
        wifi_ssid: settings.wifi_ssid || '',
        wifi_password: settings.wifi_password || '',
        currency: settings.currency || 'COP',
        receipt_footer: settings.receipt_footer || '',
        allow_qr_ordering: settings.allow_qr_ordering,
        qr_auto_confirm: settings.qr_auto_confirm,
      });
    }
  }, [business, settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    setSaving(true);
    await supabase.from('businesses').update({ name: form.name, phone: form.phone, address: form.address }).eq('id', business.id);
    await supabase
      .from('business_settings')
      .update({
        wifi_ssid: form.wifi_ssid || null,
        wifi_password: form.wifi_password || null,
        currency: form.currency,
        receipt_footer: form.receipt_footer || null,
        allow_qr_ordering: form.allow_qr_ordering,
        qr_auto_confirm: form.qr_auto_confirm,
      })
      .eq('business_id', business.id);

    await refreshProfile();
    setSaving(false);
    toast.success('Configuración guardada');
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#F5F8FC] flex items-center gap-2">
          <Settings className="w-6 h-6 text-[#20C6C3]" /> Configuración del Establecimiento
        </h1>
        <p className="text-sm text-[#A7B4C2]">Datos comerciales, Wi-Fi para clientes QR y reglas de operación</p>
      </div>

      <form onSubmit={handleSave} className="bg-[#0B253B] border border-[#173F61] rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#A7B4C2] mb-1">Nombre del negocio</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#A7B4C2] mb-1">Teléfono</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#A7B4C2] mb-1">Dirección</label>
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#173F61]">
          <div>
            <label className="block text-xs text-[#A7B4C2] mb-1">Red Wi-Fi clientes (Menú QR)</label>
            <input value={form.wifi_ssid} onChange={(e) => setForm({ ...form, wifi_ssid: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#A7B4C2] mb-1">Clave Wi-Fi</label>
            <input value={form.wifi_password} onChange={(e) => setForm({ ...form, wifi_password: e.target.value })} className="w-full px-3.5 py-2 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm" />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-[#173F61] text-xs text-[#A7B4C2]">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.allow_qr_ordering} onChange={(e) => setForm({ ...form, allow_qr_ordering: e.target.checked })} />
            Permitir que los clientes realicen pedidos desde el Menú QR
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.qr_auto_confirm} onChange={(e) => setForm({ ...form, qr_auto_confirm: e.target.checked })} />
            Confirmar pedidos QR automáticamente (descuenta inventario al enviar)
          </label>
        </div>

        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1687D9] text-white font-semibold text-sm cursor-pointer">
          <Save className="w-4 h-4" /> {saving ? 'Guardando...' : 'Guardar configuración'}
        </button>
      </form>
    </div>
  );
}
