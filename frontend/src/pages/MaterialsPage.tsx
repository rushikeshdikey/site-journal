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
  useCreateMaterialItem,
  useCreateTransfer,
  useDeleteMaterialTxn,
  useDeleteTransfer,
  useMaterialItems,
  useMaterialStock,
  useMaterialTxns,
  useRecordMaterialTxn,
  useUpdateMaterialTxn,
} from '@/features/materials/hooks';
import { todayISO } from '@/lib/format';
import { useAuthStore } from '@/features/auth/store';
import type { MaterialTransaction, MaterialUnit } from '@site-journal/common';

// Only the two day-to-day movement kinds are exposed. Transfers get their own
// form (below). Opening + Adjustment stay in the schema but are not user-facing.
type MovementKind = 'receipt' | 'consumption';
const MOVEMENT_KINDS: MovementKind[] = ['receipt', 'consumption'];
const UNITS: MaterialUnit[] = ['bags', 'mt', 'cum', 'sqm', 'kg', 'nos', 'ltr', 'rmt'];

export function MaterialsPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const sites = useSites();
  const items = useMaterialItems();
  const [siteId, setSiteId] = useState('');
  const [asOf, setAsOf] = useState(todayISO());

  // Movement form
  const [itemId, setItemId] = useState('');
  const [kind, setKind] = useState<MovementKind>('receipt');
  const [qty, setQty] = useState('0');
  const [vendor, setVendor] = useState('');
  const [challan, setChallan] = useState('');
  const [activity, setActivity] = useState('');
  const record = useRecordMaterialTxn();

  // Transfer form
  const [xferItemId, setXferItemId] = useState('');
  const [xferToSite, setXferToSite] = useState('');
  const [xferQty, setXferQty] = useState('0');
  const [xferChallan, setXferChallan] = useState('');
  const [xferRemark, setXferRemark] = useState('');
  const transfer = useCreateTransfer();

  // Item catalog (owner only)
  const createItem = useCreateMaterialItem();
  const [newItemName, setNewItemName] = useState('');
  const [newItemUnit, setNewItemUnit] = useState<MaterialUnit>('bags');

  const stock = useMaterialStock(siteId ? { siteId, asOf } : undefined);
  const txns = useMaterialTxns(siteId ? { siteId, from: asOf, to: asOf } : {});
  const updateTxn = useUpdateMaterialTxn();
  const deleteTxn = useDeleteMaterialTxn();
  const deleteTransfer = useDeleteTransfer();
  const [editingTxn, setEditingTxn] = useState<MaterialTransaction | null>(null);

  useEffect(() => {
    if (!siteId && sites.data?.sites[0]) setSiteId(sites.data.sites[0].id);
  }, [sites.data, siteId]);
  useEffect(() => {
    if (!itemId && items.data?.items[0]) setItemId(items.data.items[0].id);
    if (!xferItemId && items.data?.items[0]) setXferItemId(items.data.items[0].id);
  }, [items.data, itemId, xferItemId]);
  useEffect(() => {
    // Default the "to site" to first other site.
    if (!xferToSite && sites.data?.sites) {
      const other = sites.data.sites.find((s) => s.id !== siteId);
      if (other) setXferToSite(other.id);
    }
    // If user changes source site, and destination now matches, pick a different one.
    if (xferToSite && xferToSite === siteId && sites.data?.sites) {
      const other = sites.data.sites.find((s) => s.id !== siteId);
      setXferToSite(other?.id ?? '');
    }
  }, [sites.data, siteId, xferToSite]);

  async function submitTxn() {
    if (!siteId || !itemId) return;
    if (kind === 'receipt' && !challan.trim()) {
      toast.error('Challan no. is required for a receipt');
      return;
    }
    try {
      await record.mutateAsync({
        siteId,
        itemId,
        date: asOf,
        kind,
        qty,
        vendor: vendor || null,
        challanNo: challan || null,
        activity: activity || null,
      });
      toast.success('Recorded');
      setQty('0');
      setVendor('');
      setChallan('');
      setActivity('');
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function submitTransfer() {
    if (!siteId || !xferItemId || !xferToSite) return;
    if (!xferChallan.trim()) {
      toast.error(t('material.transferChallan') + ' required');
      return;
    }
    if (siteId === xferToSite) {
      toast.error('From-site and to-site must differ');
      return;
    }
    try {
      const res = await transfer.mutateAsync({
        fromSiteId: siteId,
        toSiteId: xferToSite,
        itemId: xferItemId,
        date: asOf,
        qty: xferQty,
        transferChallanNo: xferChallan.trim(),
        remark: xferRemark || null,
      });
      toast.success(
        `Transferred · challan ${res.transferChallanNo}`,
      );
      setXferQty('0');
      setXferChallan('');
      setXferRemark('');
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const otherSites = (sites.data?.sites ?? []).filter((s) => s.id !== siteId);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 md:text-2xl">{t('material.title')}</h1>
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
          <Input label={t('common.date')} type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
        </div>
      </Card>

      <Card title={t('material.stock')}>
        {stock.isLoading ? (
          <Loader />
        ) : !stock.data || stock.data.snapshots.length === 0 ? (
          <EmptyState />
        ) : (
          <DataList
            rows={stock.data.snapshots}
            rowKey={(s) => s.itemId}
            columns={
              [
                {
                  key: 'item',
                  header: t('material.item'),
                  primary: true,
                  cell: (s) => (
                    <span className="flex items-baseline gap-2">
                      <span>{s.itemName}</span>
                      <span className="text-xs font-normal text-slate-500">{s.unit}</span>
                    </span>
                  ),
                },
                { key: 'received', header: t('material.received'), align: 'right', cell: (s) => s.receivedQty },
                { key: 'consumed', header: t('material.consumed'), align: 'right', cell: (s) => s.consumedQty },
                {
                  key: 'transferIn',
                  header: t('material.transferIn'),
                  align: 'right',
                  cell: (s) => s.transferInQty,
                  valueClassName: 'text-emerald-700',
                },
                {
                  key: 'transferOut',
                  header: t('material.transferOut'),
                  align: 'right',
                  cell: (s) => s.transferOutQty,
                  valueClassName: 'text-amber-700',
                },
                {
                  key: 'closing',
                  header: t('material.closing'),
                  align: 'right',
                  valueClassName: 'font-semibold text-brand-700',
                  cell: (s) => s.closingQty,
                },
              ] as DataListColumn<(typeof stock.data.snapshots)[number]>[]
            }
          />
        )}
      </Card>

      <Card title={t('material.record')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select label={t('material.item')} value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">—</option>
            {items.data?.items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.name} ({it.unit})
              </option>
            ))}
          </Select>
          <Select label={t('common.status')} value={kind} onChange={(e) => setKind(e.target.value as MovementKind)}>
            {MOVEMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`material.kind.${k}`)}
              </option>
            ))}
          </Select>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label={t('material.qty')} inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
          {kind === 'consumption' ? (
            <Input
              label={t('material.activity')}
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              placeholder="PCC platform"
            />
          ) : (
            <Input
              label={t('material.vendor')}
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="ABC Traders"
            />
          )}
          {kind === 'receipt' && (
            <Input
              label={t('material.challan')}
              value={challan}
              onChange={(e) => setChallan(e.target.value)}
              placeholder="CH-4521"
            />
          )}
        </div>
        <Button block onClick={submitTxn} disabled={!siteId || !itemId || record.isPending} className="mt-4">
          + {t('material.record')}
        </Button>
      </Card>

      <Card title="Recent movements">
        {txns.isLoading ? (
          <Loader />
        ) : !txns.data || txns.data.transactions.length === 0 ? (
          <EmptyState message="No movements today." />
        ) : (
          <DataList
            rows={txns.data.transactions}
            rowKey={(m) => m.id}
            actions={(m) => {
              const isTransfer = m.kind === 'transfer_in' || m.kind === 'transfer_out';
              return (
                <RowActions
                  onEdit={isTransfer ? undefined : () => setEditingTxn(m)}
                  onDelete={async () => {
                    try {
                      if (isTransfer) {
                        await deleteTransfer.mutateAsync(m.id);
                        toast.success('Transfer deleted (both sites)');
                      } else {
                        await deleteTxn.mutateAsync(m.id);
                        toast.success('Deleted');
                      }
                    } catch (err) {
                      toast.error((err as Error).message);
                    }
                  }}
                  deleteConfirm={
                    isTransfer
                      ? 'Delete this transfer? It will remove the paired entry from the other site too.'
                      : 'Delete this movement? This cannot be undone.'
                  }
                />
              );
            }}
            columns={
              [
                {
                  key: 'kind',
                  header: 'Kind',
                  primary: true,
                  cell: (m) => (
                    <span className="flex items-baseline gap-2">
                      <span>{t(`material.kind.${m.kind}`)}</span>
                      <span className="text-xs font-normal text-slate-500">
                        {m.vendor || m.activity || m.challanNo || ''}
                      </span>
                    </span>
                  ),
                },
                { key: 'qty', header: t('material.qty'), align: 'right', cell: (m) => m.qty },
                {
                  key: 'challan',
                  header: t('material.challan'),
                  cell: (m) => m.challanNo ?? '—',
                  hideOnMobile: true,
                },
              ] as DataListColumn<(typeof txns.data.transactions)[number]>[]
            }
          />
        )}
      </Card>

      <Card title={t('material.transferTitle')}>
        <p className="mb-3 text-xs text-slate-500">{t('material.transferHint')}</p>
        {otherSites.length === 0 ? (
          <p className="text-sm text-slate-500">Need another site assigned to you to transfer.</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label={t('material.fromSite')}
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
              >
                {sites.data?.sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </Select>
              <Select
                label={t('material.toSite')}
                value={xferToSite}
                onChange={(e) => setXferToSite(e.target.value)}
              >
                <option value="">—</option>
                {otherSites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label={t('material.item')}
                value={xferItemId}
                onChange={(e) => setXferItemId(e.target.value)}
              >
                <option value="">—</option>
                {items.data?.items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.unit})
                  </option>
                ))}
              </Select>
              <Input
                label={t('material.qty')}
                inputMode="decimal"
                value={xferQty}
                onChange={(e) => setXferQty(e.target.value)}
              />
              <Input
                label={t('material.transferChallan')}
                value={xferChallan}
                onChange={(e) => setXferChallan(e.target.value)}
                placeholder="TC-2026-0001"
              />
              <Input
                label={t('dpr.remark')}
                value={xferRemark}
                onChange={(e) => setXferRemark(e.target.value)}
                placeholder="Diverted to BS-08 casting"
              />
            </div>
            <Button
              block
              className="mt-4"
              onClick={submitTransfer}
              disabled={!siteId || !xferItemId || !xferToSite || transfer.isPending}
            >
              → {t('material.transfer')}
            </Button>
          </>
        )}
      </Card>

      <EditTxnModal
        txn={editingTxn}
        onClose={() => setEditingTxn(null)}
        onSave={async (patch) => {
          if (!editingTxn) return;
          try {
            await updateTxn.mutateAsync({ id: editingTxn.id, patch });
            toast.success('Updated');
            setEditingTxn(null);
          } catch (err) {
            toast.error((err as Error).message);
          }
        }}
        isPending={updateTxn.isPending}
      />

      {user?.role === 'owner' && (
        <Card title={t('material.item')}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label={t('material.item')} value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="OPC 43 Cement" />
            <Select label={t('material.unit')} value={newItemUnit} onChange={(e) => setNewItemUnit(e.target.value as MaterialUnit)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </Select>
          </div>
          <Button
            variant="secondary"
            block
            className="mt-3"
            onClick={async () => {
              if (!newItemName.trim()) return;
              await createItem.mutateAsync({ name: newItemName, unit: newItemUnit });
              toast.success('Added item');
              setNewItemName('');
            }}
            disabled={createItem.isPending}
          >
            + {t('common.add')} {t('material.item')}
          </Button>
        </Card>
      )}
    </div>
  );
}

