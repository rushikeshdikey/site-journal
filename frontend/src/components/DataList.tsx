import clsx from 'clsx';
import type { ReactNode } from 'react';

/**
 * A data list that renders as stacked cards on mobile (< md) and a table on md+.
 * Same `columns` definition drives both — one source of truth, no horizontal
 * scroll on phones. Optional per-row `actions` slot (Edit / Delete) rendered
 * as a footer strip on mobile cards and a last-column cell in the desktop table.
 */

export interface DataListColumn<Row> {
  header: string;
  cell: (row: Row) => ReactNode;
  align?: 'left' | 'right';
  key?: string;
  primary?: boolean;
  hideOnMobile?: boolean;
  valueClassName?: string;
}

interface Props<Row> {
  rows: Row[];
  columns: DataListColumn<Row>[];
  rowKey: (row: Row) => string;
  footer?: ReactNode;
  emptyLabel?: string;
  actions?: (row: Row) => ReactNode;
}

export function DataList<Row>({
  rows,
  columns,
  rowKey,
  footer,
  emptyLabel,
  actions,
}: Props<Row>) {
  if (rows.length === 0 && emptyLabel) {
    return <p className="text-sm text-slate-500">{emptyLabel}</p>;
  }

  return (
    <>
      {/* Mobile: card-per-row layout */}
      <ul className="space-y-2 md:hidden">
        {rows.map((row) => {
          const primary = columns.find((c) => c.primary);
          const rest = columns.filter((c) => c !== primary && !c.hideOnMobile);
          return (
            <li
              key={rowKey(row)}
              className="rounded-lg border border-slate-200 bg-white p-3"
            >
              {primary && (
                <div className="text-sm font-semibold text-slate-900">{primary.cell(row)}</div>
              )}
              {rest.length > 0 && (
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {rest.map((c, i) => (
                    <div
                      key={c.key ?? `${i}`}
                      className="flex items-baseline justify-between gap-2"
                    >
                      <dt className="text-slate-500">{c.header}</dt>
                      <dd
                        className={clsx(
                          'font-medium tabular-nums text-slate-900',
                          c.valueClassName,
                        )}
                      >
                        {c.cell(row)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {actions && (
                <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-2">
                  {actions(row)}
                </div>
              )}
            </li>
          );
        })}
        {footer && (
          <li className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-slate-900">
            {footer}
          </li>
        )}
      </ul>

      {/* Desktop: table layout */}
      <div className="hidden md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
              {columns.map((c, i) => (
                <th
                  key={c.key ?? `${i}`}
                  className={clsx('py-2 pr-3', c.align === 'right' && 'text-right')}
                >
                  {c.header}
                </th>
              ))}
              {actions && <th className="py-2 pr-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((c, i) => (
                  <td
                    key={c.key ?? `${i}`}
                    className={clsx(
                      'py-2 pr-3 tabular-nums',
                      c.align === 'right' && 'text-right',
                      c.valueClassName,
                    )}
                  >
                    {c.cell(row)}
                  </td>
                ))}
                {actions && (
                  <td className="py-2 pr-3 text-right">
                    <div className="inline-flex gap-2">{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))}
            {footer && (
              <tr>
                <td
                  colSpan={columns.length + (actions ? 1 : 0)}
                  className="py-2 pr-3 text-right text-sm font-semibold text-slate-900"
                >
                  {footer}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
