import { create } from 'zustand';
import type { GoalDraft, GoalStatus } from '../types/goal';

/** Screens of the goals module, pushed on top of the main app like a mobile navigation stack. */
export type GoalsRoute =
  | { name: 'list'; tab?: GoalStatus }
  | { name: 'category' }
  | { name: 'form'; goalId?: string }
  | { name: 'detail'; goalId: string };

interface GoalsNavState {
  stack: GoalsRoute[];
  /** Selected category / typed name, kept while moving between "New goal" screens. */
  draft: GoalDraft | null;
  push: (r: GoalsRoute) => void;
  pop: () => void;
  /** Replace the whole stack (e.g. after saving: go to the list on the right tab). */
  reset: (stack: GoalsRoute[]) => void;
  setDraft: (d: GoalDraft | null) => void;
}

export const useGoalsNav = create<GoalsNavState>()((set) => ({
  stack: [],
  draft: null,
  push: (r) => set((s) => ({ stack: [...s.stack, r] })),
  pop: () => set((s) => ({ stack: s.stack.slice(0, -1) })),
  reset: (stack) => set({ stack }),
  setDraft: (draft) => set({ draft }),
}));
