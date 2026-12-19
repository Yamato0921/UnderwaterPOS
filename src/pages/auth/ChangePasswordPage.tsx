import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, AlertCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { getDefaultRouteForRole } from '@/components/auth/ProtectedRoute';
import { toast } from 'sonner';

const schema = z
  .object({
    password: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: 'Las contraseñas no coinciden',
    path: ['confirm'],
  });

type FormValues = z.infer<typeof schema>;

export function ChangePasswordPage() {
  const { profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setError(null);
    const { error: updErr } = await supabase.auth.updateUser({ password: values.password });
    if (updErr) {
      setError(updErr.message);
      return;
    }

    if (profile) {
      await supabase.from('profiles').update({ must_change_password: false }).eq('id', profile.id);
      await refreshProfile();
      toast.success('Contraseña actualizada correctamente');
      navigate(getDefaultRouteForRole(profile.role), { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#071B2B] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0B253B] border border-[#173F61] rounded-2xl p-8 space-y-5 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0F2F4A] border border-[#20C6C3]/40 flex items-center justify-center text-[#20C6C3]">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#F5F8FC]">Actualiza tu contraseña</h1>
            <p className="text-xs text-[#A7B4C2]">Por seguridad, define una contraseña personal para continuar.</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#A7B4C2] mb-1.5">Nueva contraseña</label>
            <input
              type="password"
              {...register('password')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm text-[#F5F8FC] focus:outline-none focus:border-[#20C6C3]"
            />
            {errors.password && <p className="text-xs text-rose-400 mt-1">{errors.password.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A7B4C2] mb-1.5">Confirmar contraseña</label>
            <input
              type="password"
              {...register('confirm')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm text-[#F5F8FC] focus:outline-none focus:border-[#20C6C3]"
            />
            {errors.confirm && <p className="text-xs text-rose-400 mt-1">{errors.confirm.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Guardando...' : 'Guardar y continuar'}
          </button>
        </form>
      </div>
    </div>
  );
}
