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
  // 10 digits, no country code — supervisor pilot login. Server normalizes.
  const [phone, setPhone] = useState('9422100002');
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
            const cleaned = phone.replace(/\D+/g, '').slice(-10);
            if (cleaned.length !== 10) {
              toast.error(t('auth.invalidPhone'));
              return;
            }
            login.mutate(
              { phone: cleaned, password },
              {
                onSuccess: () => nav('/', { replace: true }),
                onError: () => toast.error(t('auth.invalid')),
              },
            );
          }}
          className="space-y-4"
        >
          <label className="block space-y-1">
            <span className="text-sm font-medium text-slate-700">{t('auth.mobile')}</span>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D+/g, '').slice(0, 10))}
                placeholder="9422100002"
                className="field pl-12 tracking-wider"
              />
            </div>
            <span className="block text-xs text-slate-500">
              {t('auth.mobileHint')}
            </span>
          </label>
          <Input
            label={t('auth.password')}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" block disabled={login.isPending || phone.length !== 10}>
            {t('auth.login')}
          </Button>
        </form>

        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <div className="font-medium text-slate-700 mb-1">Seeded logins</div>
          <div className="tabular-nums">
            Owner &nbsp;&nbsp;&nbsp;&nbsp;9422100001 / owner123<br />
            Supervisor 9422100002 / supervisor123
          </div>
        </div>
      </div>
    </div>
  );
}
