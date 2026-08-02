import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';
import { DEMO_ADMIN, setDemoAdminSession, isDemoAdminSession } from '@/data/demo-store';
import { isDemoMode } from '@/data/sobana-menu';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  isAdmin: boolean;
  isDemoSession: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoSession, setIsDemoSession] = useState(false);

  const fetchProfile = useCallback(async (authUser: User | null) => {
    if (!authUser) {
      setProfile(null);
      return;
    }

    const metadataRole = authUser.user_metadata?.role as string | undefined;
    const normalizedRole = metadataRole?.toLowerCase();

    if (normalizedRole === 'admin' || normalizedRole === 'staff') {
      setProfile({
        id: authUser.id,
        full_name: authUser.user_metadata?.full_name ?? authUser.email ?? null,
        email: authUser.email ?? null,
        role: normalizedRole as Profile['role'],
        restaurant_id: authUser.user_metadata?.restaurant_id ?? null,
        avatar_url: authUser.user_metadata?.avatar_url ?? null,
        created_at: authUser.created_at ?? new Date().toISOString(),
      });
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (error) {
      console.warn('Could not load profile:', error.message);
      setProfile(null);
      return;
    }

    if (data) {
      setProfile(data as Profile);
    } else {
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    if (isDemoAdminSession()) {
      setIsDemoSession(true);
      setUser({ id: DEMO_ADMIN.profile.id, email: DEMO_ADMIN.email } as User);
      setProfile(DEMO_ADMIN.profile);
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(async ({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) await fetchProfile(s.user);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, s) => {
      if (isDemoAdminSession()) return;
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        await fetchProfile(s.user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  const signIn = async (email: string, password: string) => {
    const isDemoLogin =
      email.trim().toLowerCase() === DEMO_ADMIN.email && password === DEMO_ADMIN.password;

    if (isDemoLogin) {
      if (!isDemoMode()) {
        throw new Error('Use your Supabase admin account to sign in. Demo login does not load live reservations.');
      }
      setDemoAdminSession(true);
      setIsDemoSession(true);
      setUser({ id: DEMO_ADMIN.profile.id, email: DEMO_ADMIN.email } as User);
      setProfile(DEMO_ADMIN.profile);
      setSession(null);
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (isDemoMode()) {
        throw new Error(
          `Login failed. For demo use ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}`
        );
      }
      throw error;
    }

    const authUser = data.user;
    const authSession = data.session;

    setSession(authSession);
    setUser(authUser);
    await fetchProfile(authUser);
    setDemoAdminSession(false);
    setIsDemoSession(false);
  };

  const signOut = async () => {
    setDemoAdminSession(false);
    setIsDemoSession(false);
    setProfile(null);
    setUser(null);
    setSession(null);
    try {
      await supabase.auth.signOut();
    } catch {
      /* ignore when demo-only */
    }
  };

  const isAdmin = profile?.role === 'admin' || profile?.role === 'staff';

  return (
    <AuthContext.Provider
      value={{ user, session, profile, loading, signIn, signOut, isAdmin, isDemoSession }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
