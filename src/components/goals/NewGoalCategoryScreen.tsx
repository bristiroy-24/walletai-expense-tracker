import { useState } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_GOAL_STYLE, GOAL_CATEGORIES } from '../../constants/goalCatalog';
import { useGoalsNav } from '../../store/useGoalsNav';
import { GoalIcon, GoalScreen, HeaderButton } from './GoalUi';

/** Screen 3: "What are you saving for?" — custom name or one of the predefined categories. */
export function NewGoalCategoryScreen() {
  const { pop, push, draft, setDraft } = useGoalsNav();
  // Coming back from the details form keeps what was typed/selected
  const [name, setName] = useState(draft?.name ?? '');
  const [error, setError] = useState('');

  const createCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) return setError("Enter your goal's name or pick a category below");
    if (clean.length > 80) return setError('Goal name must be 80 characters or fewer');
    const same = draft && draft.name === clean;
    setDraft({ name: clean, icon: same ? draft.icon : DEFAULT_GOAL_STYLE.icon, color: same ? draft.color : DEFAULT_GOAL_STYLE.color, categoryKey: same ? draft.categoryKey : undefined });
    push({ name: 'form' });
  };

  const pick = (key: string) => {
    const c = GOAL_CATEGORIES.find((x) => x.key === key)!;
    setName(c.name);
    setDraft({ name: c.name, icon: c.icon, color: c.color, categoryKey: c.key });
    push({ name: 'form' });
  };

  const close = () => { setDraft(null); pop(); };

  return (
    <GoalScreen title="New goal" left={<HeaderButton label="Close" onClick={close}><X size={22} /></HeaderButton>}>
      <form onSubmit={createCustom} className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">What are you saving for?</h2>
        <label htmlFor="goal-custom-name" className="mt-4 block text-xs font-medium uppercase tracking-wide text-slate-500">Name</label>
        <input id="goal-custom-name" value={name} maxLength={80} autoComplete="off"
          onChange={(e) => { setName(e.target.value); setError(''); }}
          placeholder="Your goal's name" aria-invalid={!!error} aria-describedby={error ? 'goal-custom-name-err' : undefined}
          className={`mt-1 w-full border-0 border-b-2 bg-transparent px-0 py-2 text-base outline-none transition focus:border-green-600 ${error ? 'border-rose-500' : 'border-slate-300'}`} />
        {error && <p id="goal-custom-name-err" className="mt-1 text-sm text-rose-600">{error}</p>}
        <button type="submit" className="mt-5 w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold uppercase tracking-wide text-white shadow-sm hover:bg-blue-700 active:bg-blue-800">
          Create goal
        </button>
      </form>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {GOAL_CATEGORIES.map((c) => (
          <button key={c.key} onClick={() => pick(c.key)}
            className={`flex items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-sm transition hover:shadow-md active:scale-[0.98] ${draft?.categoryKey === c.key ? 'ring-2 ring-green-600' : ''}`}>
            <GoalIcon icon={c.icon} color={c.color} size={44} />
            <span className="text-sm font-semibold text-slate-800">{c.name}</span>
          </button>
        ))}
      </div>
    </GoalScreen>
  );
}
