import { ArrowLeft, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ErrorState } from '@/components/feedback';
import { PageContainer } from '@/components/shared';

const backLinkClassName =
  'inline-flex h-11 items-center gap-2 rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * A school that does not exist, or that belongs to another organization (403,
 * or an `organizationId` other than the active one): never shown.
 */
export function SchoolUnavailable({ backTo, backLabel }: { backTo: string; backLabel: string }) {
  const { t } = useTranslation('schools');
  return (
    <PageContainer>
      <ErrorState
        fullScreen={false}
        icon={SearchX}
        title={t('details.notFoundTitle')}
        description={t('details.notFoundDescription')}
        action={
          <Link to={backTo} className={backLinkClassName}>
            <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
            {backLabel}
          </Link>
        }
      />
    </PageContainer>
  );
}
