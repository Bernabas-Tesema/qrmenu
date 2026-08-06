import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Lock, Mail } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DAROS_LOGO } from '@/constants/branding';

interface LoginForm {
  email: string;
  password: string;
}

export function AdminLoginPage() {
  const { signIn, user, isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>();

  useEffect(() => {
    if (!authLoading && user && isAdmin) {
      navigate('/', { replace: true });
    }
  }, [authLoading, user, isAdmin, navigate]);

  if (authLoading || (user && isAdmin)) {
    return null;
  }

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    setError('');
    try {
      await signIn(data.email, data.password);
      navigate('/');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Invalid credentials';
      setError(
        message.includes('Invalid login credentials') || message.includes('Invalid credentials')
          ? 'The email or password is incorrect. If this account is new, make sure it exists in Supabase Auth and that the password was set with the admin script.'
          : message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center">
          <img
            src={DAROS_LOGO}
            alt="Daros Hotel"
            className="mx-auto h-36 w-auto max-w-[280px] object-contain"
            draggable={false}
          />
          <h1 className="mt-4 font-display text-2xl font-bold text-text-primary">
            Daros Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Sign in to manage menu, categories, and restaurant settings
          </p>
        </div>

        {!isSupabaseConfigured() && (
          <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Supabase is not configured on this server. Add{' '}
            <code className="rounded bg-amber-100 px-1">VITE_SUPABASE_URL</code> and{' '}
            <code className="rounded bg-amber-100 px-1">VITE_SUPABASE_ANON_KEY</code> in Vercel
            (or your <code className="rounded bg-amber-100 px-1">.env</code> file locally), then
            redeploy.
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="mt-8 rounded-2xl border border-border bg-white p-8 shadow-sm"
        >
          {error && (
            <div className="mb-4 rounded-xl bg-error/10 px-4 py-3 text-sm text-error">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div className="relative">
              <Input
                label="Email"
                type="email"
                placeholder="admin@daroshotel.et"
                error={errors.email?.message}
                {...register('email', { required: 'Email is required' })}
              />
              <Mail className="absolute right-3 top-[38px] h-4 w-4 text-text-secondary" />
            </div>

            <div className="relative">
              <Input
                label="Password"
                type="password"
                placeholder="Enter your password"
                error={errors.password?.message}
                {...register('password', { required: 'Password is required' })}
              />
              <Lock className="absolute right-3 top-[38px] h-4 w-4 text-text-secondary" />
            </div>
          </div>

          <Button type="submit" loading={loading} className="mt-6 w-full" size="lg">
            Sign In
          </Button>
        </form>
      </div>
    </div>
  );
}
