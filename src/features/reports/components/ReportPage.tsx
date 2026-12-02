import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageContainer, PageHeader } from '@/components/shared';
import { isOrganizationUnavailable, OrganizationUnavailable } from '@/features/organizations';
import { formatDateTime } from '@/lib/utils/format-date';

import { REPORTS_ROUTES } from '../constants/routes';
import type { ReportFiltersState } from '../hooks/useReportFilters';
import type { ReportPeriod } from '../types/report.types';
import type { ReportKind } from '../types/report-kinds';
import { formatBusinessDate } from '../utils/report-format';
import { ExportButtons } from './ExportButtons';
import { ReportFiltersPanel } from './ReportFiltersPanel';

interface ReportPageProps {
  kind: ReportKind;
  filters: ReportFiltersState;
  /** The documented query of the report on screen (also used by the exports). */
  query: Record<string, string>;
  /** False until the filters are valid and, for a detailed report, its subject is chosen. */
  ready: boolean;
  withSchool: boolean;
  /** False for a report without a period (the Parents list). */
  withPeriod?: boolean;
  subject?: ReactNode;
  /** Where "back" leads (default: the reports hub). */
  back?: { to: string; label: string };
  /** The report's own period (none for the Parents list) and production time, once loaded. */
  produced?: { period?: ReportPeriod; generatedAt: string } | undefined;
  error?: unknown;
  children: ReactNode;
}

/** Frame shared by every report: title, exports, filters, what the API covered, then the report. */
export function ReportPage({
  kind,
  filters,
  query,
  ready,
  withSchool,
  withPeriod = true,
  subject,
  back,
  produced,
  error,
  children,
}: ReportPageProps) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;

  if (isOrganizationUnavailable(error)) return <OrganizationUnavailable />;

  const covered = produced
    ? produced.period
      ? produced.period.startDate && produced.period.endDate
        ? t('covered.range', {
            from: formatBusinessDate(produced.period.startDate, language),
            to: formatBusinessDate(produced.period.endDate, language),
          })
        : t('covered.allTime')
      : // A report without a period (the Parents list) shows the links as they are now.
        t('covered.currentLinks')
    : null;

  return (
    <PageContainer>
      <Link
        to={back?.to ?? REPORTS_ROUTES.HUB}
        className="mb-4 inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {back?.label ?? t('hub.back')}
      </Link>
      <PageHeader
        title={t(`kinds.${kind}.title`)}
        description={t(`kinds.${kind}.description`)}
        actions={<ExportButtons kind={kind} query={query} ready={ready} />}
      />
      <div className="space-y-6">
        <ReportFiltersPanel
          state={filters}
          withSchool={withSchool}
          withPeriod={withPeriod}
          subject={subject}
        />
        {covered && produced ? (
          <p className="text-sm text-muted-foreground">
            {covered}
            {' · '}
            {t('covered.generated', { time: formatDateTime(produced.generatedAt, language) })}
          </p>
        ) : null}
        {children}
      </div>
    </PageContainer>
  );
}

/** A titled surface inside a report. */
export function ReportSection({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-base font-semibold">{title}</h2>
          {description ? (
            <p className="text-sm text-pretty text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}
