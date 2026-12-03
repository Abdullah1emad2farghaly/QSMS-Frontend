import type { UseQueryResult } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Skeleton } from '@/components/ui';
import type { StudentWithGroup } from '@/features/students';
import { getErrorMessage } from '@/lib/api';

import { orderChildren } from '../utils/children';
import { ChildCard } from './ChildCard';
import { SectionRetry } from './SectionRetry';

function ChildrenSkeleton() {
  const { t } = useTranslation('parentPortal');
  return (
    <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">{t('dashboard.loading')}</span>
      {[0, 1].map((card) => (
        <div key={card} className="space-y-3 rounded-xl border border-border p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}

/**
 * The caller's children (`GET /students/mine`, every page), active first.
 * While loading: a skeleton; on failure: the failure with a retry, never an
 * empty list in its place; when a refresh fails over data already shown, the
 * data stays with a warning.
 */
export function MyChildrenSection({
  query,
  language,
}: {
  query: UseQueryResult<StudentWithGroup[]>;
  language: string;
}) {
  const { t } = useTranslation('parentPortal');
  const retry = <SectionRetry onRetry={() => void query.refetch()} retrying={query.isFetching} />;

  let content: ReactNode;
  if (query.data === undefined) {
    content = query.isError ? (
      <Alert tone="danger" title={t('dashboard.children.errorTitle')} action={retry}>
        {getErrorMessage(query.error)}
      </Alert>
    ) : (
      <ChildrenSkeleton />
    );
  } else {
    const children = orderChildren(query.data);
    content = (
      <>
        {query.isError ? (
          <Alert tone="warning" title={t('dashboard.stale')} action={retry} className="mb-4">
            {getErrorMessage(query.error)}
          </Alert>
        ) : null}
        {children.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title={t('dashboard.children.emptyTitle')}
            description={t('dashboard.children.emptyDescription')}
            className="py-10"
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {children.map((child) => (
              <ChildCard key={child.id} child={child} language={language} />
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <section
      aria-labelledby="parent-children"
      className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-5 min-w-0">
        <h2 id="parent-children" className="text-lg font-semibold">
          {t('dashboard.children.heading')}
        </h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          {t('dashboard.children.description')}
        </p>
      </div>
      {content}
    </section>
  );
}
