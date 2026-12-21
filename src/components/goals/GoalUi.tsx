/** Small presentational pieces shared by every goals screen. */
import type { ReactNode } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { goalIcon } from '../../constants/goalCatalog';

export const GREEN = '#16a34a';

/** Full-screen page with the green app bar (left action · title · right action). */
export function GoalScreen({ title, left, right, children, footer }: {
  title: string; left?: ReactNode; right?: ReactNode; children: ReactNode; footer?: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-slate-100" role="dialog" aria-modal="true" aria-label={title}>
      <header className="shrink-0 bg-green-600 text-white shadow-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-2">
          <div className="flex w-12 justify-center">{left}</div>
          <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
          <div className="flex min-w-12 justify-center">{right}</div>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-4 pb-28">{children}</div>
      </main>
      {footer}
    </div>
  );
}

export function HeaderButton({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className="grid h-10 w-10 place-items-center rounded-full transition hover:bg-white/15 active:bg-white/25 disabled:opacity-60">
      {children}
    </button>
  );
}

export function GoalIcon({ icon, color, size = 44 }: { icon: string; color: string; size?: number }) {
  const Icon = goalIcon(icon);
  return (
    <span className="grid shrink-0 place-items-center rounded-full text-white" style={{ width: size, height: size, background: color }}>
      <Icon size={Math.round(size * 0.5)} strokeWidth={2.2} />
    </span>
  );
}

export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p)}>
      <div className="h-full rounded-full bg-green-500 transition-[width] duration-500" style={{ width: `${p}%` }} />
    </div>
  );
}

export const Spinner = ({ label = 'Loading…' }: { label?: string }) => (
  <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500" role="status"><Loader2 size={18} className="animate-spin text-green-600" />{label}</div>
);

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-6 text-center shadow-sm">
      <AlertCircle className="text-rose-500" />
      <p className="text-sm text-slate-600">{message}</p>
      <button onClick={onRetry} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Try again</button>
    </div>
  );
}
