import { Clock, Hash, RotateCw, Sigma, Star } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';

import { DateTile, GeometricPattern, PageContainer, UnavailableRecord } from '@/components/shared';
import { Alert, Button, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

import { ApproveResultsButton, ResultsApprovalBadge } from '../components/ApproveResults';
import { ExamActions } from '../components/ExamActions';
import { ExaminersPanel } from '../components/ExaminersPanel';
import { ExamStatusBadge } from '../components/ExamStatusBadge';
import { ExamTargets } from '../components/ExamTargets';
import { LifecycleTrack } from '../components/LifecycleTrack';
import { ResultsPanel } from '../components/ResultsPanel';
import { TargetsPanel } from '../components/TargetsPanel';
import { useExam } from '../hooks/useExams';
import { useExamWhen } from '../hooks/useExamWhen';
import type { Exam } from '../types/exam.types';
import { formatScore, hasResults, isExamUnavailable } from '../utils/exam-display';

type Tab = 'overview' | 'examiners' | 'results';

function Figure({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Hash;
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 bg-surface px-4 py-3">
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="font-semibold tabular-nums">{value}</dd>
      </div>
    </div>
  );
}

function ExamView({ exam }: { exam: Exam }) {
  const { t } = useTranslation('exams');
  const when = useExamWhen(exam.startAt, exam.endAt);
  const { language } = when;
  const [searchParams, setSearchParams] = useSearchParams();
  const tabs: Tab[] = hasResults(exam.status)
    ? ['overview', 'examiners', 'results']
    : ['overview', 'examiners'];
  const requested = searchParams.get('tab');
  const tab: Tab = tabs.find((value) => value === requested) ?? 'overview';

  const selectTab = (value: string) => {
    if (!tabs.some((candidate) => candidate === value)) return;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === 'overview') next.delete('tab');
        else next.set('tab', value);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <PageContainer>
      <header className="mb-6 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        <div className="relative h-16 overflow-hidden bg-primary-soft sm:h-20">
          <GeometricPattern className="absolute inset-0 size-full text-primary/15" />
        </div>
        <div className="flex flex-col gap-5 px-5 pb-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
            <div className="-mt-10 w-fit rounded-2xl ring-4 ring-surface">
              <DateTile date={when.startDay} language={language} label={when.day} size="lg" />
            </div>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-primary">{t('details.role')}</span>
                <ExamStatusBadge status={exam.status} />
                <ResultsApprovalBadge exam={exam} />
              </div>
              <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-[1.75rem]">
                {t('details.title', { date: when.day })}
              </h1>
              <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
                <li className="inline-flex items-center gap-1.5">
                  <Clock aria-hidden className="size-4 shrink-0" />
                  <span className="sr-only">{t('fields.time')}</span>
                  <span className="tabular-nums">{when.span}</span>
                </li>
                <li className="inline-flex min-w-0 items-center">
                  <span className="sr-only">{t('fields.target')}</span>
                  <ExamTargets exam={exam} />
                </li>
              </ul>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ApproveResultsButton exam={exam} />
            <ExamActions exam={exam} />
          </div>
        </div>
        <div className="border-t border-border px-5 py-4 sm:px-6">
          <LifecycleTrack status={exam.status} />
        </div>
      </header>

      <dl className="mb-6 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border shadow-card sm:grid-cols-3">
        <Figure
          icon={Hash}
          label={t('fields.questionCount')}
          value={formatNumber(exam.questionCount, language)}
        />
        <Figure
          icon={Star}
          label={t('fields.maxScorePerQuestion')}
          value={formatScore(exam.maxScore, language)}
        />
        <Figure
          icon={Sigma}
          label={t('fields.maxTotal')}
          value={formatScore(exam.maxTotal, language)}
        />
      </dl>

      {exam.status === 'STARTED' && exam.endAt === null ? (
        <Alert tone="info" className="mb-6">
          {t('details.openEndedNotice')}
        </Alert>
      ) : null}
      {exam.status === 'ENDED' ? (
        <Alert tone="info" className="mb-6">
          {t('details.endedNotice')}
        </Alert>
      ) : null}

      <Tabs value={tab} onValueChange={selectTab}>
        <TabsList aria-label={t('details.tabsLabel')}>
          {tabs.map((value) => (
            <TabsTrigger
              key={value}
              value={value}
              badge={
                value === 'examiners' ? formatNumber(exam.examiners.length, language) : undefined
              }
            >
              {t(`details.tabs.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview">
          <TargetsPanel exam={exam} language={language} />
        </TabsContent>
        <TabsContent value="examiners">
          <ExaminersPanel exam={exam} language={language} />
        </TabsContent>
        {hasResults(exam.status) ? (
          <TabsContent value="results">
            <ResultsPanel exam={exam} language={language} />
          </TabsContent>
        ) : null}
      </Tabs>
    </PageContainer>
  );
}

/**
 * One exam of the active school (`/school/exams/:examId`): its schedule,
 * targets with pending students, examiners, the actions its status allows,
 * and its results once it has started (read-only). An exam of another school,
 * a deleted one, or one the API refuses, is not shown.
 */
export default function ExamDetailsPage() {
  const { t } = useTranslation('exams');
  const { examId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const exam = useExam(examId);

  const unavailable = (
    <UnavailableRecord
      title={t('details.unavailableTitle')}
      description={t('details.unavailableDescription')}
      backTo={SCHOOL_AREA_ROUTES.EXAMS}
      backLabel={t('details.backToList')}
    />
  );

  if (schoolId === null || isExamUnavailable(exam.error)) return unavailable;
  if (exam.data && exam.data.schoolId !== schoolId) return unavailable;
  if (exam.data) return <ExamView exam={exam.data} />;

  if (exam.isError) {
    return (
      <PageContainer>
        <Alert
          tone="danger"
          title={t('details.error')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={exam.isFetching}
              onClick={() => void exam.refetch()}
            >
              {exam.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
              {t('actions.retry', { ns: 'common' })}
            </Button>
          }
        >
          {getErrorMessage(exam.error)}
        </Alert>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </PageContainer>
  );
}
