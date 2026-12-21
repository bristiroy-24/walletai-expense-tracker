import type { CategoryDef } from '../types';

export const EXPENSE_CATEGORIES: CategoryDef[] = [
  { name: 'Shopping', emoji: '🛍️', color: '#f472b6' },
  { name: 'Food', emoji: '🍔', color: '#fb923c' },
  { name: 'Phone', emoji: '📱', color: '#38bdf8' },
  { name: 'Entertainment', emoji: '🎬', color: '#a78bfa' },
  { name: 'Education', emoji: '📚', color: '#60a5fa' },
  { name: 'Beauty', emoji: '💄', color: '#f9a8d4' },
  { name: 'Sports', emoji: '⚽', color: '#4ade80' },
  { name: 'Social', emoji: '🥂', color: '#facc15' },
  { name: 'Transportation', emoji: '🚌', color: '#2dd4bf' },
  { name: 'Clothing', emoji: '👕', color: '#c084fc' },
  { name: 'Car', emoji: '🚗', color: '#94a3b8' },
  { name: 'Alcohol', emoji: '🍷', color: '#e11d48' },
  { name: 'Cigarette', emoji: '🚬', color: '#78716c' },
  { name: 'Electronics', emoji: '💻', color: '#22d3ee' },
  { name: 'Travel', emoji: '✈️', color: '#0ea5e9' },
  { name: 'Health', emoji: '💊', color: '#34d399' },
  { name: 'Pets', emoji: '🐾', color: '#fbbf24' },
  { name: 'Repairs', emoji: '🔧', color: '#a3a3a3' },
  { name: 'Housing', emoji: '🏠', color: '#f97316', children: ['Fruits', 'Vegetables', 'Groceries'] },
  { name: 'Home', emoji: '🛋️', color: '#d97706' },
  { name: 'Gifts', emoji: '🎁', color: '#ec4899' },
  { name: 'Donations', emoji: '🤝', color: '#10b981' },
];

export const INCOME_CATEGORIES: CategoryDef[] = [
  { name: 'Salary', emoji: '💼', color: '#10b981' },
  { name: 'Investments', emoji: '📈', color: '#22c55e' },
  { name: 'Part-Time Job', emoji: '🕒', color: '#84cc16' },
  { name: 'Bonus', emoji: '🎉', color: '#eab308' },
  { name: 'Others', emoji: '💰', color: '#14b8a6' },
];

const ALL = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
export const getCategory = (name: string): CategoryDef =>
  ALL.find((c) => c.name === name) ?? { name, emoji: '❔', color: '#64748b' };
