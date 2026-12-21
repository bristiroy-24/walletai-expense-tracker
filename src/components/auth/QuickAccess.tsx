import { useRef, useState } from 'react';
import { Loader2, PlayCircle } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { startGoogleSignIn } from '../../services/oauth';
import { BrandIcon } from './GoogleIcon';

/** "Continue with Google" (OAuth hook) and one-click demo account. */
export function QuickAccess({ onError, onInfo }: { onError: (m: string) => void; onInfo: (m: string) => void }) {
  const signInDemo = useAuthStore((s) => s.signInDemo);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const demo = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true);
    try { await signInDemo(); } catch (e) { onError((e as Error).message); } finally { inFlight.current = false; setBusy(false); }
  };
  const google = () => { const r = startGoogleSignIn(); if (!r.ok) onInfo(r.message); };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" /></div>
      <button type="button" onClick={google} className="btn w-full border border-slate-300 bg-white py-2.5 font-medium text-slate-700 hover:bg-slate-50">
        <BrandIcon /> Continue with Google
      </button>
      <button type="button" onClick={demo} disabled={busy} aria-busy={busy}
        className="btn w-full border border-violet-300 bg-violet-50 py-2.5 font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-70">
        {busy ? <Loader2 size={18} className="animate-spin" /> : <PlayCircle size={18} />} Try Demo Account
      </button>
    </div>
  );
}
