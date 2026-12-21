import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Check, PiggyBank, RefreshCw, Scissors, TrendingDown, TrendingUp, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useWalletStore } from '../store/useWalletStore';
import { useGoalsStore } from '../store/useGoalsStore';
import { useInsightsFilter } from '../store/useInsightsFilter';
import { useToast } from '../store/useToast';
import { buildInsights, PERIOD_LABEL, polishWithGemini, type InsightPeriod, type Insights } from '../services/insightsService';
import { EXPENSE_CATEGORIES } from '../constants/categories';
import { formatMoney } from '../utils/money';
import { inr } from '../utils/format';
import { GoalIcon } from './goals/GoalUi';

const pct = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}%`;

/** Three scan-friendly cards driven by the same aggregations and filters as the charts. */
export function GeminiInsightsPanel() {
  const { transactions, budgets, selectedDate } = useWalletStore(useShallow((s) => ({ transactions: s.transactions, budgets: s.budgets, selectedDate: s.selectedDate })));
  const { goals, status: goalsStatus, load, contribute } = useGoalsStore();
  const { period, category, setPeriod, setCategory } = useInsightsFilter();
  const toast = useToast((s) => s.show);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);
  /** Synchronous guard: state updates too late to stop a fast double click. */
  const inFlight = useRef(false);
  /** Contributions made from this panel — the goal shows “Added ✓” instead of a new suggestion. */
  const [done, setDone] = useState<Record<string, string>>({});

  useEffect(() => { if (goalsStatus === 'idle') void load(); }, [goalsStatus, load]);

  const local = useMemo(() => buildInsights({ transactions, budgets, goals, selectedDate, period, category }), [transactions, budgets, goals, selectedDate, period, category]);
  const [insights, setInsights] = useState<Insights>(local);

  // Recompute instantly from local data, then let Gemini (if configured) polish the wording.
  useEffect(() => {
    setInsights(local);
    const ctrl = new AbortController();
    setBusy(true);
    polishWithGemini(local, ctrl.signal).then((r) => { if (!ctrl.signal.aborted) setInsights(r); }).finally(() => { if (!ctrl.signal.aborted) setBusy(false); });
    return () => ctrl.abort();
  }, [local, refreshKey]);

  const addToGoal = async (goalId: string, amount: string, name: string, currency: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPaying(goalId);
    try {
      await contribute(goalId, amount);
      setDone((d) => ({ ...d, [goalId]: amount }));
      toast(`Added ${formatMoney(amount, currency)} to ${name}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      inFlight.current = false;
      setPaying(null);
    }
  };

  const { variance: v, reduction: r, plan } = insights;
  const more = v.diff > 0;

  return (
    <section className="card relative overflow-hidden p-4 sm:p-5" aria-label="Gemini Insights">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-violet-500/20 blur-3xl" />
      <div className="relative flex flex-wrap items-center gap-2">
        <div className="rounded-xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-orange-400 p-2 text-white"><Bot size={18} /></div>
        <h2 className="mr-auto text-sm font-semibold uppercase tracking-wider text-violet-700">
          Gemini Insights {insights.source === 'gemini' && <span className="ml-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] normal-case">AI-polished</span>}
        </h2>
        <div className="flex rounded-xl bg-slate-100 p-1 text-xs" role="group" aria-label="Period">
          {(Object.keys(PERIOD_LABEL) as InsightPeriod[]).map((p) => (
            <button key={p} onClick={() => setPeriod(p)} aria-pressed={period === p}
              className={`rounded-lg px-2.5 py-1 ${period === p ? 'bg-white font-semibold text-violet-700 shadow-sm' : 'text-slate-500'}`}>{PERIOD_LABEL[p]}</button>
          ))}
        </div>
        <select aria-label="Focus category" className="input !w-auto py-1 text-xs" value={category ?? ''} onChange={(e) => setCategory(e.target.value || null)}>
          <option value="">All categories</option>
          {EXPENSE_CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.emoji} {c.name}</option>)}
        </select>
        <button onClick={() => setRefreshKey((k) => k + 1)} className="btn p-1.5 text-slate-500 hover:text-violet-700" aria-label="Refresh insights">
          <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
        </button>
      </div>
      {category && (
        <button onClick={() => setCategory(null)} className="relative mt-2 inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs text-violet-700">
          Focused on {category} <X size={12} />
        </button>
      )}

      <div className="relative mt-4 grid gap-3 lg:grid-cols-3">
        {/* 1. Spend variance */}
        <article className="rounded-2xl border border-slate-200 bg-white p-4" aria-label="Spend variance">
          <CardTitle icon={more ? <TrendingUp size={16} /> : <TrendingDown size={16} />} tone={more ? 'text-rose-600' : 'text-emerald-600'}>
            You spent {more ? 'more' : v.diff < 0 ? 'less' : 'the same'}
          </CardTitle>
          <p className="text-xs text-slate-500">{v.scope} · {v.currentLabel} vs {v.previousLabel}</p>
          <div className={`mt-2 text-2xl font-bold ${more ? 'text-rose-600' : 'text-emerald-600'}`}>
            {more ? '+' : v.diff < 0 ? '−' : ''}{inr(Math.abs(v.diff))}
            {v.diffPct !== null && <span className="ml-2 text-sm font-semibold">{pct(v.diffPct)}</span>}
          </div>
          <dl className="mt-2 space-y-1 text-xs text-slate-600">
            <Row k={v.currentLabel} val={inr(v.current)} />
            <Row k={v.previousLabel} val={inr(v.previous)} />
            {v.budget ? (
              <Row k={`Budget ${inr(v.budget.limit)}`} val={<span className={v.budget.diff > 0 ? 'text-rose-600' : 'text-emerald-600'}>{v.budget.diff > 0 ? 'Over by ' : 'Under by '}{inr(Math.abs(v.budget.diff))} ({pct(v.budget.diffPct)})</span>} />
            ) : <p className="text-slate-400">No budget set for this scope.</p>}
          </dl>
        </article>

        {/* 2. Category reduction plan */}
        <article className="rounded-2xl border border-slate-200 bg-white p-4" aria-label="Category reduction plan">
          <CardTitle icon={<Scissors size={16} />} tone="text-violet-700">{r ? `Cut ${r.category}` : 'Reduction plan'}</CardTitle>
          {r ? (
            <>
              <p className="text-xs text-slate-500">₹{r.spent.toLocaleString('en-IN')}/month now → target <b className="text-slate-700">₹{r.target.toLocaleString('en-IN')}</b> (save {inr(r.cut)})</p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm text-slate-700">
                {r.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
            </>
          ) : <p className="mt-2 text-sm text-slate-500">No {category ?? ''} spending in this period. Nothing to cut.</p>}
        </article>

        {/* 3. Budget & savings goal plan */}
        <article className="rounded-2xl border border-slate-200 bg-white p-4" aria-label="Savings goal plan">
          <CardTitle icon={<PiggyBank size={16} />} tone="text-emerald-700">Save {inr(plan.recommended)} this month</CardTitle>
          <p className="text-xs text-slate-500">
            Income {inr(plan.income)} − expense {inr(plan.expense)} = {plan.surplus >= 0 ? 'surplus' : 'deficit'} {inr(Math.abs(plan.surplus))}.
            {' '}Plan: 50% of the surplus{r ? ` + the ${inr(r.cut)} ${r.category} cut` : ''}.
          </p>
          {plan.goals.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No active savings goals. Create one in Goals to get a plan.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {plan.goals.map((g) => (
                <li key={g.goalId} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2">
                  <GoalIcon icon={g.icon} color={g.color} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{g.name}</div>
                    <div className="text-[11px] text-slate-500">{formatMoney(g.remaining, g.currency)} left · {inr(g.neededPerMonth)}/mo for {g.monthsLeft} mo</div>
                  </div>
                  {done[g.goalId] ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1.5 text-xs font-semibold text-emerald-700"><Check size={12} /> Added {formatMoney(done[g.goalId], g.currency)}</span>
                  ) : (
                  <button onClick={() => addToGoal(g.goalId, g.suggested, g.name, g.currency)} disabled={paying !== null}
                    className="btn shrink-0 bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60" aria-label={`Add ${formatMoney(g.suggested, g.currency)} to ${g.name}`}>
                    {paying === g.goalId ? <RefreshCw size={12} className="animate-spin" /> : <Check size={12} />} Add {formatMoney(g.suggested, g.currency)}
                  </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </section>
  );
}

const CardTitle = ({ icon, tone, children }: { icon: React.ReactNode; tone: string; children: React.ReactNode }) => (
  <h3 className={`flex items-center gap-1.5 text-sm font-semibold ${tone}`}>{icon}{children}</h3>
);
const Row = ({ k, val }: { k: string; val: React.ReactNode }) => (
  <div className="flex justify-between gap-2"><dt>{k}</dt><dd className="font-medium text-slate-800">{val}</dd></div>
);
