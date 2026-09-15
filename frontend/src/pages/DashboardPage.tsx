import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/Card';
import { EmptyState, Loader } from '@/components/Loader';
import { useSites } from '@/features/sites/hooks';
import { useLabourEntries } from '@/features/labour/hooks';
import { useMachineryEntries } from '@/features/machinery/hooks';
import { useAuthStore } from '@/features/auth/store';
import { formatIndianINR, formatISTDate, todayISO } from '@/lib/format';

export function DashboardPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const sites = useSites();
  const today = todayISO();
  const labourToday = useLabourEntries({ from: today, to: today });
  const machineryToday = useMachineryEntries({ from: today, to: today });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">
          {t('nav.dashboard')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {t('auth.workingWith')} {user?.name} · {t(`users.roles.${user?.role ?? 'supervisor'}`)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label={t('nav.sites')} value={sites.data?.sites.length ?? '—'} to="/sites" />
        <StatCard
          label={t('labour.todayTotal')}
          value={labourToday.data ? formatIndianINR(labourToday.data.totalAmountPaise) : '—'}
          to="/labour"
        />
        <StatCard
          label={t('machinery.dayTotal')}
          value={machineryToday.data ? `${machineryToday.data.totalHours}h` : '—'}
          hint={machineryToday.data ? `${machineryToday.data.totalDieselLtr}L diesel` : undefined}
          to="/machinery"
        />
      </div>

      <Card
        title={`${t('nav.sites')} · ${formatISTDate(today)}`}
        action={
          <Link to="/sites" className="text-xs font-medium text-brand-600">
            {t('common.actions')} →
          </Link>
        }
      >
        {sites.isLoading ? (
          <Loader />
        ) : !sites.data || sites.data.sites.length === 0 ? (
          <EmptyState />
        ) : (
          <ul className="divide-y divide-slate-100">
            {sites.data.sites.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                <div>
                  <div className="font-medium text-slate-900">
                    {s.code} · {s.name}
                  </div>
                  <div className="text-xs text-slate-500">{s.address ?? '—'}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function StatCard({
  label,
  value,
  to,
  hint,
}: {
  label: string;
  value: string | number;
  to: string;
  hint?: string;
}) {
  return (
    <Link
      to={to}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
    >
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-bold text-slate-900">{value}</div>
      {hint && <div className="text-xs text-slate-500">{hint}</div>}
    </Link>
  );
}
