import { useRef, useState } from 'react';
import { Mail, MailCheck } from 'lucide-react';
import { Modal } from '../Modal';
import { authRepository } from '../../services/auth';
import { emailError } from '../../utils/authValidation';
import { FormBanner, SubmitButton, TextField } from './AuthFields';

/** Request a reset link. The answer is the same whether or not the email has an account. */
export function ForgotPasswordModal({ open, onClose, initialEmail }: { open: boolean; onClose: () => void; initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const err = touched ? emailError(email) : undefined;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (emailError(email) || inFlight.current) return;
    inFlight.current = true; setBusy(true); setError('');
    try { setSent(await authRepository.forgotPassword(email.trim())); } catch (x) { setError((x as Error).message); } finally { inFlight.current = false; setBusy(false); }
  };
  const close = () => { setSent(null); setError(''); setTouched(false); onClose(); };

  return (
    <Modal open={open} onClose={close} title="Reset your password">
      {sent ? (
        <div className="space-y-4 text-center">
          <MailCheck size={40} className="mx-auto text-emerald-500" />
          <p className="text-sm text-slate-600">{sent}</p>
          <button onClick={close} className="btn w-full bg-slate-900 py-2.5 text-white">Back to sign in</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <p className="text-sm text-slate-500">Enter the email you signed up with and we'll send you a link to choose a new password.</p>
          {error && <FormBanner>{error}</FormBanner>}
          <TextField label="Email" type="email" autoComplete="email" icon={<Mail size={16} />} value={email}
            onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} error={err} placeholder="you@example.com" autoFocus />
          <SubmitButton busy={busy} busyText="Sending…">Send reset link</SubmitButton>
        </form>
      )}
    </Modal>
  );
}
