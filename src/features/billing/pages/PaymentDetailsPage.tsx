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
import { useActiveSchoolId } from '@/features/schools';
import { formatDateTime } from '@/lib/utils/format-date';

import { ActorName } from '../components/ActorName';
import { PaymentStatusBadge } from '../components/Badges';
import { BillingNav } from '../components/BillingNav';
import { LoadError, StudentName, useStudentLabel } from '../components/BillingParts';
import { ReversePaymentAction } from '../components/PaymentHistory';
import { BILLING_ROUTES } from '../constants/routes';
import { usePayment } from '../hooks/useBilling';
import type { Payment } from '../types/billing.types';
import { isRecordUnavailable } from '../utils/billing-display';
import { formatMonth } from '../utils/month';

function PaymentView({ payment }: { payment: Payment }) {
  const { t, i18n } = useTranslation('billing');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const studentName = useStudentLabel(payment.studentId);
  const month = formatMonth(payment.month, language);
  const reversed = payment.status === 'REVERSED';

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
              <PaymentStatusBadge status={payment.status} />
              <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <CalendarDays aria-hidden className="size-4" />
                {month}
              </span>
            </div>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">
              {t('payment.title', { name: studentName })}
            </h1>
            <Link
              to={BILLING_ROUTES.subscription(payment.subscriptionId)}
              className="inline-block text-sm font-medium text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t('payment.openSubscription')}
            </Link>
          </div>
          <ReversePaymentAction payment={payment} studentName={studentName} language={language} />
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <DetailSection headingId="payment-details" title={t('payment.detailsTitle')}>
          <dl className="divide-y divide-border">
            <DetailRow label={t('payment.student')}>
              <StudentName studentId={payment.studentId} />
            </DetailRow>
            <DetailRow label={t('payment.month')}>{month}</DetailRow>
            <DetailRow label={t('payment.method')}>{t(`method.${payment.method}`)}</DetailRow>
            <DetailRow label={t('payment.status')}>
              <PaymentStatusBadge status={payment.status} />
            </DetailRow>
            <DetailRow label={t('payment.recordedAt')}>
              {formatDateTime(payment.recordedAt, language)}
            </DetailRow>
            <DetailRow label={t('payment.recordedBy')}>
              <ActorName userId={payment.recordedBy} />
            </DetailRow>
          </dl>
        </DetailSection>

        <DetailSection
          headingId="payment-reversal"
          title={t('payment.reversalTitle')}
          description={reversed ? undefined : t('payment.notReversed')}
        >
          {reversed ? (
            <dl className="divide-y divide-border">
              {payment.reversedAt ? (
                <DetailRow label={t('payment.reversedAt')}>
                  {formatDateTime(payment.reversedAt, language)}
                </DetailRow>
              ) : null}
              {payment.reversedBy ? (
                <DetailRow label={t('payment.reversedBy')}>
                  <ActorName userId={payment.reversedBy} />
                </DetailRow>
              ) : null}
              {payment.reversalReason ? (
                <DetailRow label={t('payment.reason')}>
                  <span className="whitespace-pre-line">{payment.reversalReason}</span>
                </DetailRow>
              ) : null}
            </dl>
          ) : (
            <p className="px-5 py-4 text-sm text-pretty text-muted-foreground">
              {t('payment.reverseRule')}
            </p>
          )}
        </DetailSection>
      </div>
    </PageContainer>
  );
}

/**
 * One payment (`GET /payments/{id}`) of the ACTIVE school. A payment of
 * another school is refused by the API (403) and never shown.
 */
export default function PaymentDetailsPage() {
  const { t } = useTranslation('billing');
  const { paymentId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const payment = usePayment(paymentId);

  const unavailable = (
    <UnavailableRecord
      title={t('payment.unavailableTitle')}
      description={t('payment.unavailableDescription')}
      backTo={BILLING_ROUTES.PAYMENTS}
      backLabel={t('payment.backToList')}
    />
  );

  if (schoolId === null || isRecordUnavailable(payment.error)) return unavailable;
  if (payment.data && payment.data.schoolId !== schoolId) return unavailable;
  if (payment.data) return <PaymentView payment={payment.data} />;

  if (payment.isError) {
    return (
      <PageContainer>
        <LoadError
          title={t('payment.error')}
          error={payment.error}
          retrying={payment.isFetching}
          onRetry={() => void payment.refetch()}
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
