import { MutationCache, QueryCache, QueryClient, type DefaultOptions } from '@tanstack/react-query';

import { isHttpError } from '@/lib/axios';
import { logger } from '@/lib/utils/logger';

/** Reusable `staleTime` presets. Pick by how quickly the data changes. */
export const STALE_TIME = {
  none: 0,
  short: 30_000,
  default: 60_000,
  long: 5 * 60_000,
  static: Number.POSITIVE_INFINITY,
} as const;

const MAX_RETRIES = 2;
const RETRYABLE_CLIENT_STATUSES = new Set([408, 429]);

/** Retries transient failures only. 4xx responses (except 408/429) are never retried. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (isHttpError(error)) {
    if (error.kind === 'canceled') return false;
    if (error.isClientError && !RETRYABLE_CLIENT_STATUSES.has(error.status ?? 0)) return false;
  }
  return failureCount < MAX_RETRIES;
}

export const defaultQueryOptions = {
  queries: {
    staleTime: STALE_TIME.default,
    gcTime: 5 * 60_000,
    retry: shouldRetry,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  },
  mutations: {
    retry: false,
  },
} satisfies DefaultOptions;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: defaultQueryOptions,
    queryCache: new QueryCache({
      onError: (error, query) => logger.error('Query failed', { queryKey: query.queryKey, error }),
    }),
    mutationCache: new MutationCache({
      onError: (error) => logger.error('Mutation failed', error),
    }),
  });
}

/** Application-wide client. Tests create their own via `createQueryClient` or test utils. */
export const queryClient = createQueryClient();
