import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Waves, Lock, Mail, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getDefaultRouteForRole } from '@/components/auth/ProtectedRoute';

const loginSchema = z.object({
  email: z.string().email('Ingresa un correo electrónico válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { signIn, profile, configured, authError } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  React.useEffect(() => {
    if (profile) {
      navigate(getDefaultRouteForRole(profile.role), { replace: true });
    }
  }, [profile, navigate]);

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    const { error } = await signIn(values.email, values.password);
    if (error) setServerError(error);
  };

  return (
    <div className="min-h-screen bg-[#071B2B] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#0B253B] border border-[#173F61] rounded-2xl p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#0F2F4A] border border-[#20C6C3]/40 flex items-center justify-center text-[#20C6C3]">
            <Waves className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F5F8FC]">UNDERWATER</h1>
          <p className="text-sm text-[#A7B4C2]">Gestión Comercial, POS, Inventarios y Pedidos QR</p>
        </div>

        {!configured && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>
              Falta configurar <code className="text-amber-300">VITE_SUPABASE_URL</code> y{' '}
              <code className="text-amber-300">VITE_SUPABASE_ANON_KEY</code> en <code className="text-amber-300">.env.local</code>.
            </span>
          </div>
        )}

        {(serverError || authError) && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{serverError || authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#A7B4C2] mb-1.5">Correo electrónico</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#A7B4C2] absolute left-3.5 top-3" />
              <input
                type="email"
                autoComplete="email"
                placeholder="usuario@underwater.com"
                {...register('email')}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm text-[#F5F8FC] placeholder:text-[#A7B4C2]/50 focus:outline-none focus:border-[#20C6C3]"
              />
            </div>
            {errors.email && <p className="text-xs text-rose-400 mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A7B4C2] mb-1.5">Contraseña</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#A7B4C2] absolute left-3.5 top-3" />
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                {...register('password')}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#071B2B] border border-[#173F61] text-sm text-[#F5F8FC] placeholder:text-[#A7B4C2]/50 focus:outline-none focus:border-[#20C6C3]"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-2.5 text-[#A7B4C2] hover:text-[#F5F8FC] cursor-pointer"
                aria-label="Mostrar u ocultar contraseña"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-rose-400 mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </form>
      </div>
    </div>
  );
}
