import type { GoalInput, GoalList, GoalPatch, GoalStatus, SavingsGoal } from '../../types/goal';
import { GOAL_STATUSES } from '../../types/goal';
import { fromMinor, progressPercent, remainingMinor, toMinor } from '../../utils/money';
import { uid } from '../../utils/format';
import { useAuthStore } from '../../store/useAuthStore';
import { ApiError } from './errors';
import { allowedTransitions, autoStatus, validateGoal } from './goalRules';
import type { GoalsRepository } from './goalsRepository';

/** One list per signed-in user on this device. */
const key = () => `walletai-goals-v1:${useAuthStore.getState().user?.id ?? 'none'}`;
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

type Stored = Omit<SavingsGoal, 'remaining_amount' | 'progress_percent'>;

const withComputed = (g: Stored): SavingsGoal => ({
  ...g,
  remaining_amount: fromMinor(remainingMinor(g.saved_amount, g.target_amount)),
  progress_percent: progressPercent(g.saved_amount, g.target_amount).toFixed(2),
});

const normalise = (v: GoalInput): GoalInput => ({
  ...v,
  name: v.name.trim().replace(/\s+/g, ' '),
  target_amount: fromMinor(toMinor(v.target_amount) ?? 0n),
  saved_amount: fromMinor(toMinor(v.saved_amount || '0') ?? 0n),
  color: v.color.toLowerCase(),
  note: v.note?.trim() || null,
});

function fail(errors: Record<string, string | undefined>): never {
  const details = Object.entries(errors).filter(([, m]) => m).map(([field, message]) => ({ field, message: message! }));
  throw new ApiError(422, 'VALIDATION_ERROR', details[0]?.message ?? 'Invalid goal', details);
}

/**
 * Browser-only implementation with the same contract, validation, status rules and
 * error shapes as the API — used when no backend URL is configured (e.g. the hosted demo).
 */
export class LocalGoalsRepository implements GoalsRepository {
  readonly kind = 'local' as const;

  private read(): Stored[] {
    try { return JSON.parse(localStorage.getItem(key()) ?? '[]') as Stored[]; } catch { return []; }
  }
  private write(goals: Stored[]) {
    try { localStorage.setItem(key(), JSON.stringify(goals)); } catch { /* storage full/blocked */ }
  }
  private find(id: string): [Stored[], number] {
    const all = this.read();
    const i = all.findIndex((g) => g.id === id);
    if (i === -1) throw new ApiError(404, 'NOT_FOUND', 'Goal not found');
    return [all, i];
  }

  async list(status?: GoalStatus): Promise<GoalList> {
    await delay(150);
    const all = this.read();
    const counts = Object.fromEntries(GOAL_STATUSES.map((s) => [s, all.filter((g) => g.status === s).length])) as GoalList['counts'];
    const items = all
      .filter((g) => !status || g.status === status)
      .sort((a, b) => a.target_date.localeCompare(b.target_date) || b.created_at.localeCompare(a.created_at))
      .map(withComputed);
    return { items, counts };
  }

  async get(id: string) { await delay(100); const [all, i] = this.find(id); return withComputed(all[i]); }

  async create(input: GoalInput) {
    await delay();
    const errs = validateGoal(input);
    if (Object.keys(errs).length) fail(errs);
    const v = normalise(input);
    const now = new Date().toISOString();
    const goal: Stored = { ...v, id: uid(), status: autoStatus('ACTIVE', v.saved_amount, v.target_amount), created_at: now, updated_at: now };
    this.write([...this.read(), goal]);
    return withComputed(goal);
  }

  async update(id: string, patch: GoalPatch) {
    await delay();
    const [all, i] = this.find(id);
    const cur = all[i];
    const merged: GoalInput = { ...cur, ...patch, note: patch.note === undefined ? cur.note : patch.note };
    const errs = validateGoal(merged);
    if (Object.keys(errs).length) fail(errs);
    const v = normalise(merged);
    all[i] = { ...cur, ...v, status: autoStatus(cur.status, v.saved_amount, v.target_amount), updated_at: new Date().toISOString() };
    this.write(all);
    return withComputed(all[i]);
  }

  async setStatus(id: string, status: GoalStatus) {
    await delay();
    const [all, i] = this.find(id);
    const g = all[i];
    if (g.status !== status) {
      if (!allowedTransitions(g.status, g.saved_amount, g.target_amount).includes(status)) {
        throw new ApiError(409, 'CONFLICT', status === 'PAUSED' ? 'Only active goals can be paused'
          : 'This goal has already reached its target — raise the target to keep saving');
      }
      all[i] = { ...g, status, updated_at: new Date().toISOString() };
      this.write(all);
    }
    return withComputed(all[i]);
  }

  /** Read-check-write happens synchronously (no await in between), so it is atomic within the tab. */
  async contribute(id: string, amount: string) {
    await delay();
    const add = toMinor(amount);
    if (add === null || add <= 0n) fail({ amount: 'Contribution must be greater than zero' });
    const [all, i] = this.find(id);
    const g = all[i];
    if (g.status !== 'ACTIVE') throw new ApiError(409, 'CONFLICT', 'Only active goals can receive contributions');
    const remaining = remainingMinor(g.saved_amount, g.target_amount);
    if (add! > remaining) fail({ amount: `Contribution exceeds the remaining amount (${fromMinor(remaining)})` });
    const saved = fromMinor((toMinor(g.saved_amount) ?? 0n) + add!);
    all[i] = { ...g, saved_amount: saved, status: autoStatus(g.status, saved, g.target_amount), updated_at: new Date().toISOString() };
    this.write(all);
    return withComputed(all[i]);
  }

  async remove(id: string) {
    await delay();
    const [all, i] = this.find(id);
    all.splice(i, 1);
    this.write(all);
  }
}
