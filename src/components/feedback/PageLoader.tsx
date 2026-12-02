import { LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface PageLoaderProps {
  /** Accessible label; defaults to the translated "Loading…". */
  label?: string;
}

/** Full-viewport loading state for route transitions and lazy chunks. */
export function PageLoader({ label }: PageLoaderProps) {
  const { t } = useTranslation();

  return (
    <div role="status" aria-live="polite" className="flex min-h-dvh items-center justify-center">
      <LoaderCircle aria-hidden className="size-8 animate-spin text-muted-foreground" />
      <span className="sr-only">{label ?? t('feedback.loading')}</span>
    </div>
  );
}
