import { AxiosError, AxiosHeaders, CanceledError } from 'axios';
import { describe, expect, it } from 'vitest';

import { HttpError, toHttpError } from './http-error';

describe('toHttpError', () => {
  it('maps a response error to kind "http" with status and body', () => {
    const config = { headers: new AxiosHeaders() };
    const response = { status: 404, statusText: 'Not Found', data: { a: 1 }, headers: {}, config };
    const error = toHttpError(
      new AxiosError('fail', AxiosError.ERR_BAD_REQUEST, config, null, response),
    );

    expect(error).toBeInstanceOf(HttpError);
    expect(error.kind).toBe('http');
    expect(error.status).toBe(404);
    expect(error.data).toEqual({ a: 1 });
    expect(error.isClientError).toBe(true);
    expect(error.isServerError).toBe(false);
  });

  it('distinguishes timeouts, network failures and cancellations', () => {
    expect(toHttpError(new AxiosError('t', 'ECONNABORTED')).kind).toBe('timeout');
    expect(toHttpError(new AxiosError('n', AxiosError.ERR_NETWORK)).kind).toBe('network');
    expect(toHttpError(new CanceledError()).kind).toBe('canceled');
  });

  it('wraps unknown errors and passes HttpError through unchanged', () => {
    const existing = new HttpError({ message: 'x', kind: 'http', status: 500 });
    expect(toHttpError(existing)).toBe(existing);

    const unknown = toHttpError(new Error('boom'));
    expect(unknown.kind).toBe('unknown');
    expect(unknown.message).toBe('boom');
    expect(unknown.status).toBeNull();
  });
});

describe('toHttpError: API error envelope', () => {
  const config = { headers: new AxiosHeaders() };
  const fail = (status: number, data: unknown, headers: Record<string, string> = {}) =>
    toHttpError(
      new AxiosError('fail', AxiosError.ERR_BAD_REQUEST, config, null, {
        status,
        statusText: '',
        data,
        headers,
        config,
      }),
    );

  it('reads the stable code, localized message and field errors', () => {
    const error = fail(400, {
      success: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Invalid input',
        locale: 'en',
        requestId: 'req-1',
        details: { fields: [{ field: 'applicant.phone', code: 'INVALID', message: 'Bad phone' }] },
      },
    });

    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.serverMessage).toBe('Invalid input');
    expect(error.requestId).toBe('req-1');
    expect(error.fieldErrors).toEqual([
      { field: 'applicant.phone', code: 'INVALID', message: 'Bad phone' },
    ]);
  });

  it('accepts the plain-array details used by address errors', () => {
    const error = fail(400, {
      success: false,
      error: {
        code: 'INVALID_ORGANIZATION_ADDRESS',
        message: 'x',
        locale: 'en',
        details: [{ field: 'organization.administrativeUnitId', code: 'X' }],
      },
    });
    expect(error.fieldErrors).toEqual([
      { field: 'organization.administrativeUnitId', code: 'X', message: null },
    ]);
  });

  it('reads Retry-After on rate-limited answers', () => {
    const error = fail(
      429,
      { success: false, error: { code: 'RATE_LIMITED', message: 'x', locale: 'en' } },
      { 'retry-after': '42' },
    );
    expect(error.retryAfterSeconds).toBe(42);
  });

  it('ignores bodies that are not the documented envelope', () => {
    const error = fail(502, '<html>Bad gateway</html>');
    expect(error.code).toBeNull();
    expect(error.isServerError).toBe(true);
  });
});
