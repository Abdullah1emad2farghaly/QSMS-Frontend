import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { lazy, Suspense, type ReactNode } from 'react';

import { appConfig } from '@/app/config/app.config';
import { queryClient as defaultQueryClient } from '@/lib/query';

// `import.meta.env.DEV` is statically replaced, so devtools are tree-shaken from production.
const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((module) => ({
        default: module.ReactQueryDevtools,
      })),
    )
  : null;

interface QueryProviderProps {
  children: ReactNode;
  /** Override for tests; production uses the shared client. */
  client?: QueryClient;
}

export function QueryProvider({ children, client = defaultQueryClient }: QueryProviderProps) {
  return (
    <QueryClientProvider client={client}>
      {children}
      {ReactQueryDevtools && appConfig.enableQueryDevtools ? (
        <Suspense fallback={null}>
          <ReactQueryDevtools buttonPosition="bottom-left" />
        </Suspense>
      ) : null}
    </QueryClientProvider>
  );
}
