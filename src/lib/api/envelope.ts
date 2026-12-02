import type { AxiosRequestConfig } from 'axios';

import { http } from '@/lib/axios';

/** Success envelope documented for every QSMS endpoint. */
export interface ApiSuccess<TData, TMeta = undefined> {
  success: true;
  data: TData;
  meta?: TMeta;
  requestId?: string;
}

/** `meta` of every paginated list. */
export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<TItem> {
  items: TItem[];
  meta: PaginationMeta;
}

/** API page size cap (larger values are silently capped by the backend). */
export const MAX_PAGE_SIZE = 100;

/**
 * Envelope-aware helpers on top of the generic HTTP client. Feature `api/`
 * modules use these so components only ever see unwrapped `data`.
 */
export const api = {
  get: <TData>(url: string, config?: AxiosRequestConfig) =>
    http.get<ApiSuccess<TData>>(url, config).then((body) => body.data),

  getPage: <TItem>(url: string, config?: AxiosRequestConfig): Promise<Paginated<TItem>> =>
    http.get<ApiSuccess<TItem[], PaginationMeta>>(url, config).then((body) => ({
      items: body.data,
      meta: body.meta ?? {
        page: 1,
        pageSize: body.data.length,
        total: body.data.length,
        totalPages: 1,
      },
    })),

  post: <TData, TBody = unknown>(url: string, body?: TBody, config?: AxiosRequestConfig) =>
    http.post<ApiSuccess<TData>, TBody>(url, body, config).then((response) => response.data),

  put: <TData, TBody = unknown>(url: string, body?: TBody, config?: AxiosRequestConfig) =>
    http.put<ApiSuccess<TData>, TBody>(url, body, config).then((response) => response.data),

  patch: <TData, TBody = unknown>(url: string, body?: TBody, config?: AxiosRequestConfig) =>
    http.patch<ApiSuccess<TData>, TBody>(url, body, config).then((response) => response.data),

  delete: <TData>(url: string, config?: AxiosRequestConfig) =>
    http.delete<ApiSuccess<TData>>(url, config).then((response) => response.data),

  /** For `204 No Content` answers. */
  postNoContent: <TBody = unknown>(url: string, body?: TBody, config?: AxiosRequestConfig) =>
    http.post<unknown, TBody>(url, body, config).then(() => undefined),

  /** For `204 No Content` answers. */
  deleteNoContent: (url: string, config?: AxiosRequestConfig) =>
    http.delete<unknown>(url, config).then(() => undefined),
};

/**
 * Loads every page of a paginated list. Only for short reference lists
 * that a selector must search in full; `maxPages` guards against runaway loops.
 */
export async function fetchAllPages<TItem>(
  loadPage: (page: number) => Promise<Paginated<TItem>>,
  maxPages = 20,
): Promise<TItem[]> {
  const items: TItem[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const result = await loadPage(page);
    items.push(...result.items);
    if (page >= result.meta.totalPages || result.items.length === 0) break;
  }
  return items;
}
