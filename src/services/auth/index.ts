import { API_BASE_URL } from '../../config/app';
import type { AuthRepository } from './authRepository';
import { HttpAuthRepository } from './httpAuthRepository';
import { LocalAuthRepository } from './localAuthRepository';

/** Composition root: the FastAPI backend when VITE_API_URL is set, browser-only accounts otherwise. */
export const authRepository: AuthRepository = API_BASE_URL ? new HttpAuthRepository() : new LocalAuthRepository();
export type { AuthRepository } from './authRepository';
