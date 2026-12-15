/** The error body of the studio API: `{error: {code, message, details}}`. */
export interface ApiErrorBody {
  error?: { code?: string; message?: string; details?: unknown };
  detail?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, body: ApiErrorBody | undefined) {
    const error = body?.error;
    super(error?.message ?? ApiError.fallbackMessage(status, body));
    this.name = 'ApiError';
    this.status = status;
    this.code = error?.code ?? `http_${status}`;
    this.details = error?.details ?? body?.detail;
  }

  get isUnauthenticated(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  private static fallbackMessage(status: number, body: ApiErrorBody | undefined): string {
    if (status === 422 && Array.isArray(body?.detail)) return 'The request has invalid fields.';
    if (status === 0) return 'Studio is not reachable.';
    return `Request failed (HTTP ${status}).`;
  }
}
