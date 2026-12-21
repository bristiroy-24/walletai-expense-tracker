import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Check, ChevronRight, Crown, Loader2, LogOut, Share2, Sparkles } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { authRepository } from '../services/auth';
import { Modal } from './Modal';
import { ShareIcon, type ShareIconKind } from './ShareIcon';

const APP_URL = typeof window !== 'undefined' ? window.location.origin : 'https://walletai.app';
const MSG = `I'm tracking my money with WalletAI — AI-powered expense tracker. Try it: ${APP_URL}`;
const e = encodeURIComponent;

interface ShareTarget { name: string; icon: ShareIconKind; url?: string; copy?: boolean }

/** Share channels. Platforms without a web share URL fall back to copy-to-clipboard / Web Share API. */
const TARGETS: ShareTarget[] = [
  { name: 'WhatsApp', icon: 'whatsapp', url: `https://wa.me/?text=${e(MSG)}` },
  { name: 'Facebook', icon: 'facebook', url: `https://www.facebook.com/sharer/sharer.php?u=${e(APP_URL)}` },
  { name: 'Instagram', icon: 'instagram', copy: true },
  { name: 'Email', icon: 'gmail', url: `mailto:?subject=${e('Try WalletAI')}&body=${e(MSG)}` },
  { name: 'Story', icon: 'story', copy: true },
  { name: 'WhatsApp Status', icon: 'whatsappStatus', url: `https://wa.me/?text=${e(MSG)}` },
  { name: 'LinkedIn Post', icon: 'linkedin', url: `https://www.linkedin.com/sharing/share-offsite/?url=${e(APP_URL)}` },
  { name: 'Chrome', icon: 'chrome', url: APP_URL },
  { name: 'Pinterest Save', icon: 'pinterest', url: `https://pinterest.com/pin/create/button/?url=${e(APP_URL)}&description=${e(MSG)}` },
  { name: 'ChatGPT', icon: 'openai', url: `https://chatgpt.com/?q=${e(MSG)}` },
  { name: 'Notes', icon: 'notes', copy: true },
  { name: 'Claude', icon: 'claude', url: `https://claude.ai/new?q=${e(MSG)}` },
];

export function ProfileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [showShare, setShowShare] = useState(false);
  const [toast, setToast] = useState('');
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const [leaving, setLeaving] = useState(false);
  const navigate = useNavigate();
  const initials = (user?.full_name ?? '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const share = async (t: ShareTarget) => {
    if (t.url) { window.open(t.url, '_blank', 'noopener,noreferrer'); return; }
    if (navigator.share) { try { await navigator.share({ title: 'WalletAI', text: MSG, url: APP_URL }); return; } catch { /* user cancelled */ } }
    await navigator.clipboard?.writeText(MSG);
    setToast(`Link copied — paste it into ${t.name}`);
    setTimeout(() => setToast(''), 2200);
  };

  const Row = ({ icon, label, sub, onClick }: { icon: React.ReactNode; label: string; sub: string; onClick?: () => void }) => (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-slate-100">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100">{icon}</span>
      <span className="flex-1"><span className="block text-sm font-medium">{label}</span><span className="text-xs text-slate-500">{sub}</span></span>
      <ChevronRight size={16} className="text-slate-400" />
    </button>
  );

  return (
    <Modal open={open} onClose={() => { setShowShare(false); onClose(); }} title={showShare ? 'Recommend to friends' : 'Profile'}>
      {!showShare ? (
        <div className="space-y-1">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-gradient-to-r from-violet-500/15 to-fuchsia-500/15 p-3">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-500 text-sm font-semibold text-white">{initials}</div>
            <div className="min-w-0"><div className="truncate font-semibold">{user?.full_name}</div><div className="truncate text-xs text-slate-500">{user?.email} · {authRepository.kind === 'api' ? 'Synced to your account' : 'Saved in this browser'}</div></div>
          </div>
          <Row icon={<Sparkles size={18} className="text-violet-600" />} label="More Exciting" sub="AI coach, recurring bills, CSV export" />
          <Row icon={<Crown size={18} className="text-amber-600" />} label="Go Premium" sub="Unlimited AI parsing & receipt scans" />
          <Row icon={<Share2 size={18} className="text-violet-600" />} label="Recommend to Friends" sub="Share WalletAI anywhere" onClick={() => setShowShare(true)} />
          <Row icon={leaving ? <Loader2 size={18} className="animate-spin text-rose-600" /> : <LogOut size={18} className="text-rose-600" />} label="Sign out" sub="End this session on this device"
            onClick={async () => {
              if (leaving) return;
              setLeaving(true);
              await signOut();
              // A deliberate sign-out starts fresh: replace the guard's redirect (which remembers this page as
              // `from`) so whoever signs in next lands on the dashboard, not on the previous user's page.
              navigate('/signin', { replace: true });
              setLeaving(false);
              onClose();
            }} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {TARGETS.map((t) => (
              <button key={t.name} onClick={() => share(t)} className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 p-3 text-[11px] hover:border-violet-500/50 hover:bg-slate-100">
                <ShareIcon kind={t.icon} /><span className="text-center leading-tight">{t.name}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setShowShare(false)} className="btn mt-3 w-full text-slate-500 hover:bg-slate-100">Back</button>
          {toast && <div className="mt-2 flex items-center justify-center gap-1 text-xs text-violet-600"><Check size={14} />{toast}</div>}
        </>
      )}
    </Modal>
  );
}