function EditTxnModal({
  txn,
  onClose,
  onSave,
  isPending,
}: {
  txn: MaterialTransaction | null;
  onClose: () => void;
  onSave: (patch: {
    qty?: string;
    vendor?: string | null;
    challanNo?: string | null;
    activity?: string | null;
    remark?: string | null;
  }) => void;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  const [qty, setQty] = useState('0');
  const [vendor, setVendor] = useState('');
  const [challan, setChallan] = useState('');
  const [activity, setActivity] = useState('');
  const [remark, setRemark] = useState('');

  useEffect(() => {
    if (!txn) return;
    setQty(txn.qty);
    setVendor(txn.vendor ?? '');
    setChallan(txn.challanNo ?? '');
    setActivity(txn.activity ?? '');
    setRemark(txn.remark ?? '');
  }, [txn]);

  return (
    <Modal
      open={!!txn}
      onClose={onClose}
      title={txn ? t(`material.kind.${txn.kind}`) : ''}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() =>
              onSave({
                qty,
                vendor: vendor || null,
                challanNo: challan || null,
                activity: activity || null,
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
        <Input label={t('material.qty')} inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
        <Input label={t('material.vendor')} value={vendor} onChange={(e) => setVendor(e.target.value)} />
        <Input label={t('material.challan')} value={challan} onChange={(e) => setChallan(e.target.value)} />
        <Input label={t('material.activity')} value={activity} onChange={(e) => setActivity(e.target.value)} />
        <Input label={t('dpr.remark')} value={remark} onChange={(e) => setRemark(e.target.value)} />
      </div>
    </Modal>
  );
}
