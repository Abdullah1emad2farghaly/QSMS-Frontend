import { initAuth } from '@/features/auth';

import { AppProviders } from './providers/AppProviders';
import { AppRouter } from './router';

// Connects the auth feature to the HTTP client and to other tabs, once, before the first request.
initAuth();

export function App() {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
}
