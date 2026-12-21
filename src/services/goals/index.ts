import { API_BASE_URL } from '../../config/app';
import type { GoalsRepository } from './goalsRepository';
import { HttpGoalsRepository } from './httpGoalsRepository';
import { LocalGoalsRepository } from './localGoalsRepository';

/** Composition root: the backend when VITE_API_URL is set, browser storage otherwise. */
export const goalsRepository: GoalsRepository = API_BASE_URL ? new HttpGoalsRepository() : new LocalGoalsRepository();

export { ApiError } from './errors';
export type { GoalsRepository } from './goalsRepository';
