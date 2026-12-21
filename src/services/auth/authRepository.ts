import type { AuthSession, SignInInput, SignUpInput } from '../../types/auth';

/**
 * Port for authentication (Dependency Inversion): the store and screens depend on this,
 * never on fetch, cookies or localStorage directly.
 * Errors are `ApiError`s with the same codes as the backend (INVALID_CREDENTIALS, CONFLICT, VALIDATION_ERROR…).
 */
export interface AuthRepository {
  readonly kind: 'api' | 'local';
  register(input: SignUpInput): Promise<AuthSession>;
  login(input: SignInInput): Promise<AuthSession>;
  /** New access token from the refresh token (HTTP-only cookie in API mode). */
  refresh(): Promise<AuthSession>;
  logout(): Promise<void>;
  demo(): Promise<AuthSession>;
  forgotPassword(email: string): Promise<string>;
}
