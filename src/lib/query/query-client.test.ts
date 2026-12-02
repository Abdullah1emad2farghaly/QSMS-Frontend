import { describe, expect, it } from 'vitest';

import { HttpError } from '@/lib/axios';

import { shouldRetry } from './query-client';

const httpError = (status: number) => new HttpError({ message: 'x', kind: 'http', status });

describe('shouldRetry', () => {
  it('never retries client errors except 408 and 429', () => {
    expect(shouldRetry(0, httpError(400))).toBe(false);
    expect(shouldRetry(0, httpError(404))).toBe(false);
    expect(shouldRetry(0, httpError(408))).toBe(true);
    expect(shouldRetry(0, httpError(429))).toBe(true);
  });

  it('retries server and network errors up to the limit', () => {
    expect(shouldRetry(0, httpError(503))).toBe(true);
    expect(shouldRetry(1, new HttpError({ message: 'x', kind: 'network' }))).toBe(true);
    expect(shouldRetry(2, httpError(503))).toBe(false);
  });

  it('never retries canceled requests', () => {
    expect(shouldRetry(0, new HttpError({ message: 'x', kind: 'canceled' }))).toBe(false);
  });
});
