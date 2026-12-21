import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { authRepository } from '../services/auth';
import type { AuthSession, AuthUser, SignInInput, SignUpInput } from '../types/auth';

/**
 * Who is signed in.
 * - Persisted: only the public profile (so the UI can greet the user while the session is restored).
 * - In memory only: the short-lived access token. The refresh token never reaches JavaScript
 *   (HTTP-only cookie); on reload `bootstrap()` exchanges it for a fresh access token.
 */
type Status = 'checking' | 'authenticated' | 'anonymous';

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  /** epoch ms when the access token expires */
  expiresAt: number;
  status: Status;
  /** Why the user was signed out (shown on the Sign In screen), e.g. an expired session */
  notice: string | null;

  bootstrap: () => Promise<void>;
  signIn: (input: SignInInput) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signInDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Used by the API client after a successful refresh */
  setSession: (s: AuthSession) => void;
  /** Drop the session locally (e.g. refresh failed) */
  expire: (notice?: string) => void;
  clearNotice: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      expiresAt: 0,
      status: 'checking',
      notice: null,

      bootstrap: async () => {
        if (!get().user) { set({ status: 'anonymous' }); return; }
        // Shared with the API client: StrictMode runs this effect twice in dev, and two tabs can load at once.
        await refreshSession();
      },
      signIn: async (input) => get().setSession(await authRepository.login(input)),
      signUp: async (input) => get().setSession(await authRepository.register(input)),
      signInDemo: async () => get().setSession(await authRepository.demo()),
      signOut: async () => {
        try { await authRepository.logout(); } catch { /* offline: still sign out locally */ }
        set({ user: null, accessToken: null, expiresAt: 0, status: 'anonymous', notice: null });
      },
      setSession: (s) => set({ user: s.user, accessToken: s.access_token, expiresAt: Date.now() + s.expires_in * 1000, status: 'authenticated', notice: null }),
      expire: (notice = 'Your session expired. Please sign in again.') =>
        set({ user: null, accessToken: null, expiresAt: 0, status: 'anonymous', notice }),
      clearNotice: () => set({ notice: null }),
    }),
    {
      name: 'walletai-auth',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ user }) => ({ user }),
    },
  ),
);

let inflight: Promise<string | null> | null = null;

/**
 * Exchanges the refresh cookie for a new access token, one request at a time.
 * The backend rotates the refresh token on every use and treats a second use of the same token as theft
 * (it then ends all of the user's sessions), so parallel callers must share a single request.
 * Resolves to the new access token, or null after signing the user out locally.
 */
export function refreshSession(): Promise<string | null> {
  inflight ??= authRepository
    .refresh()
    .then((s) => { useAuthStore.getState().setSession(s); return s.access_token; })
    .catch(() => { useAuthStore.getState().expire(); return null; })
    .finally(() => { inflight = null; });
  return inflight;
}
