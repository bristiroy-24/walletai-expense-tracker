import type { Budget, Transaction } from '../types';
import type { SavingsGoal } from '../types/goal';
import { remainingMinor, fromMinor } from '../utils/money';
import { monthKey, monthLabel } from '../utils/format';

/**
 * Gemini Insights engine.
 * - `buildInsights` is pure and deterministic: every number on the cards is computed here from the
 *   same transactions the charts aggregate, so the AI can never invent an amount.
 * - `polishWithGemini` (optional, needs VITE_GEMINI_API_KEY) only rewrites the advice wording.
 */

export type InsightPeriod = 'month' | 'quarter';
export const PERIOD_LABEL: Record<InsightPeriod, string> = { month: 'This month vs last month', quarter: 'Last 3 months vs previous 3' };

export interface InsightInput {
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  /** yyyy-mm-dd — the period ends in this date's month */
  selectedDate: string;
  period: InsightPeriod;
  /** Focus the analysis on one expense category (null = all spending) */
  category: string | null;
}

export interface SpendVariance {
  scope: string;
  currentLabel: string;
  previousLabel: string;
  current: number;
  previous: number;
  /** current − previous (₹); positive = spent more */
  diff: number;
  /** % change vs previous; null when there is no previous spending */
  diffPct: number | null;
  /** Budget comparison for the same scope, when budgets exist */
  budget: { limit: number; diff: number; diffPct: number } | null;
}

export interface ReductionPlan {
  category: string;
  spent: number;
  /** Suggested cut (₹ per month) and the resulting target */
  cut: number;
  target: number;
  steps: string[];
}

export interface GoalSuggestion {
  goalId: string;
  name: string;
  color: string;
  icon: string;
  currency: string;
  remaining: string;
  monthsLeft: number;
  /** What's needed each month to hit the target date */
  neededPerMonth: number;
  /** One-click contribution amount (2-dp string, never above remaining) */
  suggested: string;
}

export interface SavingsPlan {
  income: number;
  expense: number;
  surplus: number;
  /** Recommended to set aside this month = 50% of surplus + the reduction plan's cut */
  recommended: number;
  goals: GoalSuggestion[];
}

export interface Insights {
  variance: SpendVariance;
  reduction: ReductionPlan | null;
  plan: SavingsPlan;
  source: 'local' | 'gemini';
}

const round = (n: number) => Math.round(n);

