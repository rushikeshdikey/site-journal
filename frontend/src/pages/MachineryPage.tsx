import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { Input, Select, Textarea } from '@/components/Field';
import { DataList, type DataListColumn } from '@/components/DataList';
import { EmptyState, Loader } from '@/components/Loader';
import { Modal } from '@/components/Modal';
import { RowActions } from '@/components/RowActions';
import { useSites } from '@/features/sites/hooks';
import {
  useCreateMachineryEntry,
  useDeleteMachineryEntry,
  useMachineryEntries,
  useUpdateMachineryEntry,
} from '@/features/machinery/hooks';
import { todayISO } from '@/lib/format';
import type { MachineOwnership, MachineryEntry } from '@site-journal/common';

export function MachineryPage() {
  const { t } = useTranslation();
  const sites = useSites();
  const [siteId, setSiteId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [machine, setMachine] = useState('');
  const [ownership, setOwnership] = useState<MachineOwnership>('hired');
  const [hoursWorked, setHoursWorked] = useState('0');
  const [idleHours, setIdleHours] = useState('0');
  const [dieselLtr, setDieselLtr] = useState('0');
  const [remark, setRemark] = useState('');

  const list = useMachineryEntries({ siteId: siteId || undefined, from: date, to: date });
  const create = useCreateMachineryEntry();
  const update = useUpdateMachineryEntry();
  const del = useDeleteMachineryEntry();
  const [editing, setEditing] = useState<MachineryEntry | null>(null);

  useEffect(() => {
    if (!siteId && sites.data?.sites[0]) setSiteId(sites.data.sites[0].id);
  }, [sites.data, siteId]);

  async function add() {
    if (!siteId || !machine.trim()) return;
    try {
      await create.mutateAsync({
        siteId,
        date,
        machine: machine.trim(),
        ownership,
        hoursWorked,
        idleHours,
        dieselLtr,
        remark: remark || null,
      });
      toast.success('Added');
      setMachine('');
      setHoursWorked('0');
      setIdleHours('0');
      setDieselLtr('0');
      setRemark('');
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">{t('machinery.title')}</h1>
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

      <Card title={t('machinery.addEntry')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label={t('machinery.machine')} value={machine} onChange={(e) => setMachine(e.target.value)} placeholder="JCB 3DX" />
          <Select label={t('machinery.ownership')} value={ownership} onChange={(e) => setOwnership(e.target.value as MachineOwnership)}>
            <option value="own">{t('machinery.own')}</option>
            <option value="hired">{t('machinery.hired')}</option>
          </Select>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Input label={t('machinery.hoursWorked')} inputMode="decimal" value={hoursWorked} onChange={(e) => setHoursWorked(e.target.value)} />
          <Input label={t('machinery.idleHours')} inputMode="decimal" value={idleHours} onChange={(e) => setIdleHours(e.target.value)} />
          <Input label={t('machinery.diesel')} inputMode="decimal" value={dieselLtr} onChange={(e) => setDieselLtr(e.target.value)} />
        </div>
        <Textarea className="mt-3" label={t('dpr.remark')} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Breakdown in the afternoon" />
        <Button block onClick={add} disabled={!siteId || !machine.trim() || create.isPending} className="mt-4">
          + {t('common.add')}
        </Button>
      </Card>

      <Card
        title={t('machinery.dayTotal')}
        action={
          list.data && (
            <span className="text-xs text-slate-500">
              {list.data.totalHours}h · {list.data.totalDieselLtr}L
            </span>
          )
        }
      >
        {list.isLoading ? (
          <Loader />
        ) : !list.data || list.data.entries.length === 0 ? (
          <EmptyState />
        ) : (
          <DataList
            rows={list.data.entries}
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
                  key: 'machine',
                  header: t('machinery.machine'),
                  primary: true,
                  cell: (e) => (
                    <span className="flex items-baseline gap-2">
                      <span>{e.machine}</span>
                      <span className="text-xs font-normal text-slate-500">
                        {t(`machinery.${e.ownership}`)}
                      </span>
                    </span>
                  ),
                },
                { key: 'hours', header: t('machinery.hoursWorked'), align: 'right', cell: (e) => e.hoursWorked },
                { key: 'idle', header: t('machinery.idleHours'), align: 'right', cell: (e) => e.idleHours },
                { key: 'diesel', header: t('machinery.diesel'), align: 'right', cell: (e) => e.dieselLtr },
              ] as DataListColumn<(typeof list.data.entries)[number]>[]
            }
          />
        )}
      </Card>

      <EditMachineryModal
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

function EditMachineryModal({
  entry,
  onClose,
  onSave,
  isPending,
}: {
  entry: MachineryEntry | null;
  onClose: () => void;
  onSave: (patch: {
    machine?: string;
    ownership?: MachineOwnership;
    hoursWorked?: string;
    idleHours?: string;
    dieselLtr?: string;
    remark?: string | null;
  }) => void;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  const [machine, setMachine] = useState('');
  const [ownership, setOwnership] = useState<MachineOwnership>('hired');
  const [hoursWorked, setHoursWorked] = useState('0');
  const [idleHours, setIdleHours] = useState('0');
  const [dieselLtr, setDieselLtr] = useState('0');
  const [remark, setRemark] = useState('');

  useEffect(() => {
    if (!entry) return;
    setMachine(entry.machine);
    setOwnership(entry.ownership);
    setHoursWorked(entry.hoursWorked);
    setIdleHours(entry.idleHours);
    setDieselLtr(entry.dieselLtr);
    setRemark(entry.remark ?? '');
  }, [entry]);

  return (
    <Modal
      open={!!entry}
      onClose={onClose}
      title={t('machinery.title')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() =>
              onSave({
                machine: machine.trim() || undefined,
                ownership,
                hoursWorked,
                idleHours,
                dieselLtr,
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
        <Input label={t('machinery.machine')} value={machine} onChange={(e) => setMachine(e.target.value)} />
        <Select label={t('machinery.ownership')} value={ownership} onChange={(e) => setOwnership(e.target.value as MachineOwnership)}>
          <option value="own">{t('machinery.own')}</option>
          <option value="hired">{t('machinery.hired')}</option>
        </Select>
        <div className="grid grid-cols-3 gap-2">
          <Input label={t('machinery.hoursWorked')} inputMode="decimal" value={hoursWorked} onChange={(e) => setHoursWorked(e.target.value)} />
          <Input label={t('machinery.idleHours')} inputMode="decimal" value={idleHours} onChange={(e) => setIdleHours(e.target.value)} />
          <Input label={t('machinery.diesel')} inputMode="decimal" value={dieselLtr} onChange={(e) => setDieselLtr(e.target.value)} />
        </div>
        <Textarea label={t('dpr.remark')} value={remark} onChange={(e) => setRemark(e.target.value)} />
      </div>
    </Modal>
  );
}
