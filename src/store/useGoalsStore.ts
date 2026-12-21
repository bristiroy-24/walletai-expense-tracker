import { create } from 'zustand';
import { goalsRepository } from '../services/goals';
import type { GoalInput, GoalPatch, GoalStatus, SavingsGoal } from '../types/goal';

/**
 * Server-state cache for savings goals. The repository (API or local) is the source of truth;
 * every mutation updates this cache from the server's response, so all screens
 * (Home preview, Goals tabs, details) refresh together.
 */
interface GoalsState {
  goals: SavingsGoal[];
  counts: Record<GoalStatus, number>;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  load: () => Promise<void>;
  create: (input: GoalInput) => Promise<SavingsGoal>;
  update: (id: string, patch: GoalPatch) => Promise<SavingsGoal>;
  setStatus: (id: string, status: GoalStatus) => Promise<SavingsGoal>;
  contribute: (id: string, amount: string) => Promise<SavingsGoal>;
  remove: (id: string) => Promise<void>;
}

const countOf = (goals: SavingsGoal[]) => ({
  ACTIVE: goals.filter((g) => g.status === 'ACTIVE').length,
  PAUSED: goals.filter((g) => g.status === 'PAUSED').length,
  REACHED: goals.filter((g) => g.status === 'REACHED').length,
});

export const useGoalsStore = create<GoalsState>()((set, get) => {
  const upsert = (g: SavingsGoal) => {
    const goals = get().goals.some((x) => x.id === g.id) ? get().goals.map((x) => (x.id === g.id ? g : x)) : [...get().goals, g];
    set({ goals, counts: countOf(goals) });
    return g;
  };
  return {
    goals: [],
    counts: { ACTIVE: 0, PAUSED: 0, REACHED: 0 },
    status: 'idle',
    error: null,
    load: async () => {
      set((s) => ({ status: s.status === 'ready' ? 'ready' : 'loading', error: null }));
      try {
        const { items, counts } = await goalsRepository.list();
        set({ goals: items, counts, status: 'ready' });
      } catch (e) {
        set({ status: 'error', error: (e as Error).message });
      }
    },
    create: async (input) => upsert(await goalsRepository.create(input)),
    update: async (id, patch) => upsert(await goalsRepository.update(id, patch)),
    setStatus: async (id, status) => upsert(await goalsRepository.setStatus(id, status)),
    contribute: async (id, amount) => upsert(await goalsRepository.contribute(id, amount)),
    remove: async (id) => {
      await goalsRepository.remove(id);
      const goals = get().goals.filter((g) => g.id !== id);
      set({ goals, counts: countOf(goals) });
    },
  };
});
