import { ArrowDownCircle, ArrowUpCircle, Wallet } from 'lucide-react';
import { useBalances, useMonthlyStats } from '../hooks/useWalletStats';
import { inr, monthLabel } from '../utils/format';

/** Home summary: income, expense and balance for the month picked in the calendar. */
export function BalanceSummary() {
  const { curInc, curExp, curKey } = useMonthlyStats();
  const { total } = useBalances();
  const balance = curInc - curExp;

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label={`Summary for ${monthLabel(curKey)}`}>
      <div className="card relative overflow-hidden bg-gradient-to-br from-violet-600 via-fuchsia-500 to-orange-400 p-4 text-white sm:order-3">
        <div className="flex items-center gap-2 text-sm text-white/85"><Wallet size={16} />Balance · {monthLabel(curKey)}</div>
        <div className="mt-1 text-2xl font-bold sm:text-3xl">{balance < 0 ? '−' : ''}{inr(Math.abs(balance))}</div>
        <div className="mt-1 text-xs text-white/80">Overall wallet balance {inr(total)}</div>
      </div>
      <div className="card p-4 sm:order-1">
        <div className="flex items-center gap-2 text-sm text-slate-500"><ArrowUpCircle size={16} className="text-emerald-600" />Income</div>
        <div className="mt-1 text-2xl font-bold text-emerald-600 sm:text-3xl">{inr(curInc)}</div>
        <div className="mt-1 text-xs text-slate-500">Received this month</div>
      </div>
      <div className="card p-4 sm:order-2">
        <div className="flex items-center gap-2 text-sm text-slate-500"><ArrowDownCircle size={16} className="text-rose-600" />Expense</div>
        <div className="mt-1 text-2xl font-bold text-rose-600 sm:text-3xl">{inr(curExp)}</div>
        <div className="mt-1 text-xs text-slate-500">{curInc > 0 ? `${Math.round((curExp / curInc) * 100)}% of income spent` : 'Spent this month'}</div>
      </div>
    </section>
  );
}
