import { ClipboardCheck, MapPinned, Power, PowerOff, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, Skeleton } from '@/components/ui';
import { ORGANIZATION_ROUTES, useActiveOrganizationId } from '@/features/organizations';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { formatDateTime } from '@/lib/utils/format-date';

import { ChangeAddressDialog } from '../components/ChangeAddressDialog';
import { SchoolManagerSection } from '../components/SchoolManagerSection';
import { SchoolLocationSection } from '../components/SchoolLocationSection';
import { DetailRow, SchoolSection } from '../components/SchoolSection';
import { SchoolStatusBadge } from '../components/SchoolStatusBadge';
import { StatusChangeDialog } from '../components/StatusChangeDialog';
import { SchoolUnavailable } from '../components/SchoolUnavailable';
import { useSchool } from '../hooks/useSchools';
import type { School } from '../types/school.types';
import { canChangeAddress, statusChangeFor } from '../utils/school-display';

function SchoolDetails({ school }: { school: School }) {
  const { t, i18n } = useTranslation('schools');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [dialog, setDialog] = useState<'status' | 'address' | null>(null);
  const change = statusChangeFor(school.status);

  return (
    <PageContainer>
      <PageHeader
        title={school.name}
        meta={
          <>
            <SchoolStatusBadge status={school.status} />
            <bdi dir="ltr" className="text-sm text-muted-foreground tabular-nums">
              {school.code}
            </bdi>
          </>
        }
        actions={
          <>
            {canChangeAddress(school.status) ? (
              <Button variant="secondary" onClick={() => setDialog('address')}>
                <MapPinned aria-hidden className="size-4" />
                {t('address.open')}
              </Button>
            ) : null}
            {change ? (
              <Button
                variant={change === 'deactivate' ? 'danger-outline' : 'primary'}
                onClick={() => setDialog('status')}
              >
                {change === 'deactivate' ? (
                  <PowerOff aria-hidden className="size-4" />
                ) : (
                  <Power aria-hidden className="size-4" />
                )}
                {t(`statusChange.${change}.open`)}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="space-y-6">
        {school.status === 'PENDING' ? (
          <Alert
            tone="warning"
            action={
              <Link
                to={ORGANIZATION_ROUTES.schoolRequest(school.id)}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <ClipboardCheck aria-hidden className="size-4" />
                {t('details.reviewRequest')}
              </Link>
            }
          >
            {t('details.pendingNotice')}
          </Alert>
        ) : null}
        {school.status === 'INACTIVE' ? (
          <Alert tone="info">{t('details.inactiveNotice')}</Alert>
        ) : null}
        {school.status === 'REJECTED' ? (
          <Alert tone="danger" title={t('details.rejectedNotice')}>
            {school.rejectionReason ?? t('details.noReason')}
          </Alert>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <SchoolLocationSection school={school} />

            <SchoolSection headingId="school-record" title={t('details.recordTitle')}>
              <dl className="divide-y divide-border">
                <DetailRow label={t('details.code')}>
                  <bdi dir="ltr">{school.code}</bdi>
                </DetailRow>
                <DetailRow label={t('details.origin')}>
                  {school.applicantUserId === null
                    ? t('details.createdByOrganization')
                    : t('details.submittedBy', {
                        name: school.applicantName ?? t('details.unknownApplicant'),
                      })}
                </DetailRow>
                <DetailRow label={t('details.createdAt')}>
                  {formatDateTime(school.createdAt, language)}
                </DetailRow>
                {school.decidedAt ? (
                  <DetailRow
                    label={t(
                      school.status === 'REJECTED' ? 'details.rejectedAt' : 'details.approvedAt',
                    )}
                  >
                    {formatDateTime(school.decidedAt, language)}
                  </DetailRow>
                ) : null}
                <DetailRow label={t('details.updatedAt')}>
                  {formatDateTime(school.updatedAt, language)}
                </DetailRow>
              </dl>
            </SchoolSection>
          </div>

          <div className="lg:col-span-5">
            <SchoolManagerSection school={school} />
          </div>
        </div>
      </div>

      {change ? (
        <StatusChangeDialog
          school={school}
          change={change}
          open={dialog === 'status'}
          onOpenChange={(open) => setDialog(open ? 'status' : null)}
        />
      ) : null}
      {canChangeAddress(school.status) ? (
        <ChangeAddressDialog
          school={school}
          open={dialog === 'address'}
          onOpenChange={(open) => setDialog(open ? 'address' : null)}
        />
      ) : null}
    </PageContainer>
  );
}

/** One school of the ACTIVE organization (`GET /schools/{id}`). */
export default function SchoolDetailsPage() {
  const { t } = useTranslation('schools');
  const { schoolId = '' } = useParams();
  const organizationId = useActiveOrganizationId();
  const school = useSchool(schoolId);
  const notFound = (
    <SchoolUnavailable backTo={ORGANIZATION_ROUTES.SCHOOLS} backLabel={t('details.backToList')} />
  );

  // Unknown id, or 403: a school of another organization. Either way it is not shown.
  if (hasErrorCode(school.error, 'SCHOOL_NOT_FOUND', 'VALIDATION_FAILED', 'ACCESS_DENIED'))
    return notFound;
  // Defence in depth: a school of another organization is never displayed.
  if (school.data && school.data.organizationId !== organizationId) return notFound;

  if (school.data) return <SchoolDetails school={school.data} />;

  if (school.isError) {
    return (
      <PageContainer>
        <Alert
          tone="danger"
          title={t('details.error')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={school.isFetching}
              onClick={() => void school.refetch()}
            >
              {school.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(school.error)}
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('loading')}</span>
        <div className="space-y-3">
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-8 w-full max-w-72" />
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-64 rounded-2xl lg:col-span-7" />
          <Skeleton className="h-64 rounded-2xl lg:col-span-5" />
        </div>
      </div>
    </PageContainer>
  );
}
