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

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseObjectBody(status: number, body: Record<string, unknown>): ApiError | null {
  const simpleMessage = nonEmptyString((body as SimpleErrorPayload).error);
  if (simpleMessage) {
    return new ApiError(status, simpleMessage, { raw: body });
  }

  const problem = body as ProblemDetailPayload;
  const detail = nonEmptyString(problem.detail);
  const title = nonEmptyString(problem.title);
  const errorCode = nonEmptyString(problem.errorCode);
  const message = detail ?? title;

  if (!message) {
    return null;
  }
  return new ApiError(status, message, { errorCode, title, raw: body });
}

function fromHttpErrorResponse(error: HttpErrorResponse): ApiError {
  if (error.status === 0) {
    return new ApiError(0, 'Unable to reach Ledger Lock servers. Check your connection.', {
      errorCode: 'NETWORK_ERROR',
      raw: error,
    });
  }

  const body: unknown = error.error;
  if (body && typeof body === 'object') {
    const parsed = parseObjectBody(error.status, body as Record<string, unknown>);
    if (parsed) {
      return parsed;
    }
  }

  const textBody = nonEmptyString(body);
  if (textBody) {
    return new ApiError(error.status, textBody, { raw: body });
  }

  return new ApiError(error.status, error.message || `Request failed (${error.status})`, {
    raw: error,
  });
}

export function normalizeHttpError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }
  if (error instanceof HttpErrorResponse) {
    return fromHttpErrorResponse(error);
  }
  if (error instanceof Error) {
    return new ApiError(0, error.message, { raw: error });
  }
  return new ApiError(0, 'An unexpected error occurred.', { raw: error });
}
