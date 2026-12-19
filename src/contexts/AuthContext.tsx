import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { AppRole, Business, BusinessSettings, Profile } from '@/types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  business: Business | null;
  settings: BusinessSettings | null;
  loading: boolean;
  configured: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (roles: AppRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUserContext = useCallback(async (userId: string) => {
    try {
      setAuthError(null);
      const { data: prof, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (profErr || !prof) {
        setProfile(null);
        setBusiness(null);
        setSettings(null);
        setAuthError(
          profErr?.message
            ? `No se pudo cargar tu perfil (${profErr.message}). Verifica que ejecutaste las migraciones SQL y creaste el registro en public.profiles.`
            : 'Tu usuario no tiene un perfil asignado en public.profiles.'
        );
        return;
      }

      setProfile(prof as Profile);

      if (prof.business_id) {
        const [{ data: biz }, { data: set }] = await Promise.all([
          supabase.from('businesses').select('*').eq('id', prof.business_id).single(),
          supabase.from('business_settings').select('*').eq('business_id', prof.business_id).single(),
        ]);
        setBusiness((biz as Business) ?? null);
        setSettings((set as BusinessSettings) ?? null);
      } else {
        setBusiness(null);
        setSettings(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user) {
        loadUserContext(s.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s?.user) {
        setLoading(true);
        loadUserContext(s.user.id);
      } else {
        setProfile(null);
        setBusiness(null);
        setSettings(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [loadUserContext]);

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local para iniciar sesión.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      return { error: error.message === 'Invalid login credentials' ? 'Credenciales incorrectas.' : error.message };
    }
    if (data.user) {
      await supabase
        .from('profiles')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', data.user.id);
    }
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setBusiness(null);
    setSettings(null);
  };

  const refreshProfile = async () => {
    if (session?.user) {
      await loadUserContext(session.user.id);
    }
  };

  const hasRole = (roles: AppRole[]) => {
    if (!profile || !profile.is_active) return false;
    return roles.includes(profile.role);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        business,
        settings,
        loading,
        configured: isSupabaseConfigured,
        authError,
        signIn,
        signOut,
        refreshProfile,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
