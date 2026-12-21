import { BarChart3, Home, PiggyBank, Target, User } from 'lucide-react';
import type { View } from '../types';

interface Props { view: View; onChange: (v: View) => void; onAdd: () => void; onProfile: () => void }

const items: { id: View; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'charts', label: 'Charts', Icon: BarChart3 },
  { id: 'budget', label: 'Budget', Icon: PiggyBank },
  { id: 'goals', label: 'Goals', Icon: Target },
];

/** Fixed bottom navigation with a floating "+" quick-entry action. */
export function BottomNav({ view, onChange, onAdd, onProfile }: Props) {
  const Tab = ({ id, label, Icon }: (typeof items)[number]) => (
    <button onClick={() => onChange(id)} aria-current={view === id ? 'page' : undefined}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] transition sm:text-xs ${view === id ? 'text-violet-600' : 'text-slate-500 hover:text-slate-700'}`}>
      <Icon size={20} />{label}
    </button>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center px-2">
        <Tab {...items[0]} /><Tab {...items[1]} />
        <button onClick={onAdd} aria-label="Add entry"
          className="-mt-7 mx-1 grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-600 via-fuchsia-500 to-orange-400 text-3xl font-light text-white shadow-lg shadow-fuchsia-500/40 transition hover:scale-105 active:scale-95">+</button>
        <Tab {...items[2]} /><Tab {...items[3]} />
        <button onClick={onProfile} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] text-slate-500 hover:text-slate-700 sm:text-xs"><User size={20} />Profile</button>
      </div>
    </nav>
  );
}
