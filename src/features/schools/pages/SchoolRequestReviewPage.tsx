import { ArrowUpRight, Check, Crosshair, RotateCw, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button, Skeleton } from '@/components/ui';
import { ORGANIZATION_ROUTES, useActiveOrganizationId } from '@/features/organizations';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { formatDateTime } from '@/lib/utils/format-date';

import { ApproveRequestDialog } from '../components/ApproveRequestDialog';
import { CorrectGpsDialog } from '../components/CorrectGpsDialog';
import { RejectRequestDialog } from '../components/RejectRequestDialog';
import { SchoolLocationSection } from '../components/SchoolLocationSection';
import { DetailRow, SchoolSection } from '../components/SchoolSection';
import { SchoolStatusBadge } from '../components/SchoolStatusBadge';
import { SchoolUnavailable } from '../components/SchoolUnavailable';
import { useSchool } from '../hooks/useSchools';
import type { School } from '../types/school.types';

const openSchoolClassName =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-surface px-3 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

type ReviewDialog = 'approve' | 'reject' | 'gps' | null;

/** What the review page says once the request is no longer PENDING. */
function DecidedNotice({ school }: { school: School }) {
  const { t, i18n } = useTranslation('schools');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const openSchool = (
    <Link to={ORGANIZATION_ROUTES.school(school.id)} className={openSchoolClassName}>
      {t('review.openSchool')}
      <ArrowUpRight aria-hidden className="size-4 rtl:-scale-x-100" />
    </Link>
  );
  const when = school.decidedAt ? formatDateTime(school.decidedAt, language) : null;

  if (school.status === 'REJECTED') {
    return (
      <Alert
        tone="danger"
        title={when ? t('review.rejectedOn', { date: when }) : t('review.rejected')}
      >
        {school.rejectionReason ?? t('details.noReason')}
      </Alert>
    );
  }
  return (
    <Alert
      tone="success"
      title={when ? t('review.approvedOn', { date: when }) : t('review.approved')}
      action={openSchool}
    >
      {t('review.approvedDetail')}
    </Alert>
  );
}

function Review({ school }: { school: School }) {
  const { t, i18n } = useTranslation('schools');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [dialog, setDialog] = useState<ReviewDialog>(null);
  // Every review operation of the API applies to a PENDING school only.
  const pending = school.status === 'PENDING';
  const onOpenChange = (name: Exclude<ReviewDialog, null>) => (open: boolean) =>
    setDialog(open ? name : null);

  return (
    <PageContainer>
      <PageHeader
        title={school.name}
        description={pending ? t('review.description') : undefined}
        meta={
          <>
            <SchoolStatusBadge status={school.status} />
            <bdi dir="ltr" className="text-sm text-muted-foreground tabular-nums">
              {school.code}
            </bdi>
          </>
        }
        actions={
          pending ? (
            <>
              <Button variant="danger-outline" onClick={() => setDialog('reject')}>
                <X aria-hidden className="size-4" />
                {t('review.reject.open')}
              </Button>
              <Button onClick={() => setDialog('approve')}>
                <Check aria-hidden className="size-4" />
                {t('review.approve.open')}
              </Button>
            </>
          ) : null
        }
      />

      <div className="space-y-6">
        {pending ? null : <DecidedNotice school={school} />}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SchoolLocationSection
              school={school}
              aside={
                pending ? (
                  <Button variant="secondary" size="sm" onClick={() => setDialog('gps')}>
                    <Crosshair aria-hidden className="size-3.5" />
                    {t('review.gps.open')}
                  </Button>
                ) : null
              }
            />
          </div>
          <div className="lg:col-span-5">
            <SchoolSection headingId="school-request" title={t('review.requestTitle')}>
              <dl className="divide-y divide-border">
                <DetailRow label={t('details.origin')}>
                  {school.applicantUserId === null
                    ? t('details.createdByOrganization')
                    : t('details.submittedBy', {
                        name: school.applicantName ?? t('details.unknownApplicant'),
                      })}
                </DetailRow>
                <DetailRow label={t('review.submittedOn')}>
                  {formatDateTime(school.createdAt, language)}
                </DetailRow>
                <DetailRow label={t('details.updatedAt')}>
                  {formatDateTime(school.updatedAt, language)}
                </DetailRow>
              </dl>
            </SchoolSection>
          </div>
        </div>
      </div>

      {/*
        Always mounted: after a success the dialog closes and confirms what happened; after a
        refusal (e.g. decided meanwhile) it stays open with the API's reason while the page
        behind it already shows the school's real state. Opening them needs a PENDING school.
      */}
      <ApproveRequestDialog
        school={school}
        open={dialog === 'approve'}
        onOpenChange={onOpenChange('approve')}
      />
      <RejectRequestDialog
        school={school}
        open={dialog === 'reject'}
        onOpenChange={onOpenChange('reject')}
      />
      <CorrectGpsDialog
        school={school}
        open={dialog === 'gps'}
        onOpenChange={onOpenChange('gps')}
      />
    </PageContainer>
  );
}

/** Review of one school request (`GET /schools/{id}`) of the ACTIVE organization. */
export default function SchoolRequestReviewPage() {
  const { t } = useTranslation('schools');
  const { schoolId = '' } = useParams();
  const organizationId = useActiveOrganizationId();
  const school = useSchool(schoolId);
  const notFound = (
    <SchoolUnavailable
      backTo={ORGANIZATION_ROUTES.SCHOOL_REQUESTS}
      backLabel={t('review.backToRequests')}
    />
  );

  if (hasErrorCode(school.error, 'SCHOOL_NOT_FOUND', 'VALIDATION_FAILED', 'ACCESS_DENIED'))
    return notFound;
  // A school of another organization is never displayed, nor acted upon.
  if (school.data && school.data.organizationId !== organizationId) return notFound;
  if (school.data) return <Review school={school.data} />;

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
        <Skeleton className="h-8 w-full max-w-72" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-56 rounded-2xl lg:col-span-7" />
          <Skeleton className="h-56 rounded-2xl lg:col-span-5" />
        </div>
      </div>
    </PageContainer>
  );
}
