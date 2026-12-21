import { useAuthStore } from '../store/useAuthStore';
import { demoBudgets, demoTransactions, useWalletStore } from '../store/useWalletStore';
import { useGoalsStore } from '../store/useGoalsStore';
import { useGoalsNav } from '../store/useGoalsNav';
import { goalsRepository } from './goals';
import { DEMO_EMAIL, type AuthUser } from '../types/auth';
import type { Budget, Transaction } from '../types';
import { toISODate } from '../utils/format';

/**
 * Keeps each user's data separate. Whenever the signed-in user changes:
 * - clears cached goals and closes goal screens;
 * - points the wallet store at that user's own storage key and loads it;
 * - on an account's first sign-in on this device: the demo account gets sample data, and the first
 *   real account inherits the data this device saved before accounts existed (copied, never deleted).
 */
const LEGACY_WALLET = 'walletai-store';
const LEGACY_GOALS = 'walletai-goals-v1';
const LEGACY_CLAIMED = 'walletai-legacy-claimed';

let current: string | null | undefined;

function claimLegacy(userId: string): { transactions: Transaction[]; budgets: Budget[] } | null {
  if (localStorage.getItem(LEGACY_CLAIMED)) return null;
  const raw = localStorage.getItem(LEGACY_WALLET);
  const goals = localStorage.getItem(LEGACY_GOALS);
  if (!raw && !goals) return null;
  localStorage.setItem(LEGACY_CLAIMED, userId);
  if (goals && goalsRepository.kind === 'local') localStorage.setItem(`${LEGACY_GOALS}:${userId}`, goals);
  try {
    const state = raw ? (JSON.parse(raw) as { state?: { transactions?: Transaction[]; budgets?: Budget[] } }).state : undefined;
    return { transactions: state?.transactions ?? [], budgets: state?.budgets ?? [] };
  } catch {
    return null;
  }
}

async function seedDemoGoals() {
  if (goalsRepository.kind !== 'local' || (await goalsRepository.list()).items.length) return; // the API seeds its own
  const month = (m: number) => { const d = new Date(); d.setMonth(d.getMonth() + m, 1); return toISODate(d); };
  for (const [name, target, saved, m, color, icon] of [
    ['Goa Holiday', '60000', '18000', 5, '#f97316', 'palmtree'],
    ['Emergency Fund', '150000', '90000', 10, '#ef4444', 'shield'],
    ['New Laptop', '80000', '80000', 2, '#6366f1', 'laptop'],
  ] as const) {
    await goalsRepository.create({ name, target_amount: target, saved_amount: saved, currency: 'INR', target_date: month(m), color, icon, note: null });
  }
  void useGoalsStore.getState().load();
}

async function apply(user: AuthUser | null) {
  const id = user?.id ?? null;
  if (id === current) return;
  current = id;

  useGoalsStore.setState({ goals: [], counts: { ACTIVE: 0, PAUSED: 0, REACHED: 0 }, status: 'idle', error: null });
  useGoalsNav.getState().reset([]);
  useGoalsNav.getState().setDraft(null);

  const name = `walletai-store:${id ?? 'none'}`;
  useWalletStore.persist.setOptions({ name });
  const fresh = { selectedDate: toISODate(new Date()), search: '' };
  if (!id) return useWalletStore.setState({ transactions: [], budgets: [], ...fresh });
  if (localStorage.getItem(name)) {
    await useWalletStore.persist.rehydrate();
    return;
  }
  const isDemo = user?.email === DEMO_EMAIL;
  const legacy = isDemo ? null : claimLegacy(id);
  useWalletStore.setState({
    transactions: legacy?.transactions ?? (isDemo ? demoTransactions() : []),
    budgets: legacy?.budgets ?? (isDemo ? demoBudgets() : []),
    ...fresh,
  });
  if (isDemo) await seedDemoGoals();
}

export function startSessionData() {
  void apply(useAuthStore.getState().user);
  useAuthStore.subscribe((s) => { void apply(s.user); });
}
