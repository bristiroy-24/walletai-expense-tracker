import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, CheckCircle2, Loader2, Pause, Pencil, Play, RotateCcw, Trash2 } from 'lucide-react';
import { ApiError, goalsRepository } from '../../services/goals';
import { allowedTransitions } from '../../services/goals/goalRules';
import { useGoalsNav } from '../../store/useGoalsNav';
import { useGoalsStore } from '../../store/useGoalsStore';
import { useToast } from '../../store/useToast';
import type { GoalStatus } from '../../types/goal';
import { formatDate, formatMoney, fromMinor, toMinor } from '../../utils/money';
import { ErrorState, GoalIcon, GoalScreen, HeaderButton, ProgressBar, Spinner } from './GoalUi';

const STATUS_BADGE: Record<GoalStatus, string> = {
  ACTIVE: 'bg-green-50 text-green-700', PAUSED: 'bg-amber-50 text-amber-700', REACHED: 'bg-blue-50 text-blue-700',
};

const daysLeft = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86_400_000);
};

/** Goal details: progress, add savings, pause / resume / complete, edit and delete. */
export function GoalDetailScreen({ goalId }: { goalId: string }) {
  const { pop, push } = useGoalsNav();
  const { goals, contribute, setStatus, remove, load, status: listStatus } = useGoalsStore();
  const toast = useToast((s) => s.show);
  const cached = goals.find((g) => g.id === goalId);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Fresh copy from the server (e.g. opened from the Home preview while the list is stale)
  useEffect(() => {
    goalsRepository.get(goalId).then((g) => useGoalsStore.setState((s) => ({ goals: s.goals.map((x) => (x.id === g.id ? g : x)) })))
      .catch((e) => setLoadError(e instanceof ApiError && e.status === 404 ? 'This goal no longer exists.' : (e as Error).message));
  }, [goalId]);

  const run = async (key: string, fn: () => Promise<unknown>, success: string) => {
    if (busy) return;
    setBusy(key);
    try { await fn(); toast(success); return true; }
    catch (e) { toast((e as Error).message, 'error'); return false; }
    finally { setBusy(null); }
  };

  if (!cached) {
    return (
      <GoalScreen title="Goal" left={<HeaderButton label="Back" onClick={pop}><ArrowLeft size={22} /></HeaderButton>}>
        {loadError ? <ErrorState message={loadError} onRetry={() => { setLoadError(null); void load(); }} /> : <Spinner label="Loading goal…" />}
        {listStatus === 'ready' && loadError && <button onClick={pop} className="mt-3 w-full text-sm font-semibold text-blue-600">Back to goals</button>}
      </GoalScreen>
    );
  }

  const g = cached;
  const pct = Number(g.progress_percent);
  const left = daysLeft(g.target_date);
  const transitions = allowedTransitions(g.status, g.saved_amount, g.target_amount);

  const addSavings = async (e: React.FormEvent) => {
    e.preventDefault();
    const add = toMinor(amount);
    if (add === null || add <= 0n) return setAmountError('Enter an amount greater than zero');
    const next = (toMinor(g.saved_amount) ?? 0n) + add;
    if (next > (toMinor(g.target_amount) ?? 0n)) return setAmountError(`You only need ${formatMoney(g.remaining_amount, g.currency)} more to reach this goal`);
    const ok = await run('add', () => contribute(g.id, fromMinor(add)), `Added ${formatMoney(fromMinor(add), g.currency)} to ${g.name}`);
    if (ok) setAmount('');
  };

  const statusAction: Record<GoalStatus, { label: string; Icon: typeof Pause; done: string }> = {
    PAUSED: { label: 'Pause goal', Icon: Pause, done: 'Goal paused' },
    ACTIVE: { label: g.status === 'PAUSED' ? 'Resume goal' : 'Re-open goal', Icon: g.status === 'PAUSED' ? Play : RotateCcw, done: g.status === 'PAUSED' ? 'Goal resumed' : 'Goal re-opened' },
    REACHED: { label: 'Mark as reached', Icon: CheckCircle2, done: 'Goal marked as reached 🎉' },
  };

  return (
    <GoalScreen
      title={g.name}
      left={<HeaderButton label="Back" onClick={pop}><ArrowLeft size={22} /></HeaderButton>}
      right={<HeaderButton label="Edit goal" onClick={() => push({ name: 'form', goalId: g.id })}><Pencil size={20} /></HeaderButton>}
    >
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <GoalIcon icon={g.icon} color={g.color} size={56} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold text-slate-900">{g.name}</h2>
            <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[g.status]}`}>{g.status.charAt(0) + g.status.slice(1).toLowerCase()}</span>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-green-700">{Math.floor(pct)}%</div>
            <div className="text-xs text-slate-500">saved</div>
          </div>
        </div>
        <div className="mt-4"><ProgressBar percent={pct} label={`${g.name} progress`} /></div>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[['Saved', g.saved_amount, 'text-slate-900'], ['Target', g.target_amount, 'text-slate-900'], ['Remaining', g.remaining_amount, 'text-green-700']].map(([k, val, cls]) => (
            <div key={k} className="rounded-xl bg-slate-50 p-2.5">
              <dt className="text-xs text-slate-500">{k}</dt>
              <dd className={`mt-0.5 text-sm font-semibold ${cls}`}>{formatMoney(val, g.currency)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
          <CalendarDays size={16} className="text-slate-400" />Desired date {formatDate(g.target_date)}
          {g.status !== 'REACHED' && <span className={`ml-auto text-xs font-medium ${left < 0 ? 'text-rose-600' : 'text-slate-500'}`}>{left < 0 ? `${-left} days overdue` : left === 0 ? 'Due today' : `${left} days left`}</span>}
        </div>
        {g.note && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{g.note}</p>}
      </section>

      {g.status === 'PAUSED' && <p className="mt-3 rounded-2xl bg-white p-4 text-sm text-slate-600 shadow-sm">Resume this goal to add savings.</p>}
      {g.status === 'ACTIVE' && (
        <form onSubmit={addSavings} className="mt-3 rounded-2xl bg-white p-4 shadow-sm" noValidate>
          <label htmlFor="goal-add-amount" className="block text-xs font-medium uppercase tracking-wide text-slate-500">Add to savings ({g.currency})</label>
          <div className="mt-1 flex gap-2">
            <input id="goal-add-amount" inputMode="decimal" placeholder="0" value={amount} disabled={!!busy}
              onChange={(e) => { setAmount(e.target.value.replace(/[^\d.]/g, '')); setAmountError(''); }} aria-invalid={!!amountError}
              className={`flex-1 border-0 border-b-2 bg-transparent px-0 py-2 text-base outline-none focus:border-green-600 ${amountError ? 'border-rose-500' : 'border-slate-300'}`} />
            <button type="submit" disabled={!!busy} className="flex min-w-24 items-center justify-center gap-1 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
              {busy === 'add' ? <Loader2 size={16} className="animate-spin" /> : 'Add'}
            </button>
          </div>
          {amountError && <p className="mt-1 text-sm text-rose-600">{amountError}</p>}
        </form>
      )}

      <section className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm">
        {transitions.map((s) => {
          const a = statusAction[s];
          return (
            <button key={s} disabled={!!busy} onClick={() => run(s, () => setStatus(g.id, s), a.done)}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60">
              {busy === s ? <Loader2 size={18} className="animate-spin text-green-600" /> : <a.Icon size={18} className="text-green-600" />}{a.label}
            </button>
          );
        })}
        {!confirmDelete ? (
          <button disabled={!!busy} onClick={() => setConfirmDelete(true)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60">
            <Trash2 size={18} />Delete goal
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 bg-rose-50 px-4 py-3">
            <span className="flex-1 text-sm text-rose-700">Delete “{g.name}”? This can’t be undone.</span>
            <button onClick={() => setConfirmDelete(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-white">Cancel</button>
            <button disabled={!!busy} onClick={async () => { if (await run('delete', () => remove(g.id), 'Goal deleted')) pop(); }}
              className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60">
              {busy === 'delete' && <Loader2 size={14} className="animate-spin" />}Delete
            </button>
          </div>
        )}
      </section>
    </GoalScreen>
  );
}
