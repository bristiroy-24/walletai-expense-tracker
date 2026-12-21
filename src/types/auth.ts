/** Mirrors the backend's `UserOut` / `AuthResponse` (/api/v1/auth). */
export interface AuthUser {
  id: string;
  full_name: string;
  email: string | null;
  currency: string;
}

export interface AuthSession {
  user: AuthUser;
  access_token: string;
  /** seconds */
  expires_in: number;
}

export interface SignInInput { email: string; password: string; remember_me: boolean }
export interface SignUpInput { full_name: string; email: string; password: string }

export const DEMO_EMAIL = 'demo@walletai.app';
