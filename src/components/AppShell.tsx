import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { Header } from './Header';
import { AIInsightCard } from './AIInsightCard';
import { BalanceSummary } from './BalanceSummary';
import { ChartsPanel } from './ChartsPanel';
import { GeminiInsightsPanel } from './GeminiInsightsPanel';
import { TransactionList } from './TransactionList';
import { BottomNav } from './BottomNav';
import { Modal } from './Modal';
import { EntryForm } from './EntryForm';
import { ProfileMenu } from './ProfileMenu';
import { BudgetView } from './BudgetView';
import { BudgetsGoalsScreen } from './goals/BudgetsGoalsScreen';
import { GoalsNavigator } from './goals/GoalsNavigator';
import { Toaster } from './Toaster';
import type { Transaction, TransactionType, View } from '../types';

export const VIEW_PATH: Record<View, string> = { home: '/dashboard', charts: '/analytics', budget: '/budgets', goals: '/goals' };

/** App shell for the signed-in area: the URL picks the view; data lives in the Zustand stores. */
export function AppShell({ view }: { view: View }) {
  const navigate = useNavigate();
  const setView = useCallback((v: View) => navigate(VIEW_PATH[v]), [navigate]);
  const [entry, setEntry] = useState<TransactionType | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const closeEntry = useCallback(() => { setEntry(null); setEditing(null); }, []);
  const closeProfile = useCallback(() => setProfileOpen(false), []);

  return (
    <div className="min-h-screen bg-[radial-gradient(60rem_30rem_at_10%_-10%,rgba(168,85,247,0.22),transparent),radial-gradient(50rem_30rem_at_100%_0%,rgba(251,146,60,0.18),transparent),radial-gradient(40rem_30rem_at_50%_110%,rgba(236,72,153,0.12),transparent)] bg-fixed pb-28">
      <Header onQuickAdd={setEntry} showQuickActions={view !== 'budget' && view !== 'goals'} />
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-5">
        {view === 'home' && (
          <>
            <BalanceSummary />
            <AIInsightCard />
            <TransactionList onEdit={setEditing} />
          </>
        )}
        {view === 'charts' && (
          <>
            <GeminiInsightsPanel />
            <ChartsPanel />
          </>
        )}
        {view === 'budget' && <BudgetView />}
        {view === 'goals' && <BudgetsGoalsScreen onOpenBudgets={() => setView('budget')} />}
      </main>

      <BottomNav view={view} onChange={setView} onAdd={() => setEntry('expense')} onProfile={() => setProfileOpen(true)} />

      <Modal open={entry !== null || editing !== null} onClose={closeEntry} title={editing ? 'Edit entry' : 'New entry'} wide>
        {editing ? <EntryForm key={editing.id} initialType={editing.type} editing={editing} onDone={closeEntry} />
          : entry && <EntryForm key={entry} initialType={entry} onDone={closeEntry} />}
      </Modal>
      <ProfileMenu open={profileOpen} onClose={closeProfile} />
      <GoalsNavigator />
      <Toaster />
    </div>
  );
}
