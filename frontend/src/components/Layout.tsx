import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/features/auth/store';
import { useLogout } from '@/features/auth/hooks';
import { LANGS } from '@/i18n';
import clsx from 'clsx';
import type { ReactNode } from 'react';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  roles: string[];
}

export function AppLayout() {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();

  const nav: NavItem[] = [
    { to: '/', label: t('nav.dashboard'), icon: <IconHome />, roles: ['owner', 'supervisor'] },
    { to: '/labour', label: t('nav.labour'), icon: <IconUsers />, roles: ['owner', 'supervisor'] },
    { to: '/materials', label: t('nav.materials'), icon: <IconBox />, roles: ['owner', 'supervisor'] },
    { to: '/machinery', label: t('nav.machinery'), icon: <IconWrench />, roles: ['owner', 'supervisor'] },
    { to: '/sites', label: t('nav.sites'), icon: <IconPin />, roles: ['owner'] },
    { to: '/users', label: t('nav.users'), icon: <IconUser />, roles: ['owner'] },
  ];

  const items = nav.filter((i) => user && i.roles.includes(user.role));

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:flex md:flex-col">
        <div className="flex items-center gap-2 px-4 py-4">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">
            SJ
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">{t('app.name')}</div>
            <div className="text-xs text-slate-500">{user?.name}</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {items.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.to === '/'}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )
              }
            >
              {i.icon}
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3 space-y-2">
          <LangSwitch />
          <button
            onClick={() => {
              logout.mutate(undefined, {
                onSuccess: () => navigate('/login', { replace: true }),
              });
            }}
            className="btn btn-secondary w-full"
          >
            {t('nav.logout')}
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-xs font-bold text-white">
              SJ
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">{t('app.name')}</div>
              <div className="text-[11px] text-slate-500">{user?.name}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LangSwitch compact />
            <button
              onClick={() => {
                logout.mutate(undefined, {
                  onSuccess: () => navigate('/login', { replace: true }),
                });
              }}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600"
            >
              {t('nav.logout')}
            </button>
          </div>
        </header>

        <main className="flex-1 pb-24 md:pb-8">
          <div className="mx-auto max-w-5xl px-4 py-4 md:px-8 md:py-6">
            <Outlet />
          </div>
        </main>

        {/* Mobile bottom nav */}
        <nav className="fixed bottom-0 left-0 right-0 z-20 grid border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.to === '/'}
              className={({ isActive }) =>
                clsx(
                  'flex flex-col items-center gap-1 py-2 text-[11px]',
                  isActive ? 'text-brand-700' : 'text-slate-500',
                )
              }
            >
              {i.icon}
              {i.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );

  function LangSwitch({ compact = false }: { compact?: boolean }) {
    return (
      <div className={clsx('inline-flex overflow-hidden rounded-lg border border-slate-200', compact && 'text-xs')}>
        {LANGS.map((l) => (
          <button
            key={l.code}
            onClick={() => i18n.changeLanguage(l.code)}
            className={clsx(
              'px-2 py-1',
              i18n.resolvedLanguage === l.code ? 'bg-brand-600 text-white' : 'bg-white text-slate-600',
            )}
          >
            {l.label}
          </button>
        ))}
      </div>
    );
  }
}

function IconHome() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9v11h14V9" />
    </svg>
  );
}
function IconClipboard() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="3" width="8" height="4" rx="1" />
      <path d="M8 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
      <path d="M9 12h6M9 16h6" />
    </svg>
  );
}
function IconUsers() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
function IconBox() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 8V6a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 6v12a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 18Z" />
      <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
    </svg>
  );
}
function IconPin() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}
function IconUser() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}
function IconWrench() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a4 4 0 1 0 5.7 5.7l-1.4 1.4-8.5 8.5a2 2 0 0 1-2.8-2.8l8.5-8.5-1.5-4.3Z" />
    </svg>
  );
}
