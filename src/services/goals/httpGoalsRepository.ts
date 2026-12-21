import { apiFetch } from '../apiClient';
import type { GoalInput, GoalList, GoalPatch, GoalStatus, SavingsGoal } from '../../types/goal';
import type { GoalsRepository } from './goalsRepository';

/** Talks to the FastAPI backend (`/api/goals`) through `apiFetch`, which handles the bearer token and refresh. */
export class HttpGoalsRepository implements GoalsRepository {
  readonly kind = 'api' as const;

  private request<T>(method: string, path: string, body?: unknown): Promise<T> {
    return apiFetch<T>(method, path, body);
  }

  list(status?: GoalStatus) { return this.request<GoalList>('GET', `/api/goals${status ? `?status=${status}` : ''}`); }
  get(id: string) { return this.request<SavingsGoal>('GET', `/api/goals/${encodeURIComponent(id)}`); }
  create(input: GoalInput) { return this.request<SavingsGoal>('POST', '/api/goals', input); }
  update(id: string, patch: GoalPatch) { return this.request<SavingsGoal>('PUT', `/api/goals/${encodeURIComponent(id)}`, patch); }
  setStatus(id: string, status: GoalStatus) { return this.request<SavingsGoal>('PATCH', `/api/goals/${encodeURIComponent(id)}/status`, { status }); }
  contribute(id: string, amount: string) { return this.request<SavingsGoal>('POST', `/api/goals/${encodeURIComponent(id)}/contributions`, { amount }); }
  remove(id: string) { return this.request<void>('DELETE', `/api/goals/${encodeURIComponent(id)}`); }
}
