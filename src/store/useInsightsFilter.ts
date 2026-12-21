import { create } from 'zustand';
import type { InsightPeriod } from '../services/insightsService';

/** Shared by the charts (click a slice/bar to focus a category) and the Gemini Insights panel. */
interface InsightsFilter {
  period: InsightPeriod;
  category: string | null;
  setPeriod: (p: InsightPeriod) => void;
  setCategory: (c: string | null) => void;
}

export const useInsightsFilter = create<InsightsFilter>()((set) => ({
  period: 'month',
  category: null,
  setPeriod: (period) => set({ period }),
  setCategory: (category) => set({ category }),
}));
