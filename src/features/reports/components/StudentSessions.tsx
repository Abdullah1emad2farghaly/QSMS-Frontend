import {
  BookOpen,
  Clock,
  MessageSquareQuote,
  Repeat,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { Pagination, StatusBadge } from '@/components/ui';
import { AttendanceStatusBadge, formatScore, MatchBadge } from '@/features/academics';
import { BUSINESS_TIME_ZONE } from '@/features/groups';
import { useSurahs } from '@/features/quran';
import type { PaginationMeta } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatTimeInZone } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';

import {
  SCORE_CATEGORIES,
  type SessionRange,
  type SessionStudyPart,
  type StudentSessionRow,
  type StudentSessionsReport,
} from '../types/report.types';
import { ReportHint } from './ReportStates';

/** A session's business date as "Monday 14 December 2026" (the date is already Cairo's). */
function sessionDay(date: string, language: string) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat(language, { dateStyle: 'full', timeZone: 'UTC' }).format(parsed);
}

/** A range as the API computed it: first and last ayah with the surah names, and its ayahs. */
function RangeText({ range, language }: { range: SessionRange; language: string }) {
  const { t } = useTranslation('academics');
  const surahs = useSurahs();
  const name = (number: number) =>
    surahs.data?.find((surah) => surah.number === number)?.nameAr ??
    t('range.surahNumber', { number: formatNumber(number, language) });
  const { first, last } = range;
  return (
    <span className="min-w-0">
      <bdi dir="auto" className="font-medium break-words">
        {first.surah === last.surah
          ? t('range.sameSurah', {
              surah: name(first.surah),
              from: formatNumber(first.ayah, language),
              to: formatNumber(last.ayah, language),
            })
          : t('range.acrossSurahs', {
              fromSurah: name(first.surah),
              from: formatNumber(first.ayah, language),
              toSurah: name(last.surah),
              to: formatNumber(last.ayah, language),
            })}
      </bdi>{' '}
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        {t('range.ayahs', {
          count: range.ayahCount,
          formatted: formatNumber(range.ayahCount, language),
        })}
      </span>
    </span>
  );
}

/** Memorization or revision of one session: what was assigned, then what was recited (with its match). */
function StudyPart({
  title,
  icon: Icon,
  part,
  language,
}: {
  title: string;
  icon: LucideIcon;
  part: SessionStudyPart;
  language: string;
}) {
  const { t } = useTranslation('reports');
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 space-y-3 bg-surface px-4 py-3.5 sm:px-5"
    >
      <h4 id={headingId} className="flex items-center gap-2 text-sm font-semibold">
        <Icon aria-hidden className="size-4 text-primary" />
        {title}
      </h4>
      <dl className="space-y-2.5 text-sm">
        <div className="space-y-1">
          <dt className="text-xs text-muted-foreground">{t('sessions.assigned')}</dt>
          {part.assigned.length === 0 ? (
            <dd className="text-muted-foreground">{t('sessions.nothingAssigned')}</dd>
          ) : (
            part.assigned.map((item) => (
              <dd key={item.assignmentId}>
                <RangeText range={item.range} language={language} />
              </dd>
            ))
          )}
        </div>
        <div className="space-y-1">
          <dt className="text-xs text-muted-foreground">{t('sessions.recited')}</dt>
          {part.recited.length === 0 ? (
            <dd className="text-muted-foreground">{t('sessions.nothingRecited')}</dd>
          ) : (
            part.recited.map((item) => (
              <dd key={item.recordId} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <RangeText range={item.range} language={language} />
                <MatchBadge value={item.matchesAssignment} />
              </dd>
            ))
          )}
        </div>
      </dl>
    </section>
  );
}

