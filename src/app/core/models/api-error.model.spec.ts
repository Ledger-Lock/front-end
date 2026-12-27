import { HttpErrorResponse } from '@angular/common/http';
import { ApiError, isApiError, normalizeHttpError } from './api-error.model';

describe('normalizeHttpError', () => {
  it('returns an existing ApiError unchanged', () => {
    const existing = new ApiError(409, 'Conflict');
    expect(normalizeHttpError(existing)).toBe(existing);
    expect(isApiError(existing)).toBe(true);
  });

  it('extracts message from simple { error } payloads', () => {
    const response = new HttpErrorResponse({
      status: 401,
      error: { error: 'Invalid credentials' },
    });

    const normalized = normalizeHttpError(response);
    expect(normalized.status).toBe(401);
    expect(normalized.message).toBe('Invalid credentials');
  });

  it('extracts detail, title, and errorCode from RFC 7807 ProblemDetail payloads', () => {
    const response = new HttpErrorResponse({
      status: 400,
      error: {
        title: 'Bad Request',
        detail: 'meterNumber has an invalid format',
        errorCode: 'VALIDATION_ERROR',
      },
    });

    const normalized = normalizeHttpError(response);
    expect(normalized.status).toBe(400);
    expect(normalized.message).toBe('meterNumber has an invalid format');
    expect(normalized.title).toBe('Bad Request');
    expect(normalized.errorCode).toBe('VALIDATION_ERROR');
  });

  it('falls back to title when detail is missing and handles string bodies', () => {
    const titleOnly = new HttpErrorResponse({
      status: 422,
      error: { title: 'Unprocessable Entity' },
    });
    expect(normalizeHttpError(titleOnly).message).toBe(
      'This request could not be processed due to account or payment rules.',
    );

    const stringBody = new HttpErrorResponse({
      status: 502,
      error: 'Bad Gateway',
    });
    expect(normalizeHttpError(stringBody).message).toBe(
      'The biller or payment service is temporarily unavailable. Please try again shortly.',
    );
  });

  it('extracts friendly messages from HTTP 422 PaymentView rejections', () => {
    const insufficientFunds = new HttpErrorResponse({
      status: 422,
      error: {
        id: 'pay-1',
        paymentReference: 'LL-123',
        status: 'REJECTED',
        rejectionCode: 'INSUFFICIENT_FUNDS',
        rejectionMessage: 'Wallet has insufficient available funds',
        stateHistory: [],
        ledgerEntries: [],
      },
    });

    const normalized = normalizeHttpError(insufficientFunds);
    expect(normalized.status).toBe(422);
    expect(normalized.errorCode).toBe('INSUFFICIENT_FUNDS');
    expect(normalized.message).toBe(
      'Your available wallet balance is too low to cover this payment and its service fee.',
    );
  });

  it('maps fraud rejection and backend error codes to friendly copy', () => {
    const cases: [string, string][] = [
      ['DAILY_LIMIT_EXCEEDED', 'daily payment limit'],
      ['SINGLE_TXN_MIN_BELOW', 'minimum allowed'],
      ['SINGLE_TXN_MAX_EXCEEDED', 'maximum allowed'],
      ['VELOCITY_LIMIT_EXCEEDED', 'too many payment attempts'],
      ['ACCOUNT_BLOCKED', 'temporarily restricted'],
      ['ACCOUNT_INACTIVE', 'account is inactive'],
      ['BILLER_TIMEOUT', 'took too long'],
      ['BILLER_UNAVAILABLE', 'temporarily unavailable'],
      ['INQUIRY_NOT_SUPPORTED', 'does not support'],
      ['IDEMPOTENCY_CONFLICT', 'already used with different'],
    ];

    for (const [code, expectedSnippet] of cases) {
      const response = new HttpErrorResponse({
        status: 422,
        error: { errorCode: code, detail: 'Raw technical detail' },
      });
      expect(normalizeHttpError(response).message.toLowerCase()).toContain(expectedSnippet);
    }
  });

  it('surfaces specific field validation errors from ProblemDetail.errors', () => {
    const response = new HttpErrorResponse({
      status: 400,
      error: {
        title: 'Bad Request',
        detail: 'Invalid request body',
        errorCode: 'VALIDATION_ERROR',
        errors: ['billAmount must be greater than 0', 'billerCode must not be blank'],
      },
    });

    const normalized = normalizeHttpError(response);
    expect(normalized.message).toContain('billAmount must be greater than 0');
    expect(normalized.message).toContain('billerCode must not be blank');
  });

  it('never leaks raw HTTP status codes or URLs on empty-body or Spring default errors', () => {
    const springForbidden = new HttpErrorResponse({
      status: 403,
      error: { status: 403, error: 'Forbidden', path: '/api/v1/admin/accounts' },
    });
    const normalized403 = normalizeHttpError(springForbidden);
    expect(normalized403.message).toBe('You do not have permission to perform this action.');

    const empty500 = new HttpErrorResponse({
      status: 500,
      statusText: 'Internal Server Error',
      url: 'http://localhost:8080/api/v1/payments',
    });
    const normalized500 = normalizeHttpError(empty500);
    expect(normalized500.message).toBe(
      'Something went wrong on our side. Please try again in a moment.',
    );
    expect(normalized500.message).not.toContain('500');
    expect(normalized500.message).not.toContain('Http failure');
  });

  it('handles network errors, plain Error instances, and unknown values', () => {
    const networkResponse = new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' });
    const normalized = normalizeHttpError(networkResponse);
    expect(normalized.status).toBe(0);
    expect(normalized.errorCode).toBe('NETWORK_ERROR');

    expect(normalizeHttpError(new Error('Boom')).message).toBe('Boom');
    expect(normalizeHttpError('raw-unknown').message).toBe('An unexpected error occurred.');
  });
});
