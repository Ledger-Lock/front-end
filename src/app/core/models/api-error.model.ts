import { HttpErrorResponse } from '@angular/common/http';

export interface ProblemDetailPayload {
  title?: string;
  detail?: string;
  status?: number;
  errorCode?: string;
  errors?: unknown;
}

export interface SimpleErrorPayload {
  error?: string;
}

interface PaymentRejectionPayload {
  status?: string;
  rejectionCode?: string | null;
  rejectionMessage?: string | null;
  stateHistory?: { reason?: string | null }[];
}

const ERROR_CODE_MESSAGES: Record<string, string> = {
  INSUFFICIENT_FUNDS:
    'Your available wallet balance is too low to cover this payment and its service fee.',
  DAILY_LIMIT_EXCEEDED:
    'This payment exceeds your daily payment limit. Upgrade your verification tier or try a smaller amount.',
  SINGLE_TXN_MIN_BELOW: 'The bill amount is below the minimum allowed for a single payment.',
  SINGLE_TXN_MAX_EXCEEDED: 'The bill amount exceeds the maximum allowed for a single payment.',
  VELOCITY_LIMIT_EXCEEDED:
    'Too many payment attempts in a short period. Please wait a few minutes before trying again.',
  ACCOUNT_BLOCKED: 'Your account is temporarily restricted. Please contact support for assistance.',
  ACCOUNT_INACTIVE: 'Your account is inactive. Please contact support to reactivate it.',
  BILLER_TIMEOUT:
    'The biller took too long to respond. Please check Payment Lookup before retrying.',
  BILLER_UNAVAILABLE:
    'The biller or payment service is temporarily unavailable. Please try again shortly.',
  INQUIRY_NOT_SUPPORTED: 'This biller does not support live bill inquiries.',
  IDEMPOTENCY_CONFLICT: 'This payment request key was already used with different payment details.',
  INVALID_PAYMENT_TRANSITION: 'This payment cannot be updated in its current state.',
};

const GENERIC_RAW_MESSAGES = new Set([
  'invalid request',
  'invalid request body',
  'payment fields rejected',
  'forbidden',
  'unauthorized',
  'conflict',
  'bad request',
  'not found',
  'unprocessable entity',
  'unprocessable content',
  'bad gateway',
  'gateway timeout',
  'service unavailable',
  'internal server error',
]);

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

function extractErrorsList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((item) => nonEmptyString(item)).filter((item): item is string => Boolean(item));
}

function friendlyStatusFallback(status: number): string {
  switch (status) {
    case 400:
      return 'Some of the details entered are invalid. Please check the form and try again.';
    case 401:
      return 'Your session has expired or your credentials are incorrect. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return "We couldn't find the requested record. Check the reference and try again.";
    case 409:
      return 'This action conflicts with the current state of the account or payment.';
    case 422:
      return 'This request could not be processed due to account or payment rules.';
    case 429:
      return 'Too many requests in a short time. Please wait a moment and try again.';
    case 502:
    case 503:
      return 'The biller or payment service is temporarily unavailable. Please try again shortly.';
    case 504:
      return 'The biller took too long to respond. Please check Payment Lookup before retrying.';
    default:
      return status >= 500
        ? 'Something went wrong on our side. Please try again in a moment.'
        : 'Unable to complete your request. Please try again.';
  }
}

function humanizeMessage(status: number, rawMessage?: string, errorCode?: string): string {
  if (errorCode && ERROR_CODE_MESSAGES[errorCode]) {
    return ERROR_CODE_MESSAGES[errorCode];
  }

  const trimmed = nonEmptyString(rawMessage);
  if (trimmed) {
    const lower = trimmed.toLowerCase();
    if (lower.includes('insufficient available funds') || lower.includes('insufficient funds')) {
      return ERROR_CODE_MESSAGES['INSUFFICIENT_FUNDS'];
    }
    if (!GENERIC_RAW_MESSAGES.has(lower) && !lower.startsWith('http failure response')) {
      return trimmed;
    }
  }

  return friendlyStatusFallback(status);
}

function parsePaymentRejection(status: number, body: Record<string, unknown>): ApiError | null {
  const rejection = body as PaymentRejectionPayload;
  if (rejection.status !== 'REJECTED') {
    return null;
  }

  const errorCode = nonEmptyString(rejection.rejectionCode);
  const lastHistoryReason = Array.isArray(rejection.stateHistory)
    ? nonEmptyString(rejection.stateHistory[rejection.stateHistory.length - 1]?.reason)
    : undefined;
  const rawMessage = nonEmptyString(rejection.rejectionMessage) ?? lastHistoryReason;
  const message = humanizeMessage(status, rawMessage, errorCode);

  return new ApiError(status, message, { errorCode, raw: body });
}

function parseObjectBody(status: number, body: Record<string, unknown>): ApiError | null {
  const paymentRejection = parsePaymentRejection(status, body);
  if (paymentRejection) {
    return paymentRejection;
  }

  const problem = body as ProblemDetailPayload;
  const errorCode = nonEmptyString(problem.errorCode);
  const title = nonEmptyString(problem.title);
  const detail = nonEmptyString(problem.detail);
  const fieldErrors = extractErrorsList(problem.errors);

  if (fieldErrors.length > 0 && (!detail || GENERIC_RAW_MESSAGES.has(detail.toLowerCase()))) {
    return new ApiError(status, fieldErrors.join('. '), { errorCode, title, raw: body });
  }

  const simpleMessage = nonEmptyString((body as SimpleErrorPayload).error);
  if (simpleMessage) {
    return new ApiError(status, humanizeMessage(status, simpleMessage, errorCode), {
      errorCode,
      title,
      raw: body,
    });
  }

  const rawMessage = detail ?? title;
  if (!rawMessage && !errorCode) {
    return null;
  }

  return new ApiError(status, humanizeMessage(status, rawMessage, errorCode), {
    errorCode,
    title,
    raw: body,
  });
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
    return new ApiError(error.status, humanizeMessage(error.status, textBody), { raw: body });
  }

  return new ApiError(error.status, friendlyStatusFallback(error.status), {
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
    if (error.message.toLowerCase().startsWith('http failure response')) {
      return new ApiError(0, 'Unable to complete your request. Please try again.', { raw: error });
    }
    return new ApiError(0, error.message, { raw: error });
  }
  return new ApiError(0, 'An unexpected error occurred.', { raw: error });
}
