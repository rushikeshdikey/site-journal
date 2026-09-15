import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Button } from '@/components/Button';
import { Input } from '@/components/Field';
import { useLogin } from '@/features/auth/hooks';
import { useAuthStore } from '@/features/auth/store';
import { LANGS } from '@/i18n';
import clsx from 'clsx';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const user = useAuthStore((s) => s.user);
  const login = useLogin();
  const [email, setEmail] = useState('supervisor@anbuild.test');
  const [password, setPassword] = useState('supervisor123');

  if (user) return <Navigate to="/" replace />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-2xl bg-white p-6 shadow-lg">
        <div className="text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-brand-600 text-lg font-bold text-white">
            SJ
          </div>
          <h1 className="mt-3 text-xl font-bold text-slate-900">{t('app.name')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('app.tagline')}</p>
        </div>

        <div className="flex justify-center">
          <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 text-xs">
            {LANGS.map((l) => (
              <button
                key={l.code}
                onClick={() => i18n.changeLanguage(l.code)}
                className={clsx(
                  'px-3 py-1',
                  i18n.resolvedLanguage === l.code ? 'bg-brand-600 text-white' : 'bg-white text-slate-600',
                )}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            login.mutate(
              { email, password },
              {
                onSuccess: () => nav('/', { replace: true }),
                onError: () => toast.error(t('auth.invalid')),
              },
            );
          }}
          className="space-y-4"
        >
          <Input
            label={t('auth.email')}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label={t('auth.password')}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" block disabled={login.isPending}>
            {t('auth.login')}
          </Button>
        </form>

        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <div className="font-medium text-slate-700 mb-1">Seeded logins</div>
          owner@anbuild.test / owner123<br />
          supervisor@anbuild.test / supervisor123
        </div>
      </div>
    </div>
  );
}
