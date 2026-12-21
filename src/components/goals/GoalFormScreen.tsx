import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { APP_CURRENCY, SUPPORTED_CURRENCIES } from '../../config/app';
import { DEFAULT_GOAL_STYLE, GOAL_COLORS, GOAL_ICONS } from '../../constants/goalCatalog';
import { ApiError } from '../../services/goals';
import { validateGoal, type FieldErrors } from '../../services/goals/goalRules';
import { useGoalsNav } from '../../store/useGoalsNav';
import { useGoalsStore } from '../../store/useGoalsStore';
import { useToast } from '../../store/useToast';
import type { GoalInput } from '../../types/goal';
import { toISODate } from '../../utils/format';
import { fromMinor, toMinor } from '../../utils/money';
import { GoalIcon, GoalScreen, HeaderButton } from './GoalUi';

const cleanAmount = (v: string) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
const display = (v: string) => { const m = toMinor(v); return m === null ? v : fromMinor(m).replace(/\.00$/, ''); };

/** Screen 4: goal details form, used both for "New goal" and editing an existing goal. */
export function GoalFormScreen({ goalId }: { goalId?: string }) {
  const { pop, reset, draft, setDraft } = useGoalsNav();
  const { goals, create, update } = useGoalsStore();
  const toast = useToast((s) => s.show);
  const editing = goalId ? goals.find((g) => g.id === goalId) : undefined;

  const [v, setV] = useState<GoalInput>(() => editing
    ? { name: editing.name, target_amount: display(editing.target_amount), saved_amount: display(editing.saved_amount), currency: editing.currency,
        target_date: editing.target_date, color: editing.color, icon: editing.icon, note: editing.note ?? '' }
    : { name: draft?.name ?? '', target_amount: '', saved_amount: '0', currency: APP_CURRENCY, target_date: '',
        color: draft?.color ?? DEFAULT_GOAL_STYLE.color, icon: draft?.icon ?? DEFAULT_GOAL_STYLE.icon, note: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false); // hard guard against double submit (fast double taps)

  // Keep the draft in sync so "Close" → back to categories → forward again preserves edits
  useEffect(() => { if (!editing) setDraft({ name: v.name, color: v.color, icon: v.icon, categoryKey: draft?.categoryKey }); }, [v.name, v.color, v.icon]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = useMemo(() => (touched ? validateGoal(v) : {}), [v, touched]);
  // live (client) validation, plus server-side errors that haven't been edited away yet
  const shown: FieldErrors = { ...live, ...Object.fromEntries(Object.entries(errors).filter(([, m]) => m)) };
  const set = <K extends keyof GoalInput>(k: K, val: GoalInput[K]) => { setV((s) => ({ ...s, [k]: val })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const submit = async () => {
    if (inFlight.current) return;
    setTouched(true);
    const errs = validateGoal(v);
    if (Object.keys(errs).length) { setErrors(errs); document.getElementById(`goal-${Object.keys(errs)[0]}`)?.focus(); return; }
    const payload: GoalInput = {
      ...v, name: v.name.trim(), target_amount: fromMinor(toMinor(v.target_amount)!), saved_amount: fromMinor(toMinor(v.saved_amount || '0')!),
      note: v.note?.trim() ? v.note.trim() : null,
    };
    inFlight.current = true; setSaving(true);
    try {
      const saved = editing ? await update(editing.id, payload) : await create(payload);
      toast(editing ? 'Goal updated' : `Goal “${saved.name}” created`);
      setDraft(null);
      if (editing) pop();
      // Back to Goals Management, on the tab where the new goal lives (Home stays underneath)
      else reset([{ name: 'list', tab: saved.status }]);
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) setErrors(e.fieldErrors as FieldErrors);
      toast(e instanceof Error ? e.message : 'Could not save the goal', 'error');
    } finally {
      inFlight.current = false; setSaving(false);
    }
  };

  const err = (k: keyof GoalInput) => shown[k] ? <p id={`goal-${k}-err`} className="mt-1 text-sm text-rose-600">{shown[k]}</p> : null;
  const aria = (k: keyof GoalInput) => ({ 'aria-invalid': !!shown[k], 'aria-describedby': shown[k] ? `goal-${k}-err` : undefined });
  const line = (k: keyof GoalInput) => `w-full border-0 border-b-2 bg-transparent px-0 py-2 text-base outline-none transition focus:border-green-600 ${shown[k] ? 'border-rose-500' : 'border-slate-300'}`;
  const Label = ({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) => (
    <label htmlFor={htmlFor} className="block text-xs font-medium uppercase tracking-wide text-slate-500">{children}</label>
  );

  return (
    <GoalScreen
      title={editing ? 'Edit goal' : 'New goal'}
      left={<HeaderButton label="Close" onClick={pop} disabled={saving}><X size={22} /></HeaderButton>}
      right={<HeaderButton label={saving ? 'Saving…' : 'Save goal'} onClick={submit} disabled={saving}>{saving ? <Loader2 size={22} className="animate-spin" /> : <Check size={24} />}</HeaderButton>}
    >
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="space-y-3" noValidate>
        <fieldset disabled={saving} className="space-y-3">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <GoalIcon icon={v.icon} color={v.color} size={48} />
              <div className="flex-1">
                <Label htmlFor="goal-name">Name</Label>
                <input id="goal-name" className={line('name')} value={v.name} maxLength={80} onChange={(e) => set('name', e.target.value)} placeholder="Your goal's name" {...aria('name')} />
              </div>
            </div>
            {err('name')}
          </div>

          <div className="space-y-4 rounded-2xl bg-white p-4 shadow-sm">
            <div>
              <Label htmlFor="goal-target_amount">Target amount</Label>
              <div className="flex items-end gap-3">
                <input id="goal-target_amount" inputMode="decimal" className={`${line('target_amount')} text-lg font-semibold`} placeholder="0" value={v.target_amount}
                  onChange={(e) => set('target_amount', cleanAmount(e.target.value))} {...aria('target_amount')} />
                <select id="goal-currency" aria-label="Currency" value={v.currency} onChange={(e) => set('currency', e.target.value)}
                  className="mb-0.5 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm font-semibold text-slate-700 focus:border-green-600 focus:outline-none">
                  {SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              {err('target_amount')}{err('currency')}
            </div>
            <div>
              <Label htmlFor="goal-saved_amount">Saved already</Label>
              <input id="goal-saved_amount" inputMode="decimal" className={line('saved_amount')} value={v.saved_amount}
                onFocus={(e) => v.saved_amount === '0' && e.target.select()}
                onChange={(e) => set('saved_amount', e.target.value.trim().startsWith('-') ? e.target.value : cleanAmount(e.target.value))} {...aria('saved_amount')} />
              {err('saved_amount')}
            </div>
            <div>
              <Label htmlFor="goal-target_date">Desired date</Label>
              <input id="goal-target_date" type="date" className={line('target_date')} value={v.target_date} min={editing ? undefined : toISODate(new Date())}
                onChange={(e) => set('target_date', e.target.value)} {...aria('target_date')} />
              {err('target_date')}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <span className="block text-xs font-medium uppercase tracking-wide text-slate-500" id="goal-color-label">Goal color</span>
            <div className="mt-2 grid grid-cols-8 gap-2" role="radiogroup" aria-labelledby="goal-color-label" id="goal-color">
              {GOAL_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={v.color === c} aria-label={c} onClick={() => set('color', c)}
                  className={`grid aspect-square place-items-center rounded-full transition hover:scale-110 ${v.color === c ? 'ring-2 ring-slate-800 ring-offset-2' : ''}`} style={{ background: c }}>
                  {v.color === c && <Check size={16} className="text-white" />}
                </button>
              ))}
            </div>
            {err('color')}
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <span className="block text-xs font-medium uppercase tracking-wide text-slate-500" id="goal-icon-label">Icon</span>
            <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-8" role="radiogroup" aria-labelledby="goal-icon-label">
              {Object.entries(GOAL_ICONS).map(([key, Icon]) => {
                const on = v.icon === key;
                return (
                  <button key={key} type="button" role="radio" aria-checked={on} aria-label={key.replace('-', ' ')} onClick={() => set('icon', key)}
                    className={`grid aspect-square place-items-center rounded-full transition ${on ? 'text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`} style={on ? { background: v.color } : undefined}>
                    <Icon size={20} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <Label htmlFor="goal-note">Note</Label>
            <textarea id="goal-note" rows={3} maxLength={1000} className={`${line('note')} resize-y`} placeholder="Optional" value={v.note ?? ''} onChange={(e) => set('note', e.target.value)} {...aria('note')} />
            {err('note')}
          </div>
          <button type="submit" hidden />
        </fieldset>
      </form>
    </GoalScreen>
  );
}
