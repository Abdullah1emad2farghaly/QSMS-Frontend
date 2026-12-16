import { ArrowLeft, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageContainer, PageHeader } from '@/components/shared';
import {
  ExportButtons,
  formatBusinessDate,
  type FileReportKind,
  type ReportPeriod,
} from '@/features/reports';
import { formatDateTime } from '@/lib/utils/format-date';

import type { SchoolReportFiltersState } from '../hooks/useSchoolReportFilters';
import { ReportFiltersBar } from './ReportFiltersBar';
import { SchoolReportsNav, type SchoolReportPage } from './SchoolReportsNav';

interface SchoolReportFrameProps {
  /** The page in the reports navigation (the Parent report sits under Parents). */
  page: SchoolReportPage;
  /** The report on screen, for its title, description and files. */
  kind: FileReportKind;
  state: SchoolReportFiltersState;
  /** The documented query of the report on screen (the files use the same). */
  query: Record<string, string>;
  /** False until the period is valid and, for a detailed report, its subject is chosen. */
  ready: boolean;
  /**
   * False when the file would not be the school's report alone (see the
   * teacher and parent reports); `exportNote` then says why.
   */
  exportable?: boolean;
  exportNote?: string;
  withPeriod?: boolean;
  /** Other filters and the subject pickers, shown with the period. */
  controls?: ReactNode;
  back?: { to: string; label: string };
  /** What the API covered and when it produced it, once loaded. */
  produced?: { period?: ReportPeriod; generatedAt: string } | undefined;
  children: ReactNode;
}

/** Frame of every report of the active school: navigation, title, files, filters, coverage, then the report. */
export function SchoolReportFrame({
  page,
  kind,
  state,
  query,
  ready,
  exportable = true,
  exportNote,
  withPeriod = true,
  controls,
  back,
  produced,
  children,
}: SchoolReportFrameProps) {
  const { t, i18n } = useTranslation('schoolReports');
  const language = i18n.resolvedLanguage ?? i18n.language;

  const covered = produced
    ? produced.period
      ? produced.period.startDate && produced.period.endDate
        ? t('covered.range', {
            ns: 'reports',
            from: formatBusinessDate(produced.period.startDate, language),
            to: formatBusinessDate(produced.period.endDate, language),
          })
        : t('covered.allTime', { ns: 'reports' })
      : t('covered.currentLinks', { ns: 'reports' })
    : null;

  return (
    <PageContainer>
      <SchoolReportsNav current={page} filters={state.filters} />
      {back ? (
        <Link
          to={back.to}
          className="mb-4 inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          {back.label}
        </Link>
      ) : null}
      <PageHeader
        title={t(`pages.${kind}.title`)}
        description={t(`pages.${kind}.description`)}
        actions={
          <div className="space-y-1.5">
            <ExportButtons kind={kind} query={query} ready={ready && exportable} />
            {ready && !exportable && exportNote ? (
              <p className="max-w-xs text-xs text-pretty text-muted-foreground">{exportNote}</p>
            ) : null}
          </div>
        }
      />
      <div className="space-y-6">
        <ReportFiltersBar state={state} withPeriod={withPeriod}>
          {controls}
        </ReportFiltersBar>
        {covered && produced ? (
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
            <Info aria-hidden className="size-4 shrink-0" />
            <span>{covered}</span>
            <span aria-hidden>·</span>
            <span>
              {t('covered.generated', {
                ns: 'reports',
                time: formatDateTime(produced.generatedAt, language),
              })}
            </span>
            <span aria-hidden>·</span>
            <span>{t('scopeLine')}</span>
          </p>
        ) : null}
        {children}
      </div>
    </PageContainer>
  );
}
