'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuthStore } from '@/store/auth';

const loginSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Minimum 6 characters'),
});
type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const setAuth = useAuthStore((state) => state.setAuth);

  const onSubmit = async (values: LoginForm) => {
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          typeof data.error === 'string'
            ? data.error
            : typeof data.error?.message === 'string'
              ? data.error.message
              : 'Login failed',
        );
        return;
      }

      // Credentials are set by the server as HttpOnly cookies. Only the
      // non-sensitive user profile is kept in the client-side store.
      setAuth('', data.user);
      router.replace('/home');
    } catch {
      setError('Network error. Please try again.');
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0b1120]">
      <div className="pointer-events-none absolute left-[-10%] top-[-20%] h-1/2 w-1/2 rounded-full bg-brand-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-[-20%] right-[-10%] h-1/2 w-1/2 rounded-full bg-orange-600/20 blur-[120px]" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md px-4"
      >
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-2xl font-bold text-white shadow-lg shadow-brand-500/30">
            D
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Dine-OS Portal</h1>
          <p className="mt-2 text-sm text-slate-400">
            Sign in to your restaurant management dashboard
          </p>
        </div>

        <div className="relative rounded-2xl border border-white/10 bg-slate-900/60 p-8 shadow-2xl backdrop-blur-xl">
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Email address
              </label>
              <input
                type="email"
                autoComplete="username"
                className={`w-full rounded-xl border bg-slate-800/70 px-4 py-3 text-sm text-slate-100 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/20 ${errors.email ? 'border-red-500/60' : 'border-slate-700'}`}
                placeholder="owner@restaurant.pk"
                {...register('email')}
              />
              {errors.email && <p className="mt-1.5 text-xs text-red-400">{errors.email.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`w-full rounded-xl border bg-slate-800/70 px-4 py-3 pr-11 text-sm text-slate-100 outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/20 ${errors.password ? 'border-red-500/60' : 'border-slate-700'}`}
                  placeholder="Enter your password"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && <p className="mt-1.5 text-xs text-red-400">{errors.password.message}</p>}
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-brand-500 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-400 disabled:pointer-events-none disabled:opacity-50"
            >
              {isSubmitting ? 'Authenticating…' : 'Sign in'}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
