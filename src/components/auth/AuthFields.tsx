import { useId, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { passwordStrength } from '../../utils/authValidation';

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  icon?: React.ReactNode;
}

/** Labelled input with an inline error that is announced to screen readers. */
export function TextField({ label, error, icon, ...input }: FieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>}
        <input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...input}
          className={`input ${icon ? '!pl-9' : ''} ${error ? '!border-rose-400 focus:!ring-rose-200' : ''} ${input.className ?? ''}`} />
      </div>
      {error && <p id={`${id}-err`} className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

/** Password input with show/hide toggle. */
export function PasswordField(props: Omit<FieldProps, 'type'>) {
  const [show, setShow] = useState(false);
  const id = useId();
  const { label, error, icon, ...input } = props;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>}
        <input id={id} type={show ? 'text' : 'password'} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...input}
          className={`input !pr-10 ${icon ? '!pl-9' : ''} ${error ? '!border-rose-400' : ''}`} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && <p id={`${id}-err`} className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

const TONES = ['bg-slate-200', 'bg-rose-500', 'bg-amber-400', 'bg-lime-500', 'bg-emerald-500'];

/** Subtle live strength meter under the password. */
export function PasswordStrength({ password }: { password: string }) {
  const { score, label } = passwordStrength(password);
  if (!password) return null;
  return (
    <div className="mt-1.5" aria-live="polite">
      <div className="flex gap-1">{[1, 2, 3, 4].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= score ? TONES[score] : 'bg-slate-200'}`} />)}</div>
      <p className="mt-1 text-[11px] text-slate-500">Password strength: <span className="font-medium text-slate-700">{label}</span></p>
    </div>
  );
}

export function SubmitButton({ busy, children, busyText }: { busy: boolean; children: React.ReactNode; busyText: string }) {
  return (
    <button type="submit" disabled={busy} aria-busy={busy}
      className="btn w-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 py-2.5 font-semibold text-white shadow-md shadow-fuchsia-500/25 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70">
      {busy ? <><Loader2 size={18} className="animate-spin" />{busyText}</> : children}
    </button>
  );
}

export function FormBanner({ kind = 'error', children }: { kind?: 'error' | 'info'; children: React.ReactNode }) {
  return (
    <div role="alert" className={`rounded-xl border px-3 py-2 text-sm ${kind === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-violet-200 bg-violet-50 text-violet-700'}`}>
      {children}
    </div>
  );
}
