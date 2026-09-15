import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import { Input, Select } from '@/components/Field';
import { EmptyState, Loader } from '@/components/Loader';
import { Modal } from '@/components/Modal';
import { RowActions } from '@/components/RowActions';
import { useCreateUser, useUpdateUser, useUsers } from '@/features/users/hooks';
import { useSites } from '@/features/sites/hooks';
import type { Role, User } from '@site-journal/common';

const ROLES: Role[] = ['owner', 'supervisor'];

export function UsersPage() {
  const { t } = useTranslation();
  const users = useUsers();
  const sites = useSites();
  const create = useCreateUser();
  const update = useUpdateUser();
  const [editing, setEditing] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('supervisor');
  const [password, setPassword] = useState('');
  const [selectedSites, setSelectedSites] = useState<string[]>([]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 md:text-2xl">{t('users.title')}</h1>

      <Card title={t('users.addUser')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label={t('users.name')} value={name} onChange={(e) => setName(e.target.value)} />
          <Input label={t('users.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Select label={t('users.role')} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`users.roles.${r}`)}
              </option>
            ))}
          </Select>
          <Input label={t('users.password')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        {sites.data && sites.data.sites.length > 0 && (
          <div className="mt-3">
            <div className="text-sm font-medium text-slate-700 mb-1">{t('users.assignSites')}</div>
            <div className="flex flex-wrap gap-2">
              {sites.data.sites.map((s) => {
                const on = selectedSites.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setSelectedSites((cur) => (on ? cur.filter((x) => x !== s.id) : [...cur, s.id]))
                    }
                    className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
                  >
                    {s.code}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <Button
          block
          className="mt-4"
          onClick={async () => {
            if (!name || !email || !password) return;
            try {
              await create.mutateAsync({ name, email, role, password, siteIds: selectedSites });
              setName('');
              setEmail('');
              setPassword('');
              setSelectedSites([]);
              toast.success('User added');
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
          disabled={create.isPending}
        >
          + {t('users.addUser')}
        </Button>
      </Card>

      {users.isLoading ? (
        <Loader />
      ) : !users.data || users.data.users.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-2">
          {users.data.users.map((u) => (
            <li key={u.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{u.name}</div>
                  <div className="text-xs text-slate-500 truncate">{u.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700">
                    {t(`users.roles.${u.role}`)}
                  </span>
                  <RowActions onEdit={() => setEditing(u)} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <EditUserModal
        user={editing}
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

function EditUserModal({
  user,
  onClose,
  onSave,
  isPending,
}: {
  user: User | null;
  onClose: () => void;
  onSave: (patch: { name?: string; role?: Role; password?: string }) => void;
  isPending: boolean;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('supervisor');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setRole(user.role);
    setPassword('');
  }, [user]);

  return (
    <Modal
      open={!!user}
      onClose={onClose}
      title={user?.email ?? ''}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => {
              const patch: { name?: string; role?: Role; password?: string } = { name, role };
              if (password) patch.password = password;
              onSave(patch);
            }}
            disabled={isPending || !name.trim()}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Input label={t('users.name')} value={name} onChange={(e) => setName(e.target.value)} />
        <Select label={t('users.role')} value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ROLES.map((r) => (
            <option key={r} value={r}>{t(`users.roles.${r}`)}</option>
          ))}
        </Select>
        <Input
          label={`${t('users.password')} · leave empty to keep`}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
      </div>
    </Modal>
  );
}
