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
    expect(normalizeHttpError(titleOnly).message).toBe('Unprocessable Entity');

    const stringBody = new HttpErrorResponse({
      status: 502,
      error: 'Bad Gateway',
    });
    expect(normalizeHttpError(stringBody).message).toBe('Bad Gateway');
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
