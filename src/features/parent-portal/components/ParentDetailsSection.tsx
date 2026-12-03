import type { UseQueryResult } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { DetailRow, DetailSection } from '@/components/shared';
import { Alert, Skeleton } from '@/components/ui';
import { AddressDetails, type Parent } from '@/features/parents';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

import { SectionRetry } from './SectionRetry';

/**
 * The caller's own record as `GET /parents/me` returns it: name, phone, the
 * current address (the area follows the school that registered the Parent)
 * and how many schools the Parent is linked to now. Read only: in V1 only the
 * school changes these details. School names are not shown: no endpoint open
 * to a Parent returns them.
 */
export function ParentDetailsSection({
  query,
  language,
}: {
  query: UseQueryResult<Parent>;
  language: string;
}) {
  const { t } = useTranslation('parentPortal');
  const retry = <SectionRetry onRetry={() => void query.refetch()} retrying={query.isFetching} />;
  const parent = query.data;

  return (
    <DetailSection
      headingId="parent-details"
      title={t('dashboard.details.heading')}
      description={t('dashboard.details.description')}
    >
      {parent === undefined ? (
        query.isError ? (
          <div className="p-5">
            <Alert tone="danger" title={t('dashboard.details.errorTitle')} action={retry}>
              {getErrorMessage(query.error)}
            </Alert>
          </div>
        ) : (
          <div role="status" className="space-y-3 p-5">
            <span className="sr-only">{t('dashboard.loading')}</span>
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        )
      ) : (
        <>
          {query.isError ? (
            <div className="px-5 pt-4">
              <Alert tone="warning" title={t('dashboard.stale')} action={retry}>
                {getErrorMessage(query.error)}
              </Alert>
            </div>
          ) : null}
          <dl className="divide-y divide-border">
            <DetailRow label={t('dashboard.details.name')}>{parent.name}</DetailRow>
            <DetailRow label={t('dashboard.details.phone')}>
              <bdi dir="ltr">{parent.phone}</bdi>
            </DetailRow>
            <AddressDetails address={parent.address} language={language} />
            <DetailRow label={t('dashboard.details.schools')}>
              {t('dashboard.details.schoolsCount', {
                count: parent.schoolIds.length,
                formatted: formatNumber(parent.schoolIds.length, language),
              })}
            </DetailRow>
          </dl>
          <p className="flex gap-2 border-t border-border px-5 py-3 text-xs text-pretty text-muted-foreground">
            <Info aria-hidden className="mt-px size-3.5 shrink-0" />
            {t('dashboard.details.readOnly')}
          </p>
        </>
      )}
    </DetailSection>
  );
}
