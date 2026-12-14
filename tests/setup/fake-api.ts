import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import { httpClient } from '@/lib/axios';

/*
 * A fake backend at the HTTP adapter level: requests go through the real
 * client, interceptors, envelope parsing and auth refresh; only the network
 * is replaced. Responses follow the Swagger envelopes.
 */

export interface FakeRequest {
  method: string;
  path: string;
  params: unknown;
  body: unknown;
  authorization: string | null;
  /** The request's `Accept-Language` (the interface language), or null. */
  language: string | null;
}

export interface FakeResponse {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

type Handler = (request: FakeRequest) => FakeResponse | Promise<FakeResponse>;
type RouteValue = Handler | FakeResponse | (Handler | FakeResponse)[];

const originalAdapter = httpClient.defaults.adapter;

/**
 * Answers every test gets unless it gives its own: the header bell of the app
 * shell reads the unread count on every signed-in page (no notification yet).
 */
const DEFAULT_ROUTES: Record<string, RouteValue> = {
  'GET /notifications/unread-count': {
    status: 200,
    body: { success: true, data: { unreadCount: 0 }, requestId: 'test-request' },
  },
};

export function mockApi(routes: Record<string, RouteValue>) {
  const calls: FakeRequest[] = [];
  const queues = new Map<string, Handler | FakeResponse | (Handler | FakeResponse)[]>(
    Object.entries({ ...DEFAULT_ROUTES, ...routes }).map(([key, value]) => [
      key,
      Array.isArray(value) ? [...value] : value,
    ]),
  );

  const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    const method = (config.method ?? 'get').toUpperCase();
    const path = (config.url ?? '').split('?')[0] ?? '';
    const authorization = config.headers.get('Authorization');
    const language = config.headers.get('Accept-Language');
    const request: FakeRequest = {
      method,
      path,
      params: config.params,
      body: typeof config.data === 'string' ? (JSON.parse(config.data) as unknown) : config.data,
      authorization: typeof authorization === 'string' ? authorization : null,
      language: typeof language === 'string' ? language : null,
    };
    calls.push(request);

    const key = `${method} ${path}`;
    const entry = queues.get(key);
    let handler: Handler | FakeResponse | undefined;
    if (Array.isArray(entry)) handler = entry.length > 1 ? entry.shift() : entry[0];
    else handler = entry;

    const result: FakeResponse = handler
      ? typeof handler === 'function'
        ? await handler(request)
        : handler
      : apiError(501, 'NOT_MOCKED', { message: `No fake for ${key}` });

    const response: AxiosResponse = {
      data: result.body ?? '',
      status: result.status,
      statusText: String(result.status),
      headers: result.headers ?? {},
      config,
    };

    if (result.status >= 400) {
      throw new AxiosError(
        `Request failed with status code ${result.status}`,
        result.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        response,
      );
    }
    return response;
  };

  httpClient.defaults.adapter = adapter;

  return {
    calls,
    callsTo: (key: string) => calls.filter((call) => `${call.method} ${call.path}` === key),
  };
}

export function restoreApi(): void {
  httpClient.defaults.adapter = originalAdapter;
}

export const ok = (data: unknown, meta?: unknown): FakeResponse => ({
  status: 200,
  body: { success: true, data, ...(meta === undefined ? {} : { meta }), requestId: 'test-request' },
});

export const created = (data: unknown): FakeResponse => ({
  status: 201,
  body: { success: true, data, requestId: 'test-request' },
});

export const noContent = (): FakeResponse => ({ status: 204 });

export function apiError(
  status: number,
  code: string,
  extra: { message?: string; details?: unknown; headers?: Record<string, string> } = {},
): FakeResponse {
  return {
    status,
    headers: extra.headers ?? {},
    body: {
      success: false,
      error: {
        code,
        message: extra.message ?? `Server message for ${code}`,
        locale: 'en',
        requestId: 'test-request',
        ...(extra.details === undefined ? {} : { details: extra.details }),
      },
    },
  };
}
