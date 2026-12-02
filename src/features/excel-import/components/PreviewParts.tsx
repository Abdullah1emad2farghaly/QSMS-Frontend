import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import {
  ISSUE_SEVERITIES,
  type ImportIssue,
  type ImportResult,
  type ImportSummary,
  type IssueSeverity,
} from '../types/excel-import.types';
import { ColumnLabel, SeverityBadge, useIssueMessage } from './ImportLabels';

function useLanguage() {
  const { i18n } = useTranslation();
  return i18n.resolvedLanguage ?? i18n.language;
}

/** The rows of the file by their worst finding, as the API counted them. */
export function RowHealth({ summary }: { summary: ImportSummary }) {
  const { t } = useTranslation('excelImport');
  const language = useLanguage();
  const parts = [
    { id: 'ok', count: summary.rowsOk, color: 'bg-success' },
    { id: 'warnings', count: summary.rowsWithWarnings, color: 'bg-primary/60' },
    { id: 'conflicts', count: summary.rowsWithConflicts, color: 'bg-warning' },
    { id: 'errors', count: summary.rowsWithErrors, color: 'bg-destructive' },
  ] as const;
  const total = summary.totalRows;
  return (
    <section
      aria-labelledby="preview-rows-health"
      className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="preview-rows-health" className="font-semibold">
          {t('summary.rowsTitle')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('summary.totalRows', { count: total, formatted: formatNumber(total, language) })}
        </p>
      </div>
      {total > 0 ? (
        <div
          role="img"
          aria-label={parts
            .map((part) => `${t(`summary.rows.${part.id}`)} ${formatNumber(part.count, language)}`)
            .join(', ')}
          className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
        >
          {parts
            .filter((part) => part.count > 0)
            .map((part) => (
              <span
                key={part.id}
                className={cn('h-full min-w-1.5', part.color)}
                style={{ width: `${(part.count / total) * 100}%` }}
              />
            ))}
        </div>
      ) : null}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {parts.map((part) => (
          <div key={part.id} className="min-w-0 rounded-xl bg-muted/40 px-3 py-2.5">
            <dt className="flex items-center gap-2 text-xs text-muted-foreground">
              <span aria-hidden className={cn('size-2 shrink-0 rounded-full', part.color)} />
              {t(`summary.rows.${part.id}`)}
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">
              {formatNumber(part.count, language)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const PLAN = [
  { id: 'students', created: 'newStudents', reused: 'existingStudents' },
  { id: 'parents', created: 'newParents', reused: 'existingParents' },
  { id: 'teachers', created: 'newTeachers', reused: 'existingTeachers' },
  { id: 'groups', created: 'newGroups', reused: 'existingGroups' },
  { id: 'accounts', created: 'newUsers', reused: 'existingUsers' },
] as const;

/** What the import WILL do if confirmed, as the API analysed it (nothing is written yet). */
export function ImportPlan({ summary }: { summary: ImportSummary }) {
  const { t } = useTranslation('excelImport');
  const language = useLanguage();
  return (
    <section
      aria-labelledby="preview-plan"
      className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <div className="space-y-1">
        <h2 id="preview-plan" className="font-semibold">
          {t('plan.title')}
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">{t('plan.description')}</p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {PLAN.map((entry) => (
          <div key={entry.id} className="min-w-0 rounded-xl border border-border px-4 py-3">
            <dt className="text-sm font-medium">{t(`plan.${entry.id}`)}</dt>
            <dd className="mt-2 space-y-0.5 text-sm">
              <p>
                <span className="font-semibold tabular-nums">
                  {formatNumber(summary[entry.created], language)}
                </span>{' '}
                <span className="text-muted-foreground">{t('plan.new')}</span>
              </p>
              <p>
                <span className="font-semibold tabular-nums">
                  {formatNumber(summary[entry.reused], language)}
                </span>{' '}
                <span className="text-muted-foreground">{t('plan.existing')}</span>
              </p>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const RESULT = [
  { id: 'students', created: 'studentsCreated', reused: 'studentsReused' },
  { id: 'parents', created: 'parentsCreated', reused: 'parentsReused' },
  { id: 'teachers', created: 'teachersCreated', reused: 'teachersReused' },
  { id: 'groups', created: 'groupsCreated', reused: 'groupsReused' },
] as const;

/** What the confirmed import wrote, exactly as the API reported it (`result`). */
export function ImportResultCounts({ result }: { result: ImportResult }) {
  const { t } = useTranslation('excelImport');
  const language = useLanguage();
  return (
    <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {RESULT.map((entry) => (
        <div
          key={entry.id}
          className="min-w-0 rounded-xl border border-border bg-surface px-4 py-3"
        >
          <dt className="text-sm font-medium">{t(`plan.${entry.id}`)}</dt>
          <dd className="mt-1 text-sm">
            {t('result.createdReused', {
              created: formatNumber(result[entry.created], language),
              reused: formatNumber(result[entry.reused], language),
            })}
          </dd>
        </div>
      ))}
      <div className="min-w-0 rounded-xl border border-border bg-surface px-4 py-3">
        <dt className="text-sm font-medium">{t('result.slots')}</dt>
        <dd className="mt-1 text-sm font-semibold tabular-nums">
          {formatNumber(result.slotsCreated, language)}
        </dd>
      </div>
      <div className="min-w-0 rounded-xl border border-border bg-surface px-4 py-3">
        <dt className="text-sm font-medium">{t('result.assignments')}</dt>
        <dd className="mt-1 text-sm font-semibold tabular-nums">
          {formatNumber(result.assignmentsCreated, language)}
        </dd>
      </div>
    </dl>
  );
}

const STEP = 100;

/**
 * Every finding of the file (the API sends them all), file-level ones first.
 * The severity choice only narrows this complete list on screen.
 */
export function FindingsList({
  issues,
  summary,
}: {
  issues: ImportIssue[];
  summary: ImportSummary;
}) {
  const { t } = useTranslation('excelImport');
  const language = useLanguage();
  const messageOf = useIssueMessage();
  const [severity, setSeverity] = useState<IssueSeverity | null>(null);
  const [shown, setShown] = useState(STEP);
  const counts: Record<IssueSeverity, number> = {
    ERROR: summary.errors,
    CONFLICT: summary.conflicts,
    WARNING: summary.warnings,
  };
  const visible = useMemo(
    () =>
      issues
        .filter((issue) => severity === null || issue.severity === severity)
        .sort((a, b) => (a.rowNumber ?? 0) - (b.rowNumber ?? 0)),
    [issues, severity],
  );

  return (
    <section
      aria-labelledby="preview-findings"
      className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <div className="space-y-1">
        <h2 id="preview-findings" className="font-semibold">
          {t('findings.title')}
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">{t('findings.description')}</p>
      </div>
      <div role="group" aria-label={t('findings.filter')} className="flex flex-wrap gap-2">
        {[null, ...ISSUE_SEVERITIES].map((value) => (
          <button
            key={value ?? 'all'}
            type="button"
            aria-pressed={severity === value}
            onClick={() => {
              setSeverity(value);
              setShown(STEP);
            }}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
              severity === value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {value === null ? t('findings.all') : t(`severityPlural.${value}`)}
            <span className="tabular-nums">
              {formatNumber(value === null ? issues.length : counts[value], language)}
            </span>
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('findings.none')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {visible.slice(0, shown).map((issue, index) => (
            <li
              key={`${issue.rowNumber ?? 'file'}-${issue.column ?? ''}-${issue.code}-${index}`}
              className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-start sm:gap-4"
            >
              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:w-44">
                <SeverityBadge severity={issue.severity} />
                <span className="text-xs font-medium text-muted-foreground">
                  {issue.rowNumber === null
                    ? t('findings.file')
                    : t('findings.row', { row: formatNumber(issue.rowNumber, language) })}
                </span>
              </div>
              <div className="min-w-0 space-y-0.5 text-sm">
                <p className="text-pretty break-words">{messageOf(issue)}</p>
                {issue.column ? (
                  <p className="text-xs text-muted-foreground">
                    {t('findings.column')}: <ColumnLabel column={issue.column} />
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {visible.length > shown ? (
        <Button variant="secondary" size="sm" onClick={() => setShown((value) => value + STEP)}>
          {t('findings.more', {
            count: Math.min(STEP, visible.length - shown),
            formatted: formatNumber(Math.min(STEP, visible.length - shown), language),
          })}
        </Button>
      ) : null}
    </section>
  );
}
