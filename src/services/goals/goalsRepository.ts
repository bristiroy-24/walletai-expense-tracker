import type { GoalInput, GoalList, GoalPatch, GoalStatus, SavingsGoal } from '../../types/goal';

/**
 * Port for goal persistence (Dependency Inversion): UI and store depend on this interface,
 * never on fetch or localStorage directly.
 */
export interface GoalsRepository {
  readonly kind: 'api' | 'local';
  list(status?: GoalStatus): Promise<GoalList>;
  get(id: string): Promise<SavingsGoal>;
  create(input: GoalInput): Promise<SavingsGoal>;
  update(id: string, patch: GoalPatch): Promise<SavingsGoal>;
  setStatus(id: string, status: GoalStatus): Promise<SavingsGoal>;
  /** Atomically add money to an ACTIVE goal (server applies it under a row lock). */
  contribute(id: string, amount: string): Promise<SavingsGoal>;
  remove(id: string): Promise<void>;
}
