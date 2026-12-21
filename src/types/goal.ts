/** Savings goal models — mirror the backend's GoalResponse / GoalCreate schemas. */
export type GoalStatus = 'ACTIVE' | 'PAUSED' | 'REACHED';
export const GOAL_STATUSES: GoalStatus[] = ['ACTIVE', 'PAUSED', 'REACHED'];

export interface SavingsGoal {
  id: string;
  name: string;
  /** Decimal strings, e.g. "100000.00" */
  target_amount: string;
  saved_amount: string;
  remaining_amount: string;
  progress_percent: string;
  currency: string;
  /** yyyy-mm-dd */
  target_date: string;
  color: string;
  icon: string;
  note: string | null;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
}

export interface GoalInput {
  name: string;
  target_amount: string;
  saved_amount: string;
  currency: string;
  target_date: string;
  color: string;
  icon: string;
  note: string | null;
}

export type GoalPatch = Partial<GoalInput>;

export interface GoalList {
  items: SavingsGoal[];
  counts: Record<GoalStatus, number>;
}

/** What the category screen hands to the details form (kept while navigating back and forth). */
export interface GoalDraft {
  name: string;
  color: string;
  icon: string;
  categoryKey?: string;
}

/** Consistent error shape returned by the API (and produced by the local repository). */
export interface ApiErrorBody {
  error: { code: string; message: string; details: { field: string; message: string }[] };
}
