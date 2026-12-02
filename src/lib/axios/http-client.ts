import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type CreateAxiosDefaults,
} from 'axios';

import { env } from '@/lib/env';

import { applyDefaultInterceptors } from './interceptors';

/**
 * Creates a configured Axios instance. Use the shared `httpClient` unless a
 * genuinely different base configuration is required (e.g. another origin).
 */
export function createHttpClient(config: CreateAxiosDefaults = {}): AxiosInstance {
  const instance = axios.create({
    baseURL: env.VITE_API_BASE_URL,
    timeout: env.VITE_API_TIMEOUT_MS,
    headers: { Accept: 'application/json' },
    ...config,
  });

  applyDefaultInterceptors(instance);

  return instance;
}

/** Shared Axios instance. Rejects only with `HttpError`. */
export const httpClient = createHttpClient();

/**
 * Thin typed helpers that unwrap `response.data`. Feature `api/` modules
 * call these; components never call HTTP directly.
 *
 * @example
 *   export const getThing = (id: string) => http.get<Thing>(`/things/${id}`);
 */
export const http = {
  get: <TResponse>(url: string, config?: AxiosRequestConfig) =>
    httpClient.get<TResponse>(url, config).then((response) => response.data),

  delete: <TResponse = void>(url: string, config?: AxiosRequestConfig) =>
    httpClient.delete<TResponse>(url, config).then((response) => response.data),

  post: <TResponse, TBody = unknown>(url: string, body?: TBody, config?: AxiosRequestConfig) =>
    httpClient.post<TResponse>(url, body, config).then((response) => response.data),

  put: <TResponse, TBody = unknown>(url: string, body?: TBody, config?: AxiosRequestConfig) =>
    httpClient.put<TResponse>(url, body, config).then((response) => response.data),

  patch: <TResponse, TBody = unknown>(url: string, body?: TBody, config?: AxiosRequestConfig) =>
    httpClient.patch<TResponse>(url, body, config).then((response) => response.data),
};
