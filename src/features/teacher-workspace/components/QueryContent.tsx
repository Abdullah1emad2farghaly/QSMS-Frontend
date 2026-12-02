import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';

/** The parts of a TanStack Query result a dashboard section reads. */
export interface SectionQuery<TData> {
  data: TData | undefined;
  error: unknown;
  isError: boolean;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
}

interface QueryContentProps<TData> {
  query: SectionQuery<TData>;
  /** Shown when the section has nothing to show because its request failed. */
  errorTitle: string;
  /** Shown while the first answer is loading. */
  skeleton: ReactNode;
  children: (data: TData) => ReactNode;
}

/**
 * The states of one dashboard section, each section on its own: a skeleton
 * while loading, the failure with a retry (never zeros or an empty list in its
 * place), the data, and, when a later refresh fails, the data that was loaded
 * before with a warning that says so.
 */
export function QueryContent<TData>({
  query,
  errorTitle,
  skeleton,
  children,
}: QueryContentProps<TData>) {
  const { t } = useTranslation('teacherWorkspace');
  const retry = (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => void query.refetch()}
      loading={query.isFetching}
    >
      {query.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
      {t('actions.retry', { ns: 'common' })}
    </Button>
  );

  if (query.data === undefined) {
    if (query.isError) {
      return (
        <Alert tone="danger" title={errorTitle} action={retry}>
          {getErrorMessage(query.error)}
        </Alert>
      );
    }
    return skeleton;
  }

  return (
    <>
      {query.isError ? (
        <Alert tone="warning" title={t('dashboard.stale')} action={retry} className="mb-4">
          {getErrorMessage(query.error)}
        </Alert>
      ) : null}
      {children(query.data)}
    </>
  );
}
