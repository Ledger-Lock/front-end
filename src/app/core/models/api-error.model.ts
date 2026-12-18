import { HttpErrorResponse } from '@angular/common/http';

export interface ProblemDetailPayload {
  title?: string;
  detail?: string;
  status?: number;
  errorCode?: string;
}

export interface SimpleErrorPayload {
  error?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly errorCode?: string;
  readonly title?: string;
  readonly raw?: unknown;

  constructor(
    status: number,
    message: string,
    options?: { errorCode?: string; title?: string; raw?: unknown },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = options?.errorCode;
    this.title = options?.title;
    this.raw = options?.raw;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

export function normalizeHttpError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return new ApiError(0, 'Unable to reach Ledger Lock servers. Check your connection.', {
        errorCode: 'NETWORK_ERROR',
        raw: error,
      });
    }

    const body = error.error;
    if (body && typeof body === 'object') {
      const simple = body as SimpleErrorPayload;
      if (typeof simple.error === 'string' && simple.error.trim().length > 0) {
        return new ApiError(error.status, simple.error.trim(), { raw: body });
      }

      const problem = body as ProblemDetailPayload;
      const detail =
        typeof problem.detail === 'string' && problem.detail.trim().length > 0
          ? problem.detail.trim()
          : undefined;
      const title =
        typeof problem.title === 'string' && problem.title.trim().length > 0
          ? problem.title.trim()
          : undefined;
      const errorCode =
        typeof problem.errorCode === 'string' && problem.errorCode.trim().length > 0
          ? problem.errorCode.trim()
          : undefined;

      if (detail || title) {
        return new ApiError(error.status, detail ?? title ?? 'Request failed', {
          errorCode,
          title,
          raw: body,
        });
      }
    }

    if (typeof body === 'string' && body.trim().length > 0) {
      return new ApiError(error.status, body.trim(), { raw: body });
    }

    return new ApiError(error.status, error.message || `Request failed (${error.status})`, {
      raw: error,
    });
  }

  if (error instanceof Error) {
    return new ApiError(0, error.message, { raw: error });
  }

  return new ApiError(0, 'An unexpected error occurred.', { raw: error });
}
