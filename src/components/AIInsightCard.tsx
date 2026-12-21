import { Bot, TrendingDown, TrendingUp } from 'lucide-react';
import { useMonthlyStats } from '../hooks/useWalletStats';
import { inr } from '../utils/format';

/** Proactive assistant: compares this month vs last and nudges an investment action. */
export function AIInsightCard() {
  const { curExp, prevExp, deltaPct, topCategory, curInc } = useMonthlyStats();
  const more = curExp > prevExp;
  const pct = 20 + Math.min(6, Math.round(Math.abs(deltaPct) / 10)); // 20–26%
  const savingsRate = curInc ? Math.round(((curInc - curExp) / curInc) * 100) : 0;

  return (
    <section className="card relative overflow-hidden p-4 sm:p-5">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-violet-500/20 blur-3xl" />
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-orange-400 p-2 text-white"><Bot size={20} /></div>
        <div className="flex-1">
          <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-violet-600">
            Gemini Insight <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400" />
          </div>
          <p className="text-sm sm:text-base">
            📊 <b>Monthly Insight:</b> You spent{' '}
            <span className={more ? 'font-semibold text-rose-600' : 'font-semibold text-emerald-600'}>{more ? 'more' : 'less'}</span> this month
            {prevExp > 0 && <> ({more ? '+' : ''}{deltaPct.toFixed(1)}% vs last month)</>} — consider investing{' '}
            <b>{pct}% more</b> into your top budget item{topCategory ? <> (<b>{topCategory}</b>)</> : null}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Chip>{more ? <TrendingUp size={12} /> : <TrendingDown size={12} />} This month {inr(curExp)}</Chip>
            <Chip>Last month {inr(prevExp)}</Chip>
            {curInc > 0 && <Chip>Savings rate {savingsRate}%</Chip>}
          </div>
        </div>
      </div>
    </section>
  );
}

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-slate-700">{children}</span>
);
