import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import type { AuditDetail, AuditRecord } from '../types/activity.types';
import { auditChanges, type AuditChange } from '../utils/audit-changes';

/** A value as the API made it readable (a name for an id, a label for a fixed value), or "Not recorded". */
function Value({ detail, language }: { detail: AuditDetail | null; language: string }) {
  const { t } = useTranslation('activity');
  if (detail === null || detail.displayValue === null) {
    return <span className="text-muted-foreground">{t('details.notRecorded')}</span>;
  }
  return (
    <bdi lang={language} className="break-words">
      {detail.displayValue}
    </bdi>
  );
}

function Cell({
  label,
  children,
  className,
}: {
  /** Shown above the value on narrow screens, where the table's header is hidden. */
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <td className={cn('min-w-0 align-top max-sm:block sm:px-3 sm:py-2.5', className)}>
      {label ? (
        <span aria-hidden className="block text-xs text-muted-foreground sm:hidden">
          {label}
        </span>
      ) : null}
      {children}
    </td>
  );
}

function ChangeRow({
  row,
  columns,
  language,
}: {
  row: AuditChange;
  columns: 'both' | 'after' | 'before';
  language: string;
}) {
  const { t } = useTranslation('activity');
  return (
    <tr
      className={cn(
        'max-sm:block max-sm:space-y-1.5 max-sm:px-3 max-sm:py-3',
        row.changed ? 'bg-primary-soft/40' : undefined,
      )}
    >
      <th scope="row" className="text-start align-top font-medium max-sm:block sm:px-3 sm:py-2.5">
        <span lang={language}>{row.label}</span>
        {columns === 'both' ? (
          <span
            className={cn(
              'ms-2 text-xs font-normal',
              row.changed ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            {row.changed ? t('details.changed') : t('details.unchanged')}
          </span>
        ) : null}
      </th>
      {columns !== 'after' ? (
        <Cell
          label={columns === 'both' ? t('details.before') : t('details.value')}
          className={columns === 'both' && row.changed ? 'text-muted-foreground' : undefined}
        >
          <Value detail={row.before} language={language} />
        </Cell>
      ) : null}
      {columns !== 'before' ? (
        <Cell label={columns === 'both' ? t('details.after') : t('details.value')}>
          <Value detail={row.after} language={language} />
        </Cell>
      ) : null}
    </tr>
  );
}

/**
 * What the entry recorded, readable (`beforeDetails` / `afterDetails`,
 * 0.84.0): the two states side by side with what changed, or the one state
 * that was recorded. Labels and values are the API's, in the response language.
 */
export function AuditChanges({
  record,
}: {
  record: Pick<AuditRecord, 'beforeDetails' | 'afterDetails' | 'language'>;
}) {
  const { t, i18n } = useTranslation('activity');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const changes = auditChanges(record);
  const titleId = useId();

  const title =
    changes.kind === 'after'
      ? t('details.recorded')
      : changes.kind === 'before'
        ? t('details.previous')
        : t('details.changes');

  return (
    <section aria-labelledby={titleId} className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id={titleId} className="text-sm font-semibold">
          {title}
        </h3>
        {changes.kind === 'both' ? (
          <p className="text-xs text-muted-foreground">
            {t('details.changesSummary', {
              changed: formatNumber(changes.changedCount, language),
              total: formatNumber(changes.rows.length, language),
            })}
          </p>
        ) : null}
      </div>
      {changes.kind === 'none' ? (
        <p className="text-sm text-muted-foreground">{t('details.noChanges')}</p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full table-fixed border-collapse text-sm max-sm:block">
            <caption className="sr-only">{title}</caption>
            <thead className="bg-muted/60 text-xs text-muted-foreground max-sm:sr-only">
              <tr>
                <th scope="col" className="px-3 py-2 text-start font-medium">
                  {t('details.field')}
                </th>
                {changes.kind !== 'after' ? (
                  <th scope="col" className="px-3 py-2 text-start font-medium">
                    {changes.kind === 'both' ? t('details.before') : t('details.value')}
                  </th>
                ) : null}
                {changes.kind !== 'before' ? (
                  <th scope="col" className="px-3 py-2 text-start font-medium">
                    {changes.kind === 'both' ? t('details.after') : t('details.value')}
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-border max-sm:block">
              {changes.rows.map((row) => (
                <ChangeRow
                  key={row.field}
                  row={row}
                  columns={changes.kind}
                  language={record.language}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
