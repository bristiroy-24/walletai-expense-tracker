import { useState } from 'react';
import { Banknote, CreditCard, Pencil, Trash2 } from 'lucide-react';
import { useFilteredTransactions } from '../hooks/useWalletStats';
import { useWalletStore } from '../store/useWalletStore';
import { useToast } from '../store/useToast';
import { getCategory } from '../constants/categories';
import { inr } from '../utils/format';
import type { PaymentMethod, Transaction, TransactionType } from '../types';

type TypeFilter = 'all' | TransactionType;
type MethodFilter = 'all' | PaymentMethod;

/** Records for the month (or search results), filterable by type and payment mode; tap to edit. */
export function TransactionList({ onEdit }: { onEdit: (t: Transaction) => void }) {
  const all = useFilteredTransactions();
  const search = useWalletStore((s) => s.search);
  const remove = useWalletStore((s) => s.deleteTransaction);
  const toast = useToast((s) => s.show);
  const [type, setType] = useState<TypeFilter>('all');
  const [method, setMethod] = useState<MethodFilter>('all');
  const items = all.filter((t) => (type === 'all' || t.type === type) && (method === 'all' || t.method === method));

  const del = (t: Transaction) => {
    remove(t.id);
    toast(`Deleted “${t.title}”`);
  };

  return (
    <section className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-semibold text-slate-700">{search ? `Results for “${search}” (${items.length})` : 'Records this month'}</h3>
        <Chips label="Type" value={type} onChange={setType} options={[['all', 'All'], ['expense', 'Expense'], ['income', 'Income']]} />
        <Chips label="Payment mode" value={method} onChange={setMethod} options={[['all', 'Any'], ['cash', 'Cash'], ['card', 'Card']]} />
      </div>
      {items.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">{all.length ? 'No records match these filters.' : 'Nothing here yet — tap “+” to add your first record.'}</p> : (
        <ul className="divide-y divide-slate-200">
          {items.map((t) => {
            const c = getCategory(t.category);
            return (
              <li key={t.id} className="group flex items-center gap-3 py-2.5">
                <button onClick={() => onEdit(t)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Edit ${t.title}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg" style={{ background: `${c.color}22` }}>{c.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{t.title}</div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      {t.category}{t.subcategory && ` › ${t.subcategory}`} · {new Date(t.date + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      {t.method === 'cash' ? <Banknote size={12} /> : <CreditCard size={12} />}
                    </div>
                  </div>
                  <span className={`text-sm font-semibold ${t.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>{t.type === 'income' ? '+' : '−'}{inr(t.amount)}</span>
                </button>
                <Pencil size={14} className="hidden text-slate-400 sm:block sm:opacity-0 sm:group-hover:opacity-100" aria-hidden />
                <button onClick={() => del(t)} className="btn p-1.5 text-slate-500 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100" aria-label={`Delete ${t.title}`}><Trash2 size={14} /></button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Chips<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} onClick={() => onChange(v)} aria-pressed={value === v}
          className={`rounded-lg px-2.5 py-1 ${value === v ? 'bg-white font-semibold text-violet-700 shadow-sm' : 'text-slate-500'}`}>{text}</button>
      ))}
    </div>
  );
}
