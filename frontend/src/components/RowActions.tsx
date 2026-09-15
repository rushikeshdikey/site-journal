import type { ReactNode } from 'react';

interface Props {
  onEdit?: () => void;
  onDelete?: () => void;
  deleteConfirm?: string;
  editLabel?: string;
  deleteLabel?: string;
  extra?: ReactNode;
}

/**
 * The two icon buttons that appear per row in the DataList `actions` slot.
 * Deleting always double-confirms via the native prompt.
 */
export function RowActions({
  onEdit,
  onDelete,
  deleteConfirm = 'Delete this row? This cannot be undone.',
  editLabel = 'Edit',
  deleteLabel = 'Delete',
  extra,
}: Props) {
  return (
    <>
      {extra}
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100"
          aria-label={editLabel}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
          </svg>
          {editLabel}
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          onClick={() => {
            if (window.confirm(deleteConfirm)) onDelete();
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 active:bg-red-100"
          aria-label={deleteLabel}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
          </svg>
          {deleteLabel}
        </button>
      )}
    </>
  );
}
