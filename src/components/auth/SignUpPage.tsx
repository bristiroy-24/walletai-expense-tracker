import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { Lock, Mail, User } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { ApiError } from '../../services/goals/errors';
import { confirmError, emailError, MIN_PASSWORD, nameError, newPasswordError } from '../../utils/authValidation';
import { AuthLayout } from './AuthLayout';
import { FormBanner, PasswordField, PasswordStrength, SubmitButton, TextField } from './AuthFields';
import { QuickAccess } from './QuickAccess';

type Field = 'full_name' | 'email' | 'password' | 'confirm';

export function SignUpPage() {
  const signUp = useAuthStore((s) => s.signUp);
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm: '' });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [server, setServer] = useState<Partial<Record<Field, string>>>({});
  const inFlight = useRef(false);

  const errors: Record<Field, string | undefined> = {
    full_name: nameError(form.full_name),
    email: emailError(form.email),
    password: newPasswordError(form.password),
    confirm: confirmError(form.password, form.confirm),
  };
  const show = (k: Field) => (touched[k] || submitted ? errors[k] ?? server[k] : undefined);
  const set = (k: Field) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setServer((s) => ({ ...s, [k]: undefined })); };
  const blur = (k: Field) => () => setTouched((t) => ({ ...t, [k]: true }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.values(errors).some(Boolean) || inFlight.current) return;
    inFlight.current = true; setBusy(true); setBanner(null);
    try {
      await signUp({ full_name: form.full_name.trim(), email: form.email.trim(), password: form.password });
    } catch (x) {
      const err = x as ApiError;
      const fields = Object.fromEntries((err.details ?? []).map((d) => [d.field === 'full_name' ? 'full_name' : d.field, d.field === 'email' && err.status === 409 ? 'This email is already registered — try signing in' : d.message]));
      setServer(fields);
      setBanner({ kind: 'error', text: err.status === 409 ? 'An account with this email already exists.' : err.message });
    } finally {
      inFlight.current = false; setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Start tracking in under a minute.">
      <form onSubmit={submit} className="space-y-4" noValidate aria-label="Sign up">
        {banner && <FormBanner kind={banner.kind}>{banner.text}</FormBanner>}
        <TextField label="Full name" autoComplete="name" icon={<User size={16} />} placeholder="Asha Verma" autoFocus
          value={form.full_name} onChange={set('full_name')} onBlur={blur('full_name')} error={show('full_name')} />
        <TextField label="Email" type="email" autoComplete="email" icon={<Mail size={16} />} placeholder="you@example.com"
          value={form.email} onChange={set('email')} onBlur={blur('email')} error={show('email')} />
        <div>
          <PasswordField label="Password" autoComplete="new-password" icon={<Lock size={16} />} placeholder={`At least ${MIN_PASSWORD} characters`}
            value={form.password} onChange={set('password')} onBlur={blur('password')} error={show('password')} />
          <PasswordStrength password={form.password} />
        </div>
        <PasswordField label="Confirm password" autoComplete="new-password" icon={<Lock size={16} />} placeholder="Repeat your password"
          value={form.confirm} onChange={set('confirm')} onBlur={blur('confirm')} error={show('confirm')} />
        <SubmitButton busy={busy} busyText="Creating account…">Create account</SubmitButton>
      </form>
      <div className="mt-4">
        <QuickAccess onError={(t) => setBanner({ kind: 'error', text: t })} onInfo={(t) => setBanner({ kind: 'info', text: t })} />
      </div>
      <p className="mt-5 text-center text-sm text-slate-500">Already have an account? <Link to="/signin" className="font-semibold text-violet-700 hover:underline">Sign in</Link></p>
    </AuthLayout>
  );
}
