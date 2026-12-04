import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { http, getToken, setToken } from '@/lib/http';
import type { Profile } from '@/types';

interface AuthUser {
  id: string;
  email: string | null;
}

interface AuthContextType {
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    if (!getToken()) {
      setProfile(null);
      return;
    }
    try {
      setProfile(await http.get<Profile>('/auth/me/'));
    } catch {
      setToken(null);
      setProfile(null);
    }
  };

  useEffect(() => {
    refreshProfile().finally(() => setLoading(false));
  }, []);

  const signIn = async (email: string, password: string) => {
    const res = await http.post<{ token: string; user: Profile }>('/auth/login/', {
      email,
      password,
    });
    setToken(res.token);
    setProfile(res.user);
  };

  const signOut = async () => {
    try {
      await http.post('/auth/logout/');
    } catch {
      /* token may already be invalid */
    }
    setToken(null);
    setProfile(null);
  };

  const user = profile ? { id: profile.id, email: profile.email } : null;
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
