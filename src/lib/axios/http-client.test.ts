import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';

import { createHttpClient } from './http-client';
import { HttpError } from './http-error';

// A custom adapter replaces the network layer, so no real requests are made.
// `unknown` already covers promises; the adapter awaits whatever the handler returns.
function clientRespondingWith(handler: (config: InternalAxiosRequestConfig) => unknown) {
  return createHttpClient({
    adapter: async (config) => ({
      data: await handler(config),
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }),
  });
}

afterEach(() => {
  document.documentElement.lang = 'en';
});

describe('createHttpClient', () => {
  it('uses the environment base URL and timeout', () => {
    const client = createHttpClient();
    expect(client.defaults.baseURL).toBe('http://localhost/api');
    expect(client.defaults.timeout).toBe(15_000);
  });

  it('forwards the document language as Accept-Language', async () => {
    document.documentElement.lang = 'ar';
    const client = clientRespondingWith((config) => config.headers.get('Accept-Language'));

    const response = await client.get<string>('/echo');
    expect(response.data).toBe('ar');
  });

  it('rejects with a normalized HttpError', async () => {
    const client = createHttpClient({
      adapter: (config) =>
        Promise.reject(
          new AxiosError('fail', AxiosError.ERR_BAD_RESPONSE, config, null, {
            status: 503,
            statusText: 'Service Unavailable',
            data: null,
            headers: {},
            config,
          }),
        ),
    });

    const error: unknown = await client.get('/fail').catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(503);
    expect((error as HttpError).isServerError).toBe(true);
  });
});
