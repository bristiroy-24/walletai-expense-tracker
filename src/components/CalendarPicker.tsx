import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useWalletStore } from '../store/useWalletStore';
import { toISODate } from '../utils/format';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Popover calendar: pick a date to inspect its month; dots mark days with records. */
export function CalendarPicker() {
  const selected = useWalletStore((s) => s.selectedDate);
  const setSelected = useWalletStore((s) => s.setSelectedDate);
  const transactions = useWalletStore((s) => s.transactions);
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => new Date(selected));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const sel = new Date(selected + 'T00:00');
  const y = cursor.getFullYear(), m = cursor.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const withData = new Set(transactions.map((t) => t.date));
  const today = toISODate(new Date());

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => { setCursor(sel); setOpen((o) => !o); }} className="btn border border-slate-300 bg-slate-100 hover:bg-slate-100" aria-haspopup="dialog">
        <CalendarDays size={16} className="text-violet-600" />
        <span className="hidden sm:inline">{sel.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        <span className="sm:hidden">{sel.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })}</span>
      </button>
      {open && (
        <div className="card absolute left-0 top-12 z-40 w-72 p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between">
            <button className="btn p-1 hover:bg-slate-100" onClick={() => setCursor(new Date(y, m - 1, 1))} aria-label="Previous month"><ChevronLeft size={16} /></button>
            <div className="flex gap-1 text-sm font-semibold">
              <select className="bg-transparent" value={m} onChange={(e) => setCursor(new Date(y, Number(e.target.value), 1))}>
                {Array.from({ length: 12 }, (_, i) => <option key={i} value={i} className="bg-white">{new Date(2000, i).toLocaleString('en-US', { month: 'long' })}</option>)}
              </select>
              <select className="bg-transparent" value={y} onChange={(e) => setCursor(new Date(Number(e.target.value), m, 1))}>
                {Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 5 + i).map((yr) => <option key={yr} className="bg-white">{yr}</option>)}
              </select>
            </div>
            <button className="btn p-1 hover:bg-slate-100" onClick={() => setCursor(new Date(y, m + 1, 1))} aria-label="Next month"><ChevronRight size={16} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {DAYS.map((d, i) => <div key={i} className="py-1 text-slate-500">{d}</div>)}
            {Array.from({ length: first }, (_, i) => <div key={`e${i}`} />)}
            {Array.from({ length: days }, (_, i) => {
              const iso = toISODate(new Date(y, m, i + 1));
              const isSel = iso === selected;
              return (
                <button key={iso} onClick={() => { setSelected(iso); setOpen(false); }}
                  className={`relative rounded-lg py-1.5 transition ${isSel ? 'bg-violet-600 font-bold text-white' : iso === today ? 'ring-1 ring-violet-500/60 hover:bg-slate-100' : 'hover:bg-slate-100'}`}>
                  {i + 1}
                  {withData.has(iso) && !isSel && <span className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-violet-400" />}
                </button>
              );
            })}
          </div>
          <button className="btn mt-2 w-full text-violet-600 hover:bg-slate-100" onClick={() => { setSelected(today); setOpen(false); }}>Today</button>
        </div>
      )}
    </div>
  );
}
