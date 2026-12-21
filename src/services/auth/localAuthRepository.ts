import type { AuthSession, AuthUser, SignInInput, SignUpInput } from '../../types/auth';
import { DEMO_EMAIL } from '../../types/auth';
import { uid } from '../../utils/format';
import { ApiError } from '../goals/errors';
import type { AuthRepository } from './authRepository';

/**
 * Browser-only accounts for the static demo build (no backend reachable). Same contract and
 * error codes as the API. Passwords are PBKDF2-SHA256 hashed with a per-user salt via Web Crypto.
 * ⚠️ Data never leaves this browser, so this is a demo stand-in, not real security.
 */
const USERS = 'walletai-local-users-v1';
const SESSION = 'walletai-local-session-v1';
const ITERATIONS = 210_000;

interface StoredUser extends AuthUser { salt: string; hash: string | null }
interface StoredSession { userId: string; token: string }

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const randomHex = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)).buffer);

async function pbkdf2(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITERATIONS }, key, 256));
}

/** Constant-time-ish compare so a wrong password takes the same time regardless of where it differs. */
const same = (a: string, b: string) => a.length === b.length && [...a].reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;

const publicUser = ({ id, full_name, email, currency }: StoredUser): AuthUser => ({ id, full_name, email, currency });
const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const invalid = () => new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');

export class LocalAuthRepository implements AuthRepository {
  readonly kind = 'local' as const;

  private users(): StoredUser[] { try { return JSON.parse(localStorage.getItem(USERS) ?? '[]') as StoredUser[]; } catch { return []; } }
  private saveUsers(u: StoredUser[]) { localStorage.setItem(USERS, JSON.stringify(u)); }

  private start(user: StoredUser, remember: boolean): AuthSession {
    const s: StoredSession = { userId: user.id, token: randomHex() };
    sessionStorage.removeItem(SESSION); localStorage.removeItem(SESSION);
    (remember ? localStorage : sessionStorage).setItem(SESSION, JSON.stringify(s));
    return { user: publicUser(user), access_token: `local.${randomHex()}`, expires_in: 900 };
  }

  async register({ full_name, email, password }: SignUpInput) {
    await delay();
    const e = email.trim().toLowerCase();
    const all = this.users();
    if (all.some((u) => u.email === e)) throw new ApiError(409, 'CONFLICT', 'An account with this email already exists', [{ field: 'email', message: 'already registered' }]);
    const salt = randomHex();
    const user: StoredUser = { id: uid(), full_name: full_name.trim().replace(/\s+/g, ' '), email: e, currency: 'INR', salt, hash: await pbkdf2(password, salt) };
    this.saveUsers([...all, user]);
    return this.start(user, true);
  }

  async login({ email, password, remember_me }: SignInInput) {
    await delay();
    const user = this.users().find((u) => u.email === email.trim().toLowerCase());
    // Always hash, even for unknown emails, so timing does not reveal which emails exist.
    const hash = await pbkdf2(password, user?.salt ?? 'no-such-user');
    if (!user || !user.hash || !same(hash, user.hash)) throw invalid();
    return this.start(user, remember_me);
  }

  async refresh() {
    const raw = sessionStorage.getItem(SESSION) ?? localStorage.getItem(SESSION);
    const s = raw ? (JSON.parse(raw) as StoredSession) : null;
    const user = s && this.users().find((u) => u.id === s.userId);
    if (!user) throw new ApiError(401, 'UNAUTHORIZED', 'Session expired — please sign in again');
    return { user: publicUser(user), access_token: `local.${randomHex()}`, expires_in: 900 };
  }

  async logout() { sessionStorage.removeItem(SESSION); localStorage.removeItem(SESSION); }

  async demo() {
    await delay(200);
    const all = this.users();
    let user = all.find((u) => u.email === DEMO_EMAIL);
    if (!user) { user = { id: 'demo-user', full_name: 'Demo User', email: DEMO_EMAIL, currency: 'INR', salt: '', hash: null }; this.saveUsers([...all, user]); }
    return this.start(user, false);
  }

  async forgotPassword() {
    await delay();
    return "If an account exists for that email, we've sent password reset instructions.";
  }
}
