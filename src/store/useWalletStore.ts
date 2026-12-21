import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Budget, NewTransaction, Transaction } from '../types';
import { toISODate, uid } from '../utils/format';

/**
 * Single source of truth for wallet data.
 * Actions are deliberately thin & synchronous so they can later be swapped for
 * optimistic updates backed by a REST/GraphQL repository without touching UI code.
 */
interface WalletState {
  transactions: Transaction[];
  budgets: Budget[];
  /** Currently inspected date (yyyy-mm-dd) — drives month filtering */
  selectedDate: string;
  search: string;

  addTransaction: (t: NewTransaction) => void;
  updateTransaction: (id: string, patch: NewTransaction) => void;
  deleteTransaction: (id: string) => void;
  addBudget: (b: Omit<Budget, 'id'>) => void;
  deleteBudget: (id: string) => void;
  setSelectedDate: (d: string) => void;
  setSearch: (q: string) => void;
}

/** Demo data across the last 3 months — used for the demo account. */
export const demoTransactions = (): Transaction[] => {
  const now = new Date();
  const rows: [number, number, NewTransaction['type'], string, number, NewTransaction['method'], string?][] = [
    [0, 1, 'income', 'Salary', 65000, 'card'],
    [0, 1, 'income', 'Others', 15000, 'cash'],
    [1, 2, 'income', 'Part-Time Job', 6000, 'cash'],
    [0, 3, 'expense', 'Food', 450, 'cash'],
    [0, 4, 'expense', 'Housing', 2200, 'card', 'Groceries'],
    [0, 5, 'expense', 'Entertainment', 649, 'card'],
    [0, 6, 'expense', 'Transportation', 300, 'cash'],
    [1, 1, 'income', 'Salary', 65000, 'card'],
    [1, 6, 'expense', 'Shopping', 3200, 'card'],
    [1, 10, 'expense', 'Food', 1800, 'cash'],
    [1, 14, 'expense', 'Housing', 1500, 'cash', 'Vegetables'],
    [1, 20, 'expense', 'Travel', 5400, 'card'],
    [1, 22, 'income', 'Bonus', 8000, 'card'],
    [2, 1, 'income', 'Salary', 62000, 'card'],
    [2, 8, 'expense', 'Electronics', 7999, 'card'],
    [2, 12, 'expense', 'Food', 2100, 'cash'],
    [2, 18, 'expense', 'Health', 900, 'cash'],
    [2, 25, 'expense', 'Phone', 599, 'card'],
  ];
  return rows.map(([mAgo, day, type, category, amount, method, subcategory]) => {
    const d = new Date(now.getFullYear(), now.getMonth() - mAgo, Math.min(day, now.getDate() || 1));
    return {
      id: uid(), type, category, subcategory, amount, method,
      title: subcategory ?? category, date: toISODate(d), createdAt: d.getTime(),
    };
  });
};

export const useWalletStore = create<WalletState>()(
  persist(
    (set) => ({
      transactions: [],
      budgets: [],
      selectedDate: toISODate(new Date()),
      search: '',

      addTransaction: (t) =>
        set((s) => ({ transactions: [{ ...t, id: uid(), createdAt: Date.now() }, ...s.transactions] })),
      updateTransaction: (id, patch) =>
        set((s) => ({ transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...patch, id, createdAt: t.createdAt } : t)) })),
      deleteTransaction: (id) => set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) })),
      addBudget: (b) => set((s) => ({ budgets: [...s.budgets, { ...b, id: uid() }] })),
      deleteBudget: (id) => set((s) => ({ budgets: s.budgets.filter((b) => b.id !== id) })),
      setSelectedDate: (selectedDate) => set({ selectedDate }),
      setSearch: (search) => set({ search }),
    }),
    {
      // One store per signed-in user: the session layer switches this to `walletai-store:<userId>`.
      name: 'walletai-store:none',
      skipHydration: true,
      version: 1,
      // Never write while nobody is signed in, so a signed-out reset can't overwrite anyone's data.
      storage: createJSONStorage(() => ({
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => { if (!k.endsWith(':none')) localStorage.setItem(k, v); },
        removeItem: (k) => localStorage.removeItem(k),
      })),
      // UI-only state (search) is not persisted. Savings goals live in their own repository (API / walletai-goals-v1).
      partialize: ({ transactions, budgets, selectedDate }) => ({ transactions, budgets, selectedDate }),
    },
  ),
);

export const demoBudgets = (): Budget[] => [
  { id: uid(), name: 'Eating out', category: 'Food', limit: 3000 },
  { id: uid(), name: 'Shopping', category: 'Shopping', limit: 5000 },
];
