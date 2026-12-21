import { API_BASE_URL } from '../../config/app';
import type { AuthSession, SignInInput, SignUpInput } from '../../types/auth';
import { ApiError } from '../goals/errors';
import type { AuthRepository } from './authRepository';

/**
 * FastAPI `/api/v1/auth`. The refresh token lives only in an HTTP-only cookie (`credentials: 'include'`),
 * so JavaScript never sees it; the access token is kept in memory by the auth store.
 */
export class HttpAuthRepository implements AuthRepository {
  readonly kind = 'api' as const;
  private readonly base: string;

  constructor(baseUrl = API_BASE_URL) {
    this.base = `${baseUrl}/api/v1/auth`;
  }

  private async post<T>(path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.base + path, {
        method: 'POST', credentials: 'include',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the WalletAI server. Check your connection and try again.');
    }
    if (res.status === 204) return undefined as T;
    const json = await res.json().catch(() => null);
    if (!res.ok) throw ApiError.fromBody(res.status, json);
    return json as T;
  }

  register(input: SignUpInput) { return this.post<AuthSession>('/register', input); }
  login(input: SignInInput) { return this.post<AuthSession>('/login', input); }
  refresh() { return this.post<AuthSession>('/refresh'); }
  logout() { return this.post<void>('/logout'); }
  demo() { return this.post<AuthSession>('/demo'); }
  async forgotPassword(email: string) { return (await this.post<{ message: string }>('/forgot-password', { email })).message; }
}
