import { useState } from 'react';
import { Banknote, CreditCard, X, ListPlus } from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, getCategory } from '../constants/categories';
import { inr } from '../utils/format';
import { useWalletStore } from '../store/useWalletStore';
import { BillScanner } from './BillScanner';
import type { Transaction, NewTransaction, ParsedExpense, PaymentMethod, ReceiptScan, TransactionType } from '../types';
import { toISODate } from '../utils/format';

interface Props { initialType: TransactionType; onDone: () => void; /** When set, the form edits this record instead of adding one */ editing?: Transaction }

type FormState = Omit<NewTransaction, 'amount'> & { amount: string };

/** Expense / Income entry with bill OCR that splits a receipt into categorised items. */
export function EntryForm({ initialType, onDone, editing }: Props) {
  const addTransaction = useWalletStore((s) => s.addTransaction);
  const updateTransaction = useWalletStore((s) => s.updateTransaction);
  const selectedDate = useWalletStore((s) => s.selectedDate);
  const [form, setForm] = useState<FormState>(editing ? { type: editing.type, amount: String(editing.amount), title: editing.title, category: editing.category, subcategory: editing.subcategory, method: editing.method, date: editing.date, note: editing.note ?? '' } : {
    type: initialType, amount: '', title: '', category: '', method: initialType === 'income' ? 'card' : 'cash', date: selectedDate || toISODate(new Date()), note: '',
  });
  const [bill, setBill] = useState<ReceiptScan | null>(null);
  const [error, setError] = useState('');
  /** When the bill contains several items we preview them here instead of filling the form. */
  const [batch, setBatch] = useState<ParsedExpense[]>([]);

  const applyParsed = (p: ParsedExpense) => {
    setForm((f) => ({
      ...f,
      type: p.type ?? f.type,
      amount: p.amount != null ? String(p.amount) : f.amount,
      title: p.title ?? f.title,
      category: p.category ?? f.category,
      subcategory: p.subcategory,
      method: p.method ?? f.method,
      date: p.date ?? f.date,
      note: p.note ?? f.note,
    }));
  };
  /** Route a scanned bill: many items → batch preview; one item / only a total → fill the form. */
  const onScan = (scan: ReceiptScan | null) => {
    setBill(scan); setError('');
    if (!scan) return setBatch([]);
    const items = scan.items.filter((p) => p.amount);
    if (items.length > 1) return setBatch(items);
    setBatch([]);
    const single = items[0] ?? (scan.total ? { amount: scan.total, category: scan.category, title: scan.merchant, confidence: 0.6, source: 'ocr' as const } : undefined);
    if (single) applyParsed({ ...single, type: 'expense', method: scan.method, date: scan.date, note: scan.merchant, title: scan.merchant ?? single.title });
  };

  /** Log the whole bill as one expense (its printed total) instead of item by item. */
  const useTotal = () => {
    if (!bill) return;
    setBatch([]);
    applyParsed({ type: 'expense', amount: bill.total ?? batch.reduce((a, p) => a + (p.amount ?? 0), 0), category: bill.category, title: bill.merchant ?? 'Bill',
      method: bill.method, date: bill.date, note: `${bill.merchant ?? 'Bill'} (${bill.items.length} items)`, confidence: 0.8, source: 'ocr' });
  };

  const updateBatch = (i: number, patch: Partial<ParsedExpense>) => setBatch((b) => b.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const addAll = () => {
    const missing = batch.findIndex((p) => !p.category);
    if (missing !== -1) return setError(`Pick a category for item ${missing + 1}`);
    batch.forEach((p) =>
      addTransaction({
        type: p.type ?? 'expense', amount: p.amount ?? 0, category: p.category!, subcategory: p.subcategory,
        title: p.title ?? p.subcategory ?? p.category!, method: p.method ?? form.method, date: p.date ?? form.date, note: p.note,
      }),
    );
    onDone();
  };

  /** Income keeps it minimal: category + amount (date = selected day, received by card). */
  const isIncome = form.type === 'income';
  const cats = form.type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const children = cats.find((c) => c.name === form.category)?.children;
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount <= 0) return setError('Enter a valid amount');
    if (!form.category) return setError('Pick a category');
    const record = { ...form, amount, title: form.title.trim() || form.subcategory || form.category };
    if (editing) updateTransaction(editing.id, record); else addTransaction(record);
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* Type toggle */}
      <div hidden={!!editing} className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(['expense', 'income'] as const).map((t) => (
          <button type="button" key={t} onClick={() => setForm((f) => ({ ...f, type: t, category: '', subcategory: undefined, method: t === 'income' ? 'card' : 'cash', date: selectedDate || f.date, title: '' }))}
            className={`btn capitalize ${form.type === t ? (t === 'expense' ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-slate-950') : 'text-slate-500'}`}>
            {t}
          </button>
        ))}
      </div>

      {/* Smart input: bill OCR */}
      {form.type === 'expense' && !editing && <BillScanner onResult={onScan} />}

      {batch.length > 1 && (
        <div className="rounded-xl border border-violet-300 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-violet-700"><ListPlus size={16} />Found {batch.length} items on the bill</span>
            <span className="text-xs text-slate-500">Items {inr(batch.reduce((a, p) => a + (p.amount ?? 0), 0))}{bill?.total != null && <> · Bill {inr(bill.total)}</>}</span>
          </div>
          <ul className="space-y-2">
            {batch.map((p, i) => {
              const list = p.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
              return (
                <li key={i} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-base" style={{ background: `${getCategory(p.category ?? '').color}22` }}>{p.category ? getCategory(p.category).emoji : '❔'}</span>
                  <span className="hidden w-32 truncate text-xs font-medium text-slate-700 sm:block" title={p.title}>{p.title}</span>
                  <select aria-label={`Category for item ${i + 1}`} className={`input !w-auto min-w-0 flex-1 py-1.5 ${p.category ? '' : '!border-rose-400'}`} value={p.category ?? ''}
                    onChange={(e) => updateBatch(i, { category: e.target.value, subcategory: undefined })}>
                    <option value="" disabled>Choose…</option>
                    {list.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                  {p.subcategory && <span className="hidden rounded-full bg-violet-100 px-2 py-0.5 text-[11px] text-violet-700 sm:inline">{p.subcategory}</span>}
                  <input aria-label={`Amount for item ${i + 1}`} className="input !w-24 shrink-0 py-1.5 text-right font-semibold" inputMode="decimal" value={p.amount ?? ''}
                    onChange={(e) => updateBatch(i, { amount: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} />
                  <span className={`w-14 text-center text-[11px] font-medium ${p.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>{p.type}</span>
                  <button type="button" onClick={() => setBatch((b) => b.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-600" aria-label={`Remove item ${i + 1}`}><X size={16} /></button>
                </li>
              );
            })}
          </ul>
          {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
          <button type="button" onClick={addAll} className="btn mt-3 w-full bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-400 py-2.5 font-semibold text-white">
            Add all {batch.length} entries
          </button>
          <p className="mt-1.5 text-center text-[11px] text-slate-500">Uses {bill?.method ?? form.method} · <button type="button" onClick={useTotal} className="font-medium text-violet-700 underline-offset-2 hover:underline">or add the whole bill as one expense</button></p>
        </div>
      )}

      <div className={`grid gap-3 ${isIncome ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <Field label="Amount (₹)"><input className="input text-lg font-semibold" inputMode="decimal" value={form.amount} onChange={(e) => set('amount', e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" autoFocus /></Field>
        {!isIncome && <Field label="Date"><input type="date" className="input" value={form.date} onChange={(e) => set('date', e.target.value)} /></Field>}
      </div>

      {!isIncome && <Field label="Title"><input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="What was it?" /></Field>}

      <Field label="Category">
        <div className="grid max-h-44 grid-cols-4 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-5">
          {cats.map((c) => (
            <button type="button" key={c.name} onClick={() => setForm((f) => ({ ...f, category: c.name, subcategory: undefined }))}
              className={`flex flex-col items-center gap-0.5 rounded-xl border p-2 text-[11px] transition ${form.category === c.name ? 'border-violet-500 bg-violet-500/10' : 'border-slate-200 hover:border-slate-400'}`}>
              <span className="text-lg">{c.emoji}</span><span className="truncate">{c.name}</span>
            </button>
          ))}
        </div>
      </Field>

      {children && (
        <Field label={`${form.category} items`}>
          <div className="flex flex-wrap gap-2">
            {children.map((s) => (
              <button type="button" key={s} onClick={() => set('subcategory', form.subcategory === s ? undefined : s)}
                className={`rounded-full border px-3 py-1 text-xs ${form.subcategory === s ? 'border-violet-500 bg-violet-500/15 text-violet-700' : 'border-slate-300'}`}>{s}</button>
            ))}
          </div>
        </Field>
      )}

      {!isIncome && (
      <Field label="Payment method">
        <div className="grid grid-cols-2 gap-2">
          {([['cash', Banknote], ['card', CreditCard]] as [PaymentMethod, typeof Banknote][]).map(([m, Icon]) => (
            <button type="button" key={m} onClick={() => set('method', m)}
              className={`btn border capitalize ${form.method === m ? 'border-violet-500 bg-violet-500/10 text-violet-700' : 'border-slate-300'}`}><Icon size={16} />{m}</button>
          ))}
        </div>
      </Field>
      )}


      {error && <p className="text-sm text-rose-600">{error}</p>}
      <button type="submit" className={`btn w-full py-3 font-semibold ${form.type === 'expense' ? 'bg-rose-500 hover:bg-rose-400' : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'}`}>
        {editing ? 'Update' : 'Save'} {form.type}
      </button>
    </form>
  );
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><div className="mb-1 text-xs font-medium text-slate-500">{label}</div>{children}</div>
);
