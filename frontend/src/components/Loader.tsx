import { useTranslation } from 'react-i18next';

export function Loader() {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-center py-8 text-sm text-slate-500">
      {t('common.loading')}
    </div>
  );
}

export function EmptyState({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
      {message ?? t('common.empty')}
    </div>
  );
}
