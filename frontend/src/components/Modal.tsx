import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import clsx from 'clsx';

interface Props {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Lightweight modal — full-screen sheet on mobile, centered dialog on desktop.
 * Uses the native <dialog> element for accessibility + focus trap for free.
 */
export function Modal({ open, onClose, title, children, footer, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    const onClick = (e: MouseEvent) => {
      // Click on backdrop (dialog itself, outside inner content) → close.
      if (e.target === el) onClose();
    };
    el.addEventListener('cancel', onCancel);
    el.addEventListener('click', onClick);
    return () => {
      el.removeEventListener('cancel', onCancel);
      el.removeEventListener('click', onClick);
    };
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className={clsx(
        'w-full max-w-lg rounded-2xl p-0 shadow-xl backdrop:bg-slate-900/50 open:animate-in',
        'md:max-w-md',
        className,
      )}
    >
      <div className="flex max-h-[85vh] flex-col">
        {title && (
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h3 className="text-base font-semibold text-slate-900">{title}</h3>
            <button
              onClick={onClose}
              aria-label="Close"
              className="rounded-full p-1 text-slate-500 hover:bg-slate-100"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
        {footer && (
          <div className="flex flex-col gap-2 border-t border-slate-200 p-3 md:flex-row md:justify-end">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
