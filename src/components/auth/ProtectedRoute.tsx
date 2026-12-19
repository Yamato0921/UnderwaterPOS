import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import type { AppRole } from '@/types/database';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { ShieldAlert } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
}

export function getDefaultRouteForRole(role: AppRole): string {
  switch (role) {
    case 'superadmin':
      return '/superadmin';
    case 'business_admin':
      return '/dashboard';
    case 'cashier':
      return '/pos';
    case 'waiter':
      return '/tables';
    case 'kitchen':
      return '/kitchen';
    default:
      return '/login';
  }
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { session, profile, business, loading, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen message="Verificando sesión segura..." />;
  }

  if (!session || !profile) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!profile.is_active) {
    return (
      <div className="min-h-screen bg-[#071B2B] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#0B253B] border border-rose-500/40 rounded-2xl p-6 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
          <h1 className="text-xl font-bold text-[#F5F8FC]">Cuenta suspendida o inactiva</h1>
          <p className="text-sm text-[#A7B4C2]">
            Tu acceso ha sido desactivado por el administrador. Contacta a tu supervisor para más detalles.
          </p>
          <button
            onClick={() => signOut()}
            className="w-full py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white font-medium transition cursor-pointer"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  if (business && business.status !== 'active' && profile.role !== 'superadmin') {
    return (
      <div className="min-h-screen bg-[#071B2B] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#0B253B] border border-amber-500/40 rounded-2xl p-6 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-amber-400 mx-auto" />
          <h1 className="text-xl font-bold text-[#F5F8FC]">Establecimiento {business.status}</h1>
          <p className="text-sm text-[#A7B4C2]">
            El establecimiento <strong>{business.name}</strong> se encuentra temporalmente suspendido.
          </p>
          <button
            onClick={() => signOut()}
            className="w-full py-2.5 rounded-xl bg-[#1687D9] hover:bg-[#1687D9]/90 text-white font-medium transition cursor-pointer"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  if (profile.must_change_password && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return <Navigate to={getDefaultRouteForRole(profile.role)} replace />;
  }

  return <>{children}</>;
}
