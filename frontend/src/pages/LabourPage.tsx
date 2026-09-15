import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { Input, Select } from '@/components/Field';
import { DataList, type DataListColumn } from '@/components/DataList';
import { EmptyState, Loader } from '@/components/Loader';
import { Modal } from '@/components/Modal';
import { RowActions } from '@/components/RowActions';
import { useSites } from '@/features/sites/hooks';
import {
  useCreateLabourEntry,
  useDeleteLabourEntry,
  useLabourEntries,
  useUpdateLabourEntry,
} from '@/features/labour/hooks';
import { formatIndianINR, todayISO } from '@/lib/format';
import type { LabourCategory, LabourEntry, LabourSource } from '@site-journal/common';

const CATEGORIES: LabourCategory[] = ['mason', 'helper', 'carpenter', 'bar_bender', 'machine_operator', 'other'];

export function LabourPage() {
  const { t } = useTranslation();
  const sites = useSites();
  const [siteId, setSiteId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState<LabourCategory>('mason');
  const [source, setSource] = useState<LabourSource>('departmental');
  const [count, setCount] = useState(1);
  const [rate, setRate] = useState('900');
  const [contractor, setContractor] = useState('');
  const entries = useLabourEntries({ siteId: siteId || undefined, from: date, to: date });
  const create = useCreateLabourEntry();
  const update = useUpdateLabourEntry();
  const del = useDeleteLabourEntry();

  const [editing, setEditing] = useState<LabourEntry | null>(null);

  useEffect(() => {
    if (!siteId && sites.data?.sites[0]) setSiteId(sites.data.sites[0].id);
  }, [sites.data, siteId]);

  const ratePaise = Math.round(parseFloat(rate || '0') * 100).toString();

  async function add() {
    try {
      await create.mutateAsync({
        siteId,
        date,
        category,
        source,
        count,
        ratePaise,
        contractorName: source === 'contractor' ? contractor || null : null,
      });
      toast.success('Added');
      setCount(1);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">{t('labour.title')}</h1>
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select label={t('common.site')} value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            <option value="">—</option>
            {sites.data?.sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.name}
              </option>
            ))}
          </Select>
          <Input label={t('common.date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </Card>

      <Card title={t('labour.addEntry')}>
        <div className="grid grid-cols-2 gap-3">
          <Select label={t('labour.category')} value={category} onChange={(e) => setCategory(e.target.value as LabourCategory)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(`labour.categories.${c}`)}</option>
            ))}
          </Select>
          <Select label={t('labour.source')} value={source} onChange={(e) => setSource(e.target.value as LabourSource)}>
            <option value="departmental">{t('labour.departmental')}</option>
            <option value="contractor">{t('labour.contractorLabour')}</option>
          </Select>
          <Input
            label={t('labour.count')}
            type="number"
            inputMode="numeric"
            min={1}
            value={count}
            onChange={(e) => setCount(Math.max(1, parseInt(e.target.value || '1', 10)))}
          />
          <Input
            label={t('labour.ratePerDay')}
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        </div>
        {source === 'contractor' && (
          <Input
            className="mt-3"
            label={t('labour.contractor')}
            value={contractor}
            onChange={(e) => setContractor(e.target.value)}
            placeholder="Sharma Labour Co."
          />
        )}
        <Button block onClick={add} disabled={!siteId || create.isPending} className="mt-4">
          + {t('common.add')}
        </Button>
      </Card>

      <Card
        title={t('labour.todayTotal')}
        action={
          entries.data && (
            <span className="text-sm font-semibold">
              {formatIndianINR(entries.data.totalAmountPaise)}
            </span>
          )
        }
      >
        {entries.isLoading ? (
          <Loader />
        ) : !entries.data || entries.data.entries.length === 0 ? (
          <EmptyState />
        ) : (
          <DataList
            rows={entries.data.entries}
            rowKey={(e) => e.id}
            actions={(e) => (
              <RowActions
                onEdit={() => setEditing(e)}
                onDelete={async () => {
                  try {
                    await del.mutateAsync(e.id);
                    toast.success('Deleted');
                  } catch (err) {
                    toast.error((err as Error).message);
                  }
                }}
              />
            )}
            columns={
              [
                {
                  key: 'category',
                  header: t('labour.category'),
                  primary: true,
                  cell: (e) => (
                    <span className="flex items-baseline gap-2">
                      <span>{t(`labour.categories.${e.category}`)}</span>
                      <span className="text-xs font-normal text-slate-500">
                        {e.source === 'departmental' ? t('labour.departmental') : t('labour.contractorLabour')}
                      </span>
                    </span>
                  ),
                },
                { key: 'count', header: t('labour.count'), align: 'right', cell: (e) => e.count },
                { key: 'rate', header: t('labour.ratePerDay'), align: 'right', cell: (e) => formatIndianINR(e.ratePaise) },
                { key: 'amount', header: t('labour.amount'), align: 'right', valueClassName: 'font-semibold', cell: (e) => formatIndianINR(e.amountPaise) },
              ] as DataListColumn<(typeof entries.data.entries)[number]>[]
            }
          />
        )}
      </Card>

      <EditLabourModal
        entry={editing}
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

function EditLabourModal({
  entry,
  onClose,
  onSave,
  isPending,
}: {
  entry: LabourEntry | null;
  onClose: () => void;
  onSave: (patch: {
    category?: LabourCategory;
    source?: LabourSource;
    count?: number;
    ratePaise?: string;
    contractorName?: string | null;
    remark?: string | null;
  }) => void;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  const [category, setCategory] = useState<LabourCategory>('mason');
  const [source, setSource] = useState<LabourSource>('departmental');
  const [count, setCount] = useState(1);
  const [rate, setRate] = useState('0');
  const [contractor, setContractor] = useState('');
  const [remark, setRemark] = useState('');

  useEffect(() => {
    if (!entry) return;
    setCategory(entry.category);
    setSource(entry.source);
    setCount(entry.count);
    setRate((Number(entry.ratePaise) / 100).toString());
    setContractor(entry.contractorName ?? '');
    setRemark(entry.remark ?? '');
  }, [entry]);

  return (
    <Modal
      open={!!entry}
      onClose={onClose}
      title={t('common.actions') + ' · ' + t('labour.title')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() =>
              onSave({
                category,
                source,
                count,
                ratePaise: Math.round(parseFloat(rate || '0') * 100).toString(),
                contractorName: source === 'contractor' ? contractor || null : null,
                remark: remark || null,
              })
            }
            disabled={isPending}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select label={t('labour.category')} value={category} onChange={(e) => setCategory(e.target.value as LabourCategory)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{t(`labour.categories.${c}`)}</option>
          ))}
        </Select>
        <Select label={t('labour.source')} value={source} onChange={(e) => setSource(e.target.value as LabourSource)}>
          <option value="departmental">{t('labour.departmental')}</option>
          <option value="contractor">{t('labour.contractorLabour')}</option>
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t('labour.count')}
            type="number"
            min={1}
            value={count}
            onChange={(e) => setCount(Math.max(1, parseInt(e.target.value || '1', 10)))}
          />
          <Input
            label={t('labour.ratePerDay')}
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        </div>
        {source === 'contractor' && (
          <Input
            label={t('labour.contractor')}
            value={contractor}
            onChange={(e) => setContractor(e.target.value)}
          />
        )}
        <Input
          label={t('dpr.remark')}
          value={remark}
          onChange={(e) => setRemark(e.target.value)}
        />
      </div>
    </Modal>
  );
}
