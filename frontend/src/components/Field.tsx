import clsx from 'clsx';
import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  ReactNode,
} from 'react';

interface FieldWrapperProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function FieldWrapper({ label, hint, error, children, className }: FieldWrapperProps) {
  return (
    <label className={clsx('block space-y-1', className)}>
      {label && <span className="text-sm font-medium text-slate-700">{label}</span>}
      {children}
      {hint && !error && <span className="block text-xs text-slate-500">{hint}</span>}
      {error && <span className="block text-xs text-red-600">{error}</span>}
    </label>
  );
}

interface FieldExtras {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, keyof FieldExtras> & FieldExtras;

export function Input({ label, hint, error, className, ...rest }: InputProps) {
  return (
    <FieldWrapper label={label} hint={hint} error={error}>
      <input className={clsx('field', className)} {...rest} />
    </FieldWrapper>
  );
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, keyof FieldExtras> &
  FieldExtras & { children: ReactNode };

export function Select({ label, hint, error, className, children, ...rest }: SelectProps) {
  return (
    <FieldWrapper label={label} hint={hint} error={error}>
      <select className={clsx('field', className)} {...rest}>
        {children}
      </select>
    </FieldWrapper>
  );
}

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, keyof FieldExtras> &
  FieldExtras;

export function Textarea({ label, hint, error, className, ...rest }: TextareaProps) {
  return (
    <FieldWrapper label={label} hint={hint} error={error}>
      <textarea className={clsx('field min-h-[80px]', className)} {...rest} />
    </FieldWrapper>
  );
}
