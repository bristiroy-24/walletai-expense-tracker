import { useEffect } from 'react';
import { useGoalsNav } from '../../store/useGoalsNav';
import { GoalDetailScreen } from './GoalDetailScreen';
import { GoalFormScreen } from './GoalFormScreen';
import { GoalsManagementScreen } from './GoalsManagementScreen';
import { NewGoalCategoryScreen } from './NewGoalCategoryScreen';

/** Renders the top screen of the goals stack over the app; Esc / browser back = Close/Back. */
export function GoalsNavigator() {
  const { stack, pop } = useGoalsNav();
  const top = stack[stack.length - 1];

  useEffect(() => {
    if (!top) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') pop(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [top, pop]);

  if (!top) return null;
  switch (top.name) {
    case 'list': return <GoalsManagementScreen key={top.tab ?? 'list'} initialTab={top.tab} />;
    case 'category': return <NewGoalCategoryScreen />;
    case 'form': return <GoalFormScreen key={top.goalId ?? 'new'} goalId={top.goalId} />;
    case 'detail': return <GoalDetailScreen key={top.goalId} goalId={top.goalId} />;
  }
}
