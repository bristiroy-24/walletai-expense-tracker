import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useWalletStore } from '../store/useWalletStore';
import { getCategory } from '../constants/categories';
import { monthKey, monthLabel } from '../utils/format';
import type { Transaction } from '../types';

/** Cash & card balances derived from all transactions (income − expense per method). */
export function useBalances() {
  const transactions = useWalletStore((s) => s.transactions);
  return useMemo(() => {
    const b = { cash: 0, card: 0 };
    for (const t of transactions) b[t.method] += t.type === 'income' ? t.amount : -t.amount;
    return { ...b, total: b.cash + b.card };
  }, [transactions]);
}

const matches = (t: Transaction, q: string) =>
  [t.title, t.category, t.subcategory, t.note].some((f) => f?.toLowerCase().includes(q));

/** Transactions for the selected month, filtered by the global search query. */
export function useFilteredTransactions() {
  const { transactions, selectedDate, search } = useWalletStore(
    useShallow((s) => ({ transactions: s.transactions, selectedDate: s.selectedDate, search: s.search })),
  );
  return useMemo(() => {
    const q = search.trim().toLowerCase();
    // When searching, search across all months; otherwise show the selected month.
    const list = q ? transactions.filter((t) => matches(t, q)) : transactions.filter((t) => monthKey(t.date) === monthKey(selectedDate));
    return [...list].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [transactions, selectedDate, search]);
}

/** Aggregations for charts + AI insight, relative to the selected month. */
export function useMonthlyStats(monthsBack = 6) {
  const { transactions, selectedDate } = useWalletStore(
    useShallow((s) => ({ transactions: s.transactions, selectedDate: s.selectedDate })),
  );

  return useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    const keys = Array.from({ length: monthsBack }, (_, i) => {
      const d = new Date(y, m - 1 - (monthsBack - 1 - i), 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
    const cur = keys[keys.length - 1];
    const prev = keys[keys.length - 2];

    const monthly = keys.map((k) => {
      const rows = transactions.filter((t) => monthKey(t.date) === k);
      const sum = (type: Transaction['type']) => rows.filter((t) => t.type === type).reduce((a, t) => a + t.amount, 0);
      return { key: k, month: monthLabel(k), expense: sum('expense'), income: sum('income') };
    });

    const byCategory = (k: string) => {
      const map = new Map<string, number>();
      transactions
        .filter((t) => t.type === 'expense' && monthKey(t.date) === k)
        .forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + t.amount));
      return map;
    };
    const curMap = byCategory(cur);
    const prevMap = byCategory(prev);

    const pie = [...curMap.entries()]
      .map(([name, value]) => ({ name, value, color: getCategory(name).color }))
      .sort((a, b) => b.value - a.value);

    const comparison = [...new Set([...curMap.keys(), ...prevMap.keys()])]
      .map((name) => ({ name, current: curMap.get(name) ?? 0, previous: prevMap.get(name) ?? 0 }))
      .sort((a, b) => b.current + b.previous - (a.current + a.previous))
      .slice(0, 8);

    const curExp = monthly[monthly.length - 1].expense;
    const prevExp = monthly[monthly.length - 2].expense;
    const curInc = monthly[monthly.length - 1].income;
    const deltaPct = prevExp ? ((curExp - prevExp) / prevExp) * 100 : 0;

    return { monthly, pie, comparison, curExp, prevExp, curInc, deltaPct, topCategory: pie[0]?.name, curKey: cur };
  }, [transactions, selectedDate, monthsBack]);
}
