import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { Input } from '@/components/Field';
import { EmptyState, Loader } from '@/components/Loader';
import { Modal } from '@/components/Modal';
import { RowActions } from '@/components/RowActions';
import { useCreateSite, useSites, useUpdateSite } from '@/features/sites/hooks';
import type { Site } from '@site-journal/common';

export function SitesPage() {
  const { t } = useTranslation();
  const sites = useSites();
  const create = useCreateSite();
  const update = useUpdateSite();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [editing, setEditing] = useState<Site | null>(null);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 md:text-2xl">{t('sites.title')}</h1>

      <Card title={t('sites.addSite')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input label={t('sites.code')} value={code} onChange={(e) => setCode(e.target.value)} placeholder="BS-10" />
          <Input label={t('sites.name')} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nagpur Depot" />
          <Input label={t('sites.address')} value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <Button
          block
          className="mt-3"
          onClick={async () => {
            if (!code || !name) return;
            try {
              await create.mutateAsync({ code, name, address: address || null });
              setCode('');
              setName('');
              setAddress('');
              toast.success('Site added');
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
          disabled={create.isPending}
        >
          + {t('sites.addSite')}
        </Button>
      </Card>

      {sites.isLoading ? (
        <Loader />
      ) : !sites.data || sites.data.sites.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-2">
          {sites.data.sites.map((s) => (
            <li key={s.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">
                    {s.code} · {s.name}
                  </div>
                  <div className="text-xs text-slate-500">{s.address ?? '—'}</div>
                </div>
                <RowActions onEdit={() => setEditing(s)} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <EditSiteModal
        site={editing}
        onClose={() => setEditing(null)}
        onSave={async (patch) => {
          if (!editing) return;
          try {
            await update.mutateAsync({ id: editing.id, patch });
            toast.success('Updated');
            setEditing(null);
          } catch (err) {
            toast.error((err as Error).message);
          }
        }}
        isPending={update.isPending}
      />
    </div>
  );
}

function EditSiteModal({
  site,
  onClose,
  onSave,
  isPending,
}: {
  site: Site | null;
  onClose: () => void;
  onSave: (patch: { name?: string; address?: string | null }) => void;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    if (!site) return;
    setName(site.name);
    setAddress(site.address ?? '');
  }, [site]);

  return (
    <Modal
      open={!!site}
      onClose={onClose}
      title={site ? `${site.code} · ${site.name}` : ''}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => onSave({ name, address: address || null })}
            disabled={isPending || !name.trim()}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input label={t('sites.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <Input label={t('sites.address')} value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
    </Modal>
  );
}
