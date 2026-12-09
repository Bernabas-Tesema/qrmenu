import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import {
  apiFetch,
  clearAuthTokens,
  getAccessToken,
  setAuthTokens,
} from '@/lib/apiClient';
import type { Profile } from '@/types';

interface AuthContextType {
  user: Profile | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LEGACY_DEMO_SESSION_KEY = 'sobana-demo-admin-session';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      return;
    }

    try {
      const me = await apiFetch<Profile>('/auth/me/');
      setUser(me);
      setProfile(me);
    } catch {
      clearAuthTokens();
      setUser(null);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_DEMO_SESSION_KEY);
    } catch {
      /* ignore */
    }

    refreshProfile().finally(() => setLoading(false));
  }, [refreshProfile]);

  const signIn = async (email: string, password: string) => {
    const data = await apiFetch<{
      access: string;
      refresh: string;
      user: Profile;
    }>('/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    });

    setAuthTokens(data.access, data.refresh);
    setUser(data.user);
    setProfile(data.user);
  };

  const signOut = async () => {
    clearAuthTokens();
    setProfile(null);
    setUser(null);
  };

  const isAdmin = profile?.role === 'admin' || profile?.role === 'staff';

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signIn, signOut, refreshProfile, isAdmin }}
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
