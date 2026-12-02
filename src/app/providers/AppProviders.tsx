import type { QueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { Toaster } from '@/components/ui';

import { I18nProvider } from './I18nProvider';
import { QueryProvider } from './QueryProvider';
import { ThemeProvider } from './ThemeProvider';

interface AppProvidersProps {
  children: ReactNode;
  /** Injected by tests; production uses the shared client. */
  queryClient?: QueryClient;
}

/**
 * Single composition point for global providers. Order (outer → inner):
 * server state → language/direction → theme, with the toast outlet inside them
 * (so toasts are translated, directional and themed). Add global providers here only.
 */
export function AppProviders({ children, queryClient }: AppProvidersProps) {
  return (
    <QueryProvider client={queryClient}>
      <I18nProvider>
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </I18nProvider>
    </QueryProvider>
  );
}
