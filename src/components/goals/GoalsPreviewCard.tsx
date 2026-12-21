import { useEffect } from 'react';
import { ChevronRight, Target } from 'lucide-react';
import { useGoalsStore } from '../../store/useGoalsStore';
import { useGoalsNav } from '../../store/useGoalsNav';
import { formatMoney } from '../../utils/money';
import { ErrorState, GoalIcon, ProgressBar, Spinner } from './GoalUi';

const PREVIEW_COUNT = 3;

/** Screen 1 goals card: "Goals · How much I already saved?" with the user's top goals. */
export function GoalsPreviewCard() {
  const { goals, status, error, load } = useGoalsStore();
  const push = useGoalsNav((s) => s.push);
  useEffect(() => { if (status === 'idle') void load(); }, [status, load]);

  // Active goals first (nearest deadline first), then paused, then reached
  const order = { ACTIVE: 0, PAUSED: 1, REACHED: 2 } as const;
  const preview = [...goals].sort((a, b) => order[a.status] - order[b.status] || a.target_date.localeCompare(b.target_date)).slice(0, PREVIEW_COUNT);

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm" aria-labelledby="goals-preview-title">
      <h2 id="goals-preview-title" className="text-lg font-bold text-slate-900">Goals</h2>
      <p className="text-sm text-slate-500">How much I already saved?</p>

      <div className="mt-3">
        {status === 'loading' || status === 'idle' ? <Spinner label="Loading goals…" />
          : status === 'error' ? <ErrorState message={error ?? 'Could not load goals'} onRetry={load} />
          : preview.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-green-50 text-green-600"><Target size={28} /></span>
              <p className="font-medium text-slate-800">Set your first goal</p>
              <p className="max-w-xs text-sm text-slate-500">Save for a trip, a new home or an emergency fund and track your progress here.</p>
              <button onClick={() => push({ name: 'category' })} className="mt-1 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Create goal</button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {preview.map((g) => {
                const pct = Number(g.progress_percent);
                return (
                  <li key={g.id}>
                    <button onClick={() => push({ name: 'detail', goalId: g.id })} className="flex w-full items-center gap-3 py-3 text-left hover:bg-slate-50" aria-label={`Open ${g.name}`}>
                      <GoalIcon icon={g.icon} color={g.color} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-medium text-slate-900">{g.name}</span>
                          <span className="shrink-0 text-sm font-semibold text-slate-900">{formatMoney(g.saved_amount, g.currency)}</span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <ProgressBar percent={pct} label={`${g.name} progress`} />
                          <span className="w-10 shrink-0 text-right text-xs font-medium text-green-700">{Math.floor(pct)}%</span>
                        </div>
                      </div>
                      <ChevronRight size={18} className="shrink-0 text-slate-400" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
      </div>

      {status === 'ready' && goals.length > 0 && (
        <button onClick={() => push({ name: 'list' })} className="mt-2 w-full rounded-lg py-2.5 text-sm font-semibold text-blue-600 hover:bg-blue-50">
          Show more
        </button>
      )}
    </section>
  );
}
