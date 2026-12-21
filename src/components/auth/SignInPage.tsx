import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { Lock, Mail } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { emailError } from '../../utils/authValidation';
import { AuthLayout } from './AuthLayout';
import { FormBanner, PasswordField, SubmitButton, TextField } from './AuthFields';
import { ForgotPasswordModal } from './ForgotPasswordModal';
import { QuickAccess } from './QuickAccess';

export function SignInPage() {
  const signIn = useAuthStore((s) => s.signIn);
  const notice = useAuthStore((s) => s.notice);
  const [form, setForm] = useState({ email: '', password: '', remember: true });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [forgot, setForgot] = useState(false);
  const inFlight = useRef(false);

  const errors = {
    email: emailError(form.email),
    password: form.password ? undefined : 'Password is required',
  };
  const show = (k: keyof typeof errors) => (touched[k] || submitted ? errors[k] : undefined);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errors.email || errors.password || inFlight.current) return;
    inFlight.current = true; setBusy(true); setBanner(null);
    try {
      await signIn({ email: form.email.trim(), password: form.password, remember_me: form.remember });
      // the route guard sends the user on to the dashboard
    } catch (x) {
      setBanner({ kind: 'error', text: (x as Error).message });
      setForm((f) => ({ ...f, password: '' }));
      setTouched((t) => ({ ...t, password: false }));
      setSubmitted(false);
    } finally {
      inFlight.current = false; setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to see your spending, budgets and goals.">
      <form onSubmit={submit} className="space-y-4" noValidate aria-label="Sign in">
        {banner ? <FormBanner kind={banner.kind}>{banner.text}</FormBanner> : notice && <FormBanner kind="info">{notice}</FormBanner>}
        <TextField label="Email" type="email" autoComplete="email" icon={<Mail size={16} />} placeholder="you@example.com" autoFocus
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} onBlur={() => setTouched((t) => ({ ...t, email: true }))} error={show('email')} />
        <PasswordField label="Password" autoComplete="current-password" icon={<Lock size={16} />} placeholder="Your password"
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} onBlur={() => setTouched((t) => ({ ...t, password: true }))} error={show('password')} />
        <div className="flex items-center justify-between text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-slate-600">
            <input type="checkbox" checked={form.remember} onChange={(e) => setForm({ ...form, remember: e.target.checked })} className="h-4 w-4 rounded accent-violet-600" />
            Remember me
          </label>
          <button type="button" onClick={() => setForgot(true)} className="font-medium text-violet-700 hover:underline">Forgot password?</button>
        </div>
        <SubmitButton busy={busy} busyText="Signing in…">Sign in</SubmitButton>
      </form>
      <div className="mt-4">
        <QuickAccess onError={(t) => setBanner({ kind: 'error', text: t })} onInfo={(t) => setBanner({ kind: 'info', text: t })} />
      </div>
      <p className="mt-5 text-center text-sm text-slate-500">New to WalletAI? <Link to="/signup" className="font-semibold text-violet-700 hover:underline">Create an account</Link></p>
      <ForgotPasswordModal key={String(forgot)} open={forgot} onClose={() => setForgot(false)} initialEmail={form.email} />
    </AuthLayout>
  );
}
