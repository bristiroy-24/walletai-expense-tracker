import type { ApiErrorBody } from '../../types/goal';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: { field: string; message: string }[];

  constructor(status: number, code: string, message: string, details: { field: string; message: string }[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static fromBody(status: number, body: Partial<ApiErrorBody> | null): ApiError {
    const e = body?.error;
    return new ApiError(status, e?.code ?? 'UNKNOWN', e?.message ?? `Request failed (${status})`, e?.details ?? []);
  }

  /** Map of field → message, for showing errors next to form inputs. */
  get fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.filter((d) => d.field).map((d) => [d.field, d.message]));
  }
}
