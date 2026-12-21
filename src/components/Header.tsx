import { ArrowDownCircle, ArrowUpCircle, Search, Sparkles } from 'lucide-react';
import { CalendarPicker } from './CalendarPicker';
import { useWalletStore } from '../store/useWalletStore';
import type { TransactionType } from '../types';

interface Props { onQuickAdd: (type: TransactionType) => void; showQuickActions?: boolean }

/** Header: [calendar + quick actions] [brand, centred] [search]. */
export function Header({ onQuickAdd, showQuickActions = true }: Props) {
  const search = useWalletStore((s) => s.search);
  const setSearch = useWalletStore((s) => s.setSearch);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-3 px-4 py-3 md:grid-cols-[1fr_auto_1fr]">
        {/* Middle (first on mobile): brand */}
        <div className="flex items-center justify-center gap-1.5 text-xl font-bold md:order-2">
          <Sparkles size={20} className="text-violet-600" />
          <span className="bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-500 bg-clip-text text-transparent">WalletAI</span>
        </div>

        {/* Left: calendar + quick actions (quick actions hidden on Budget/Goals) */}
        <div className="flex items-center gap-2 md:order-1">
          <CalendarPicker />
          {showQuickActions && (
            <>
              <button onClick={() => onQuickAdd('expense')} className="btn bg-rose-500/15 text-rose-700 hover:bg-rose-500/25" aria-label="Add expense">
                <ArrowDownCircle size={16} /><span className="hidden sm:inline">Expense</span>
              </button>
              <button onClick={() => onQuickAdd('income')} className="btn bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25" aria-label="Add income">
                <ArrowUpCircle size={16} /><span className="hidden sm:inline">Income</span>
              </button>
            </>
          )}
        </div>

        {/* Right: search */}
        <label className="relative w-full md:order-3 md:max-w-sm md:justify-self-end">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, category, note…" className="input !pl-9" aria-label="Search transactions" />
        </label>
      </div>
    </header>
  );
}

