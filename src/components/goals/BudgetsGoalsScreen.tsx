import { useState } from 'react';
import { Banknote, CreditCard, PiggyBank, Plus } from 'lucide-react';
import { useBalances } from '../../hooks/useWalletStats';
import { useWalletStore } from '../../store/useWalletStore';
import { inr } from '../../utils/format';
import { GoalsPreviewCard } from './GoalsPreviewCard';

type Tab = 'accounts' | 'budgets';

/** Screen 1: green header with Accounts / Budgets & Goals tabs. */
export function BudgetsGoalsScreen({ onOpenBudgets }: { onOpenBudgets: () => void }) {
  const [tab, setTab] = useState<Tab>('budgets');
  const { cash, card, total } = useBalances();
  const budgets = useWalletStore((s) => s.budgets);

  return (
    <div className="-mx-4 -mt-5 min-h-[70vh] bg-slate-100 sm:mx-0 sm:mt-0 sm:overflow-hidden sm:rounded-2xl">
      <div className="bg-green-600 text-white shadow-md">
        <div className="px-4 pt-4 text-lg font-semibold">Budgets &amp; Goals</div>
        <div className="mt-2 grid grid-cols-2" role="tablist">
          {([['accounts', 'Accounts'], ['budgets', 'Budgets & Goals']] as [Tab, string][]).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={`border-b-[3px] py-3 text-sm font-semibold uppercase tracking-wide transition ${tab === id ? 'border-white text-white' : 'border-transparent text-white/70 hover:text-white'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 p-4">
        {tab === 'accounts' ? (
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">Accounts</h2>
            <p className="text-sm text-slate-500">Total balance {inr(total)}</p>
            <ul className="mt-3 divide-y divide-slate-100">
              {[{ name: 'Cash', value: cash, Icon: Banknote, color: '#f59e0b' }, { name: 'Card', value: card, Icon: CreditCard, color: '#3b82f6' }].map(({ name, value, Icon, color }) => (
                <li key={name} className="flex items-center gap-3 py-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full text-white" style={{ background: color }}><Icon size={22} /></span>
                  <span className="flex-1 font-medium">{name}</span>
                  <span className={`font-semibold ${value < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{inr(value)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <section className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-green-50 text-green-600"><PiggyBank size={26} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-slate-900">Budgets</h2>
                <p className="text-sm text-slate-500">{budgets.length ? `${budgets.length} budget${budgets.length > 1 ? 's' : ''} set for this month` : 'Create a budget and stay on track with your money'}</p>
              </div>
              <button onClick={onOpenBudgets} className="flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                <Plus size={16} />{budgets.length ? 'Manage' : 'Create'}
              </button>
            </section>
            <GoalsPreviewCard />
          </>
        )}
      </div>
    </div>
  );
}