function monthKeys(selectedDate: string, count: number, offset = 0): string[] {
  const [y, m] = selectedDate.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(y, m - 1 - offset - i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

const rangeLabel = (keys: string[]) => (keys.length === 1 ? monthLabel(keys[0]) : `${monthLabel(keys[keys.length - 1])} – ${monthLabel(keys[0])}`);

const sumWhere = (rows: Transaction[], keys: string[], pred: (t: Transaction) => boolean) =>
  rows.filter((t) => keys.includes(monthKey(t.date)) && pred(t)).reduce((a, t) => a + t.amount, 0);

/** Months between today and an ISO date, at least 1. */
export function monthsUntil(iso: string, today = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number);
  const months = (y - today.getFullYear()) * 12 + (m - 1 - today.getMonth()) + (d >= today.getDate() ? 0 : -1);
  return Math.max(1, months + 1);
}

/** Category-specific, concrete tactics. Amounts are filled in by `reductionSteps`. */
const TACTICS: Record<string, string[]> = {
  Food: ['Cook at home on weekdays and keep eating out for weekends', 'Order delivery only once a week and skip the delivery/packaging fees on the rest'],
  Shopping: ['Use a 48-hour wait before any non-essential purchase', 'Unsubscribe from sale emails and remove saved cards from shopping apps'],
  Entertainment: ['Cancel streaming plans you did not open in the last 30 days', 'Pick one paid outing a week and swap the rest for free plans'],
  Transportation: ['Combine errands into one trip and use public transport for the daily commute', 'Share rides for office travel twice a week'],
  Travel: ['Book travel 3–4 weeks ahead and travel on weekdays', 'Use fare alerts instead of last-minute bookings'],
  Housing: ['Make a grocery list before shopping and buy staples in bulk monthly', 'Switch off idle appliances to bring down the electricity bill'],
  Electronics: ['Delay upgrades until the current device is out of warranty', 'Compare refurbished prices before buying new'],
  Phone: ['Move to a cheaper plan that matches your real data use', 'Drop add-on packs you rarely use'],
  Clothing: ['Buy only for gaps in your wardrobe, one item in, one out', 'Shop end-of-season sales with a fixed cap'],
  Social: ['Set a fixed amount per outing before you leave', 'Host at home once a month instead of eating out'],
  Health: ['Use generic medicines where your doctor approves', 'Check whether your insurance covers routine visits'],
};
const GENERIC = ['Set a weekly cap for this category and check it every Sunday', 'Pay for this category in cash only so every rupee is visible'];

function reductionSteps(category: string, rows: Transaction[], cut: number, weeks: number): string[] {
  const steps: string[] = [];
  const count = rows.length;
  if (count) {
    const avg = rows.reduce((a, t) => a + t.amount, 0) / count;
    const fewer = Math.max(1, Math.round(cut / Math.max(avg, 1)));
    steps.push(`You made ${count} ${category} payment${count === 1 ? '' : 's'} averaging ₹${round(avg).toLocaleString('en-IN')}. Cutting ${fewer} of them saves about ₹${round(Math.min(cut, fewer * avg)).toLocaleString('en-IN')}.`);
  }
  const bySub = new Map<string, number>();
  rows.forEach((t) => t.subcategory && bySub.set(t.subcategory, (bySub.get(t.subcategory) ?? 0) + t.amount));
  const topSub = [...bySub.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topSub) steps.push(`${topSub[0]} is the biggest item at ₹${round(topSub[1]).toLocaleString('en-IN')}. Plan it weekly instead of buying ad hoc.`);
  const total = rows.reduce((a, t) => a + t.amount, 0);
  if (cut > 0 && total > 0) {
    const perWeek = total / weeks;
    steps.push(`Cap ${category} at ₹${round(perWeek - cut / weeks).toLocaleString('en-IN')} a week (now about ₹${round(perWeek).toLocaleString('en-IN')}).`);
  }
  steps.push(...(TACTICS[category] ?? GENERIC));
  return steps.slice(0, 4);
}

/** Pure: computes every card from the same data the charts use. */
export function buildInsights({ transactions, budgets, goals, selectedDate, period, category }: InsightInput): Insights {
  const len = period === 'month' ? 1 : 3;
  const cur = monthKeys(selectedDate, len);
  const prev = monthKeys(selectedDate, len, len);
  const inScope = (t: Transaction) => t.type === 'expense' && (!category || t.category === category);

  const current = sumWhere(transactions, cur, inScope);
  const previous = sumWhere(transactions, prev, inScope);
  const relevantBudgets = budgets.filter((b) => !category || b.category === category);
  const limit = relevantBudgets.reduce((a, b) => a + b.limit, 0) * len;

  const variance: SpendVariance = {
    scope: category ?? 'All spending',
    currentLabel: rangeLabel(cur),
    previousLabel: rangeLabel(prev),
    current,
    previous,
    diff: current - previous,
    diffPct: previous ? ((current - previous) / previous) * 100 : null,
    budget: limit ? { limit, diff: current - limit, diffPct: ((current - limit) / limit) * 100 } : null,
  };

  // Reduction target: the chosen category, else the category that grew most, else the biggest one.
  const byCat = (keys: string[]) => {
    const m = new Map<string, number>();
    transactions.filter((t) => t.type === 'expense' && keys.includes(monthKey(t.date))).forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + t.amount));
    return m;
  };
  const curCats = byCat(cur);
  const prevCats = byCat(prev);
  const grew = [...curCats.entries()].map(([c, v]) => [c, v - (prevCats.get(c) ?? 0)] as const).sort((a, b) => b[1] - a[1]);
  const biggest = [...curCats.entries()].sort((a, b) => b[1] - a[1]);
  const focus = category ?? (grew[0] && grew[0][1] > 0 ? grew[0][0] : biggest[0]?.[0]);

  let reduction: ReductionPlan | null = null;
  if (focus) {
    const spentTotal = curCats.get(focus) ?? 0;
    const spent = spentTotal / len; // per month
    if (spent > 0) {
      const budget = budgets.find((b) => b.category === focus);
      const overBudget = budget && spent > budget.limit ? spent - budget.limit : 0;
      const increase = Math.max(0, (spentTotal - (prevCats.get(focus) ?? 0)) / len);
      // Cut back the increase / budget overrun, at least 10% and at most 30% of the monthly spend.
      const cut = round(Math.min(spent * 0.3, Math.max(spent * 0.1, overBudget, increase)));
      const rows = transactions.filter((t) => t.type === 'expense' && t.category === focus && cur.includes(monthKey(t.date)));
      reduction = { category: focus, spent: round(spent), cut, target: round(spent - cut), steps: reductionSteps(focus, rows, cut, 4.3 * len) };
    }
  }

  const income = sumWhere(transactions, [cur[0]], (t) => t.type === 'income');
  const expense = sumWhere(transactions, [cur[0]], (t) => t.type === 'expense');
  const surplus = income - expense;
  const recommended = Math.max(0, round(surplus * 0.5)) + (reduction?.cut ?? 0);

  // Split the recommendation across active goals, most urgent (highest monthly need) first.
  const active = goals
    .filter((g) => g.status === 'ACTIVE' && remainingMinor(g.saved_amount, g.target_amount) > 0n)
    .map((g) => {
      const remaining = Number(g.remaining_amount);
      const monthsLeft = monthsUntil(g.target_date);
      return { g, remaining, monthsLeft, neededPerMonth: Math.ceil(remaining / monthsLeft) };
    })
    .sort((a, b) => b.neededPerMonth - a.neededPerMonth);

  let pool = recommended;
  const suggestions: GoalSuggestion[] = active.map(({ g, remaining, monthsLeft, neededPerMonth }) => {
    const share = Math.min(remaining, neededPerMonth, Math.max(pool, 0));
    pool -= share;
    // Fall back to the monthly need so the button is always useful, capped at what is left.
    const amount = Math.min(remaining, share > 0 ? share : neededPerMonth);
    const minor = BigInt(Math.round(amount * 100));
    const cap = remainingMinor(g.saved_amount, g.target_amount);
    return {
      goalId: g.id, name: g.name, color: g.color, icon: g.icon, currency: g.currency, remaining: g.remaining_amount,
      monthsLeft, neededPerMonth, suggested: fromMinor(minor > cap ? cap : minor),
    };
  });

  return { variance, reduction, plan: { income, expense, surplus, recommended, goals: suggestions }, source: 'local' };
}

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

/**
 * Optionally asks Gemini to rewrite the reduction steps in friendlier words, given the exact numbers.
 * Numbers stay from `buildInsights`; on any failure the local insights are returned unchanged.
 * ⚠️ In production, call Gemini from the backend so the key is not shipped to the browser.
 */
export async function polishWithGemini(insights: Insights, signal?: AbortSignal): Promise<Insights> {
  if (!GEMINI_API_KEY || !insights.reduction) return insights;
  const r = insights.reduction;
  const prompt = `You are a personal finance coach in India. Rewrite these steps to cut ${r.category} spending from ₹${r.spent} to ₹${r.target} a month.
Keep every rupee amount exactly as given, be concrete, max 4 steps, each under 25 words. Reply ONLY with a JSON array of strings.
Steps: ${JSON.stringify(r.steps)}`;
  try {
    const res = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.4 } }),
      signal,
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const steps = JSON.parse(json.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]') as unknown;
    if (!Array.isArray(steps) || !steps.length || !steps.every((s) => typeof s === 'string')) return insights;
    return { ...insights, reduction: { ...r, steps: steps.slice(0, 4) }, source: 'gemini' };
  } catch {
    return insights;
  }
}