/** The stored scores (the categories the student had) and the Teacher's note. */
function EvaluationPart({
  evaluation,
  language,
}: {
  evaluation: StudentSessionRow['evaluation'];
  language: string;
}) {
  const { t } = useTranslation('reports');
  if (evaluation === null) {
    return (
      <p className="px-4 py-3 text-sm text-muted-foreground sm:px-5">
        {t('sessions.notEvaluated')}
      </p>
    );
  }
  const scored = SCORE_CATEGORIES.flatMap((category) => {
    const score = evaluation.scores[category];
    return score === null ? [] : [{ category, score }];
  });
  return (
    <div className="space-y-2.5 px-4 py-3.5 sm:px-5">
      <p className="text-xs text-muted-foreground">{t('sessions.evaluation')}</p>
      <dl className="flex flex-wrap gap-2">
        {scored.map(({ category, score }) => (
          <div
            key={category}
            className="flex items-baseline gap-2 rounded-lg border border-border bg-background px-3 py-1.5"
          >
            <dt className="text-xs text-muted-foreground">
              {t(`evaluations.category.${category}`, { ns: 'academics' })}
            </dt>
            <dd className="text-base font-semibold tabular-nums">
              {formatScore(score, language)}
              <span className="text-xs font-normal text-muted-foreground">
                {' / '}
                {formatNumber(10, language)}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      {evaluation.note ? (
        <p className="flex items-start gap-2 text-sm text-pretty">
          <MessageSquareQuote
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          />
          <span className="break-words">
            <span className="sr-only">{t('sessions.note')}: </span>
            <bdi dir="auto">{evaluation.note}</bdi>
          </span>
        </p>
      ) : null}
    </div>
  );
}

/** One session: when and with whom, attendance, memorization and revision side by side, the evaluation. */
function SessionCard({ row, language }: { row: StudentSessionRow; language: string }) {
  const { t } = useTranslation('reports');
  const headingId = useId();
  const time = (iso: string) =>
    formatTimeInZone(iso, language, BUSINESS_TIME_ZONE, { zoneName: false });
  return (
    <article
      aria-labelledby={headingId}
      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-3 sm:px-5">
        <div className="min-w-0 space-y-1">
          <h3 id={headingId} className="text-sm font-semibold">
            {sessionDay(row.date, language)}
          </h3>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock aria-hidden className="size-3.5" />
              {time(row.scheduledStart)} – {time(row.scheduledEnd)}
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <UsersRound aria-hidden className="size-3.5 shrink-0" />
              <bdi className="break-words">{row.groupName ?? t('unnamed.group')}</bdi>
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <UserRound aria-hidden className="size-3.5 shrink-0" />
              <span className="sr-only">{t('sessions.teacher')}: </span>
              <bdi className="break-words">{row.teacherName ?? t('unnamed.person')}</bdi>
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {row.sessionStatus === 'IN_PROGRESS' ? (
            <StatusBadge tone="info" label={t('sessions.inProgress')} />
          ) : null}
          <AttendanceStatusBadge status={row.attendance} />
        </div>
      </header>
      <div className="grid gap-px bg-border sm:grid-cols-2">
        <StudyPart
          title={t('sessions.memorization')}
          icon={BookOpen}
          part={row.memorization}
          language={language}
        />
        <StudyPart
          title={t('sessions.revision')}
          icon={Repeat}
          part={row.revision}
          language={language}
        />
      </div>
      <footer className="border-t border-border bg-muted/30">
        <EvaluationPart evaluation={row.evaluation} language={language} />
      </footer>
    </article>
  );
}

/**
 * The per-session STUDENT report (0.91.0), shared by the School Manager and the
 * Parent: one card per session, oldest first, a page at a time. Everything is
 * the API's (ranges, matches, the stored scores and note); nothing is summed,
 * averaged or ranked here.
 */
export function StudentSessions({
  report,
  meta,
  onPageChange,
  disabled = false,
}: {
  report: StudentSessionsReport;
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;

  if (report.rows.length === 0) {
    return (
      <ReportHint
        message={
          report.effectiveStartDate === null ? t('sessions.joinedAfter') : t('sessions.empty')
        }
      />
    );
  }
  return (
    <div className={cn('space-y-3', disabled && 'opacity-70')} aria-busy={disabled || undefined}>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t('sessions.count', { count: meta.total, formatted: formatNumber(meta.total, language) })}
      </p>
      <ol className="space-y-3">
        {report.rows.map((row) => (
          <li key={row.sessionId}>
            <SessionCard row={row} language={language} />
          </li>
        ))}
      </ol>
      <Pagination
        page={meta.page}
        totalPages={meta.totalPages}
        total={meta.total}
        onPageChange={onPageChange}
        disabled={disabled}
      />
    </div>
  );
}
