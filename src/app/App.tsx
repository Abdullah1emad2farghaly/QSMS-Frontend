import { initAuth } from '@/features/auth';
import { releasePushOnSignOut } from '@/features/notifications';

import { AppProviders } from './providers/AppProviders';
import { AppRouter } from './router';

// Connects the auth feature to the HTTP client and to other tabs, once, before the first request.
initAuth();
// Removes this browser's Web Push subscription from the account before a deliberate sign-out.
releasePushOnSignOut();

export function App() {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
}
