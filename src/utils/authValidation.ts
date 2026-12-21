/** Inline validation shared by the Sign In / Sign Up forms — messages match the backend's rules. */
export const MIN_PASSWORD = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function emailError(v: string): string | undefined {
  if (!v.trim()) return 'Email is required';
  if (!EMAIL_RE.test(v.trim())) return 'Enter a valid email address, like name@example.com';
}

export function newPasswordError(v: string): string | undefined {
  if (!v) return 'Password is required';
  if (v.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters`;
  if (new TextEncoder().encode(v).length > 72) return 'Password is too long (max 72 bytes)';
}

export const nameError = (v: string) => (v.trim() ? undefined : 'Please enter your full name');
export const confirmError = (pw: string, confirm: string) =>
  !confirm ? 'Please confirm your password' : confirm !== pw ? "Passwords don't match" : undefined;

export interface Strength { score: 0 | 1 | 2 | 3 | 4; label: string }

/** 0–4: length, mixed case, digits and symbols. Advisory only — the hard rule is the minimum length. */
export function passwordStrength(pw: string): Strength {
  if (!pw) return { score: 0, label: '' };
  let score = 0;
  if (pw.length >= MIN_PASSWORD) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length < MIN_PASSWORD) score = Math.min(score, 1);
  const s = Math.min(4, Math.max(1, score)) as Strength['score'];
  return { score: s, label: ['', 'Weak', 'Fair', 'Good', 'Strong'][s] };
}
