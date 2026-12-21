/**
 * Validation + status rules shared by the form and the offline repository.
 * They mirror backend/app/services/goal_service.py and backend/app/schemas/goal.py so
 * users see the same messages whether or not the API is connected.
 */
import { SUPPORTED_CURRENCIES } from '../../config/app';
import type { GoalInput, GoalStatus } from '../../types/goal';
import { toMinor } from '../../utils/money';

export type FieldErrors = Partial<Record<keyof GoalInput, string>>;

const isValidDate = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

export function validateGoal(v: GoalInput): FieldErrors {
  const e: FieldErrors = {};
  const name = v.name.trim();
  if (!name) e.name = 'Goal name is required';
  else if (name.length > 80) e.name = 'Goal name must be 80 characters or fewer';

  const target = toMinor(v.target_amount);
  if (v.target_amount.trim() === '') e.target_amount = 'Enter a target amount';
  else if (target === null) e.target_amount = 'Enter a valid amount (max 2 decimals)';
  else if (target <= 0n) e.target_amount = 'Target amount must be greater than zero';

  const savedRaw = v.saved_amount.trim() === '' ? '0' : v.saved_amount;
  if (/^\s*-/.test(savedRaw)) e.saved_amount = 'Saved amount cannot be negative';
  else {
    const saved = toMinor(savedRaw);
    if (saved === null) e.saved_amount = 'Enter a valid amount (max 2 decimals)';
    else if (target !== null && target > 0n && saved > target) e.saved_amount = 'Saved amount cannot exceed the target amount';
  }

  if (!v.target_date) e.target_date = 'Pick the date you want to reach this goal';
  else if (!isValidDate(v.target_date)) e.target_date = 'Enter a valid date';

  if (!(SUPPORTED_CURRENCIES as readonly string[]).includes(v.currency)) e.currency = 'Choose a supported currency';
  if (!/^#[0-9a-fA-F]{6}$/.test(v.color)) e.color = 'Choose a colour';
  if (v.note && v.note.length > 1000) e.note = 'Note must be 1000 characters or fewer';
  return e;
}

/** Same automatic transitions as the backend's `_auto_status`. */
export function autoStatus(status: GoalStatus, saved: string, target: string): GoalStatus {
  const reached = (toMinor(saved) ?? 0n) >= (toMinor(target) ?? 1n);
  if (status === 'ACTIVE' && reached) return 'REACHED';
  if (status === 'REACHED' && !reached) return 'ACTIVE';
  return status;
}

/** Which manual status changes are allowed from the current state. */
export function allowedTransitions(status: GoalStatus, saved: string, target: string): GoalStatus[] {
  const reached = (toMinor(saved) ?? 0n) >= (toMinor(target) ?? 1n);
  const out: GoalStatus[] = [];
  if (status === 'ACTIVE') out.push('PAUSED', 'REACHED');
  if (status === 'PAUSED') { if (!reached) out.push('ACTIVE'); out.push('REACHED'); }
  if (status === 'REACHED' && !reached) out.push('ACTIVE');
  return out;
}
