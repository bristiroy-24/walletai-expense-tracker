/**
 * "Continue with Google" hook. Wire it up by setting VITE_GOOGLE_CLIENT_ID and adding a backend
 * route (e.g. GET /api/v1/auth/google/start → Google consent → /callback that issues WalletAI tokens).
 * Until then it reports that Google sign-in is not configured instead of pretending to work.
 */
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export const isGoogleConfigured = Boolean(GOOGLE_CLIENT_ID && API);

export function startGoogleSignIn(): { ok: true } | { ok: false; message: string } {
  if (!isGoogleConfigured) return { ok: false, message: "Google sign-in isn't set up yet. Use email or try the demo account." };
  window.location.assign(`${API}/api/v1/auth/google/start?redirect=${encodeURIComponent(window.location.origin + window.location.pathname)}`);
  return { ok: true };
}
