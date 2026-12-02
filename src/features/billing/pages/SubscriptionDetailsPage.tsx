import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import {
  DetailRow,
  DetailSection,
  GeometricPattern,
  PageContainer,
  UnavailableRecord,
} from '@/components/shared';
import { Skeleton } from '@/components/ui';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { formatDateTime } from '@/lib/utils/format-date';

import { SubscriptionStatusBadge } from '../components/Badges';
import { BillingNav } from '../components/BillingNav';
import { LoadError, useStudentLabel } from '../components/BillingParts';
import { PaymentHistory } from '../components/PaymentHistory';
import { SubscriptionActions } from '../components/SubscriptionActions';
import { BILLING_ROUTES } from '../constants/routes';
import { useSubscription } from '../hooks/useBilling';
import type { Subscription } from '../types/billing.types';
import { isRecordUnavailable } from '../utils/billing-display';
import { formatMonth } from '../utils/month';

function SubscriptionView({ subscription }: { subscription: Subscription }) {
  const { t, i18n } = useTranslation('billing');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const readName = useStudentLabel(subscription.studentName ? '' : subscription.studentId);
  const studentName = subscription.studentName ?? readName;
  const month = formatMonth(subscription.month, language);

  return (
    <PageContainer>
      <BillingNav />
      <header className="mb-6 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        <div className="relative h-14 overflow-hidden bg-primary-soft">
          <GeometricPattern className="absolute inset-0 size-full text-primary/15" />
        </div>
        <div className="flex flex-col gap-4 px-5 pt-4 pb-5 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <SubscriptionStatusBadge status={subscription.status} />
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <CalendarDays aria-hidden className="size-4" />
                {month}
              </span>
            </div>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">
              {t('subscription.title', { name: studentName })}
            </h1>
            <Link
              to={SCHOOL_AREA_ROUTES.student(subscription.studentId)}
              className="inline-block text-sm font-medium text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t('subscription.openStudent')}
            </Link>
          </div>
          <SubscriptionActions
            subscription={{ ...subscription, studentName }}
            language={language}
            size="md"
          />
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <DetailSection headingId="subscription-details" title={t('subscription.detailsTitle')}>
          <dl className="divide-y divide-border">
            <DetailRow label={t('subscription.month')}>{month}</DetailRow>
            <DetailRow label={t('subscription.status')}>
              <SubscriptionStatusBadge status={subscription.status} />
            </DetailRow>
            <DetailRow label={t('subscription.createdAt')}>
              {formatDateTime(subscription.createdAt, language)}
            </DetailRow>
            {subscription.paidAt ? (
              <DetailRow label={t('subscription.paidAt')}>
                {formatDateTime(subscription.paidAt, language)}
              </DetailRow>
            ) : null}
            {subscription.waivedAt ? (
              <DetailRow label={t('subscription.waivedAt')}>
                {formatDateTime(subscription.waivedAt, language)}
              </DetailRow>
            ) : null}
          </dl>
          <p className="border-t border-border px-5 py-3 text-sm text-pretty text-muted-foreground">
            {t(`subscription.rule.${subscription.status}`)}
          </p>
        </DetailSection>

        <DetailSection
          headingId="subscription-payments"
          title={t('history.title')}
          description={t('history.description')}
        >
          <PaymentHistory
            subscriptionId={subscription.id}
            studentName={studentName}
            language={language}
          />
        </DetailSection>
      </div>
    </PageContainer>
  );
}

/**
 * One subscription (`GET /subscriptions/{id}`) of the ACTIVE school, with its
 * payments; a subscription of another school is not shown.
 */
export default function SubscriptionDetailsPage() {
  const { t } = useTranslation('billing');
  const { subscriptionId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const subscription = useSubscription(subscriptionId);

  const unavailable = (
    <UnavailableRecord
      title={t('subscription.unavailableTitle')}
      description={t('subscription.unavailableDescription')}
      backTo={BILLING_ROUTES.SUBSCRIPTIONS}
      backLabel={t('subscription.backToList')}
    />
  );

  if (schoolId === null || isRecordUnavailable(subscription.error)) return unavailable;
  if (subscription.data && subscription.data.schoolId !== schoolId) return unavailable;
  if (subscription.data) return <SubscriptionView subscription={subscription.data} />;

  if (subscription.isError) {
    return (
      <PageContainer>
        <LoadError
          title={t('subscription.error')}
          error={subscription.error}
          retrying={subscription.isFetching}
          onRetry={() => void subscription.refetch()}
        />
      </PageContainer>
    );
  }
  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
