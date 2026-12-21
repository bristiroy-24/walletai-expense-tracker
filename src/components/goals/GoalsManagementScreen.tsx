import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, CheckCircle2, PauseCircle, Plus, Target } from 'lucide-react';
import { useGoalsStore } from '../../store/useGoalsStore';
import { useGoalsNav } from '../../store/useGoalsNav';
import type { GoalStatus } from '../../types/goal';
import { formatDate, formatMoney } from '../../utils/money';
import { ErrorState, GoalIcon, GoalScreen, HeaderButton, ProgressBar, Spinner } from './GoalUi';

const TABS: { id: GoalStatus; label: string }[] = [
  { id: 'ACTIVE', label: 'Active' }, { id: 'PAUSED', label: 'Paused' }, { id: 'REACHED', label: 'Reached' },
];
const EMPTY: Record<GoalStatus, { Icon: typeof Target; title: string; text: string }> = {
  ACTIVE: { Icon: Target, title: 'No active goals', text: 'Tap + to start saving for something that matters to you.' },
  PAUSED: { Icon: PauseCircle, title: 'No paused goals', text: 'Goals you pause will wait here until you resume them.' },
  REACHED: { Icon: CheckCircle2, title: 'No goals reached yet', text: 'Keep going — completed goals will be celebrated here.' },
};

/** Screen 2: Active / Paused / Reached tabs with goal cards and a + FAB. */
export function GoalsManagementScreen({ initialTab = 'ACTIVE' }: { initialTab?: GoalStatus }) {
  const { goals, counts, status, error, load } = useGoalsStore();
  const { pop, push } = useGoalsNav();
  const [tab, setTab] = useState<GoalStatus>(initialTab);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => setTab(initialTab), [initialTab]);

  const list = goals.filter((g) => g.status === tab).sort((a, b) => a.target_date.localeCompare(b.target_date));
  const empty = EMPTY[tab];

  return (
    <GoalScreen
      title="Goals"
      left={<HeaderButton label="Back" onClick={pop}><ArrowLeft size={22} /></HeaderButton>}
      footer={
        <button onClick={() => push({ name: 'category' })} aria-label="New goal"
          className="fixed bottom-6 right-6 z-50 grid h-14 w-14 place-items-center rounded-full bg-green-600 text-white shadow-xl shadow-green-900/25 transition hover:scale-105 hover:bg-green-700 active:scale-95">
          <Plus size={28} />
        </button>
      }
    >
      <div className="-mx-4 -mt-4 mb-4 grid grid-cols-3 bg-green-600 text-white shadow-md" role="tablist" aria-label="Goal status">
        {TABS.map(({ id, label }) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`border-b-[3px] py-3 text-sm font-semibold uppercase tracking-wide transition ${tab === id ? 'border-white' : 'border-transparent text-white/70 hover:text-white'}`}>
            {label}{status === 'ready' && counts[id] > 0 && <span className="ml-1.5 rounded-full bg-white/20 px-1.5 text-xs">{counts[id]}</span>}
          </button>
        ))}
      </div>

      {status === 'loading' || status === 'idle' ? <Spinner label="Loading goals…" />
        : status === 'error' ? <ErrorState message={error ?? 'Could not load goals'} onRetry={load} />
        : list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center" role="tabpanel">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white text-green-600 shadow-sm"><empty.Icon size={30} /></span>
            <p className="mt-1 font-semibold text-slate-800">{empty.title}</p>
            <p className="max-w-xs text-sm text-slate-500">{empty.text}</p>
          </div>
        ) : (
          <ul className="space-y-3" role="tabpanel">
            {list.map((g) => {
              const pct = Number(g.progress_percent);
              return (
                <li key={g.id}>
                  <button onClick={() => push({ name: 'detail', goalId: g.id })} className="w-full rounded-2xl bg-white p-4 text-left shadow-sm transition hover:shadow-md" aria-label={`Open ${g.name}`}>
                    <div className="flex items-center gap-3">
                      <GoalIcon icon={g.icon} color={g.color} size={48} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-base font-semibold text-slate-900">{g.name}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500"><CalendarDays size={13} />{formatDate(g.target_date)}</div>
                      </div>
                      <span className="text-sm font-semibold text-green-700">{Math.floor(pct)}%</span>
                    </div>
                    <div className="mt-3"><ProgressBar percent={pct} label={`${g.name} progress`} /></div>
                    <div className="mt-2 flex justify-between text-sm">
                      <span className="font-semibold text-slate-900">{formatMoney(g.saved_amount, g.currency)}</span>
                      <span className="text-slate-500">{formatMoney(g.target_amount, g.currency)}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
    </GoalScreen>
  );
}
