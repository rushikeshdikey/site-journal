import clsx from 'clsx';
import type { ReactNode } from 'react';

type Tone = 'slate' | 'blue' | 'green' | 'amber' | 'red';

const toneClasses: Record<Tone, string> = {
  slate: 'border-slate-200 bg-slate-50 text-slate-700',
  blue: 'border-blue-200 bg-blue-50 text-blue-700',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  red: 'border-red-200 bg-red-50 text-red-700',
};

export function Chip({ tone = 'slate', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={clsx('chip', toneClasses[tone])}>{children}</span>;
}

export function statusTone(status: string): Tone {
  switch (status) {
    case 'submitted':
      return 'blue';
    case 'approved':
      return 'green';
    case 'rejected':
      return 'red';
    default:
      return 'slate';
  }
}
