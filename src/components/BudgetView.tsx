import { useState } from 'react';
import { PiggyBank, Plus, Trash2 } from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../constants/categories';
import { useWalletStore } from '../store/useWalletStore';
import { inr, monthKey } from '../utils/format';
import { EmptyPrompt } from './EmptyPrompt';

export function BudgetView() {
  const { budgets, addBudget, deleteBudget, transactions, selectedDate } = useWalletStore();
  const [form, setForm] = useState({ name: '', category: 'Food', limit: '' });
  const [show, setShow] = useState(false);

  const spent = (cat: string) =>
    transactions.filter((t) => t.type === 'expense' && t.category === cat && monthKey(t.date) === monthKey(selectedDate)).reduce((a, t) => a + t.amount, 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = Number(form.limit);
    if (!limit) return;
    addBudget({ name: form.name || `${form.category} budget`, category: form.category, limit });
    setForm({ name: '', category: 'Food', limit: '' }); setShow(false);
  };

  return (
    <div className="space-y-4">
      {budgets.length === 0 && !show ? (
        <EmptyPrompt icon={<PiggyBank size={36} />} title="Let's bake your budget!" text="Create your first budget and stay on track with your money" cta="Create budget" onClick={() => setShow(true)} />
      ) : (
        <div className="flex justify-between"><h2 className="text-lg font-semibold">Budgets</h2><button className="btn bg-violet-600 text-white" onClick={() => setShow((s) => !s)}><Plus size={16} />New</button></div>
      )}
      {show && (
        <form onSubmit={submit} className="card grid gap-3 p-4 sm:grid-cols-4">
          <input className="input" placeholder="Purpose (e.g. Eating out)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {EXPENSE_CATEGORIES.map((c) => <option key={c.name}>{c.name}</option>)}
          </select>
          <input className="input" inputMode="decimal" placeholder="Monthly limit ₹" value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value.replace(/[^\d.]/g, '') })} />
          <button className="btn bg-violet-600 text-white">Save budget</button>
        </form>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {budgets.map((b) => {
          const s = spent(b.category), pct = Math.min(100, (s / b.limit) * 100);
          const tone = pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-400' : 'bg-violet-500';
          return (
            <div key={b.id} className="card p-4">
              <div className="flex items-start justify-between">
                <div><div className="font-medium">{b.name}</div><div className="text-xs text-slate-500">{b.category}</div></div>
                <button onClick={() => deleteBudget(b.id)} className="text-slate-500 hover:text-rose-600" aria-label="Delete budget"><Trash2 size={14} /></button>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${tone} transition-all`} style={{ width: `${pct}%` }} /></div>
              <div className="mt-1.5 flex justify-between text-xs text-slate-500"><span>{inr(s)} spent</span><span>{inr(Math.max(0, b.limit - s))} left of {inr(b.limit)}</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
