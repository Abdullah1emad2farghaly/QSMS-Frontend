import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import {
  ActionBadge,
  ActivitySentence,
  EntityTypeLabel,
  type AuditRecord,
} from '@/features/activity-log';
import { formatDateTime } from '@/lib/utils/format-date';

const CAIRO = 'Africa/Cairo';
const dayKey = (timestamp: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: CAIRO }).format(new Date(timestamp));

/** Consecutive entries of the page under their day (Africa/Cairo), in the page's order. */
function byDay(records: readonly AuditRecord[]) {
  const days: { key: string; records: AuditRecord[] }[] = [];
  for (const record of records) {
    const key = dayKey(record.timestamp);
    const last = days.at(-1);
    if (last && last.key === key) last.records.push(record);
    else days.push({ key, records: [record] });
  }
  return days;
}

/**
 * One page of the audit trail as a timeline: each entry is the API's own
 * sentence (who did what to which record, with names, in the response
 * language), its action, record type and time; it opens its details.
 */
export function ActivityTimeline({
  records,
  hrefOf,
}: {
  records: readonly AuditRecord[];
  hrefOf: (record: AuditRecord) => string;
}) {
  const { t, i18n } = useTranslation('schoolActivity');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const dayLabel = new Intl.DateTimeFormat(language, {
    dateStyle: 'full',
    timeZone: CAIRO,
  });
  const timeLabel = new Intl.DateTimeFormat(language, { timeStyle: 'short', timeZone: CAIRO });

  return (
    <ol aria-label={t('caption')} className="space-y-6">
      {byDay(records).map((day) => (
        <li key={day.key} className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground">
            {dayLabel.format(new Date(day.records[0]?.timestamp ?? `${day.key}T12:00:00Z`))}
          </h3>
          <ol className="relative space-y-3 border-s border-border ps-5">
            {day.records.map((record) => (
              <li key={record.id} className="relative">
                <span
                  aria-hidden
                  className="absolute -start-[1.66rem] top-4 size-2.5 rounded-full border-2 border-surface bg-primary"
                />
                <Link
                  to={hrefOf(record)}
                  className="group flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-card transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="font-medium">
                      <ActivitySentence record={record} />
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
                      <ActionBadge record={record} />
                      <span>
                        <EntityTypeLabel record={record} />
                      </span>
                      <time
                        dateTime={record.timestamp}
                        title={formatDateTime(record.timestamp, language)}
                      >
                        {timeLabel.format(new Date(record.timestamp))}
                      </time>
                    </div>
                  </div>
                  <ChevronRight
                    aria-hidden
                    className="mt-1 size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                  />
                </Link>
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  );
}
