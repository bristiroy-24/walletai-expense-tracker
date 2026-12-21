import { API_BASE_URL } from '../config/app';
import { refreshSession, useAuthStore } from '../store/useAuthStore';
import { ApiError } from './goals/errors';

/**
 * Fetch wrapper for authenticated API calls (the "interceptor"):
 * 1. attaches `Authorization: Bearer <access token>`;
 * 2. refreshes the access token shortly before it expires;
 * 3. on a 401, refreshes once (single-flight, shared by parallel requests and the startup session restore) and retries;
 * 4. if the refresh fails, signs the user out — the route guard then redirects to /signin.
 */
export const refreshAccessToken = refreshSession;

async function validToken(): Promise<string | null> {
  const { accessToken, expiresAt } = useAuthStore.getState();
  if (accessToken && Date.now() < expiresAt - 30_000) return accessToken;
  return refreshAccessToken();
}

export async function apiFetch<T>(method: string, path: string, body?: unknown): Promise<T> {
  const send = async (token: string | null) => {
    try {
      return await fetch(`${API_BASE_URL}${path}`, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the WalletAI server. Check that the backend is running.');
    }
  };

  let res = await send(await validToken());
  if (res.status === 401) {
    const fresh = await refreshAccessToken();
    if (!fresh) throw new ApiError(401, 'UNAUTHORIZED', 'Your session expired. Please sign in again.');
    res = await send(fresh);
    if (res.status === 401) {
      useAuthStore.getState().expire();
      throw new ApiError(401, 'UNAUTHORIZED', 'Your session expired. Please sign in again.');
    }
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null);
  if (!res.ok) throw ApiError.fromBody(res.status, json);
  return json as T;
}
