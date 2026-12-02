import { RotateCw } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, useRouteError } from 'react-router';

import NotFoundPage from '@/app/pages/NotFoundPage';
import { ErrorState } from '@/components/feedback';
import { logger } from '@/lib/utils/logger';

/**
 * Catches errors thrown while rendering or loading any route below it,
 * including failed lazy-chunk downloads after a new deployment.
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const { t } = useTranslation();

  useEffect(() => {
    logger.error('Route error', error);
  }, [error]);

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />;
  }

  return (
    <ErrorState
      title={t('feedback.errorTitle')}
      description={t('feedback.errorDescription')}
      action={
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <RotateCw aria-hidden className="size-4" />
          {t('feedback.reload')}
        </button>
      }
    />
  );
}
