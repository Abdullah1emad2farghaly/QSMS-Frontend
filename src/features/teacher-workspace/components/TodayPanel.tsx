import { ArrowRight, CalendarCheck2, Clock3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState, QueryContent, type SectionQuery } from '@/components/feedback';
import { Badge, LiveBadge, Skeleton, StatusBadge } from '@/components/ui';
import { ClassSessionBadge, type DayOfWeek } from '@/features/groups';
import { cn } from '@/lib/utils/cn';
import { formatWallClock } from '@/lib/utils/format-date';

import { TEACHER_AREA_ROUTES } from '../constants/routes';
import type { BusinessMoment } from '../types/teacher-workspace.types';
import { spotlightOf, type TodayEntry } from '../utils/teaching-day';

export interface TodayData {
  entries: TodayEntry[];
  /** The next weekday with a slot (for an empty day), or `null` without any slot. */
  nextDay: DayOfWeek | null;
}

function TodaySkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-28 w-full rounded-xl" />
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}

/** A session opens its own page; a slot without a session yet opens its group. */
function hrefOf(entry: TodayEntry): string {
  return entry.session
    ? TEACHER_AREA_ROUTES.session(entry.groupId, entry.session.id)
    : TEACHER_AREA_ROUTES.group(entry.groupId);
}

const nameLinkClassName =
  'rounded-sm hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

function useEntryText(language: string) {
  const { t } = useTranslation('teacherWorkspace');
  return {
    // A session covered as a substitute is of a group outside the caller's own lists.
    name: (entry: TodayEntry) =>
      entry.groupName ??
      t(
        entry.session?.substituteTeacherId
          ? 'substitute.coveredGroup'
          : 'dashboard.today.unnamedGroup',
      ),
    range: (entry: TodayEntry) =>
      t('dashboard.today.timeRange', {
        start: formatWallClock(entry.startTime, language),
        end: formatWallClock(entry.endTime, language),
      }),
  };
}

/** The session happening now, or else the next one today. */
function Spotlight({ entry, language }: { entry: TodayEntry; language: string }) {
  const { t } = useTranslation('teacherWorkspace');
  const text = useEntryText(language);
  const live = entry.phase === 'live';

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border p-4 sm:p-5',
        live ? 'border-primary/30 bg-primary-soft/70' : 'border-dashed border-border bg-background',
      )}
    >
      {live ? <span aria-hidden className="absolute inset-y-0 start-0 w-1 bg-primary" /> : null}
      <div className="flex flex-wrap items-center gap-2">
        {live ? (
          <LiveBadge label={t('sessionState.OPEN', { ns: 'groups' })} />
        ) : (
          <span className="text-xs font-medium tracking-wide text-primary uppercase">
            {t('dashboard.today.next')}
          </span>
        )}
      </div>
      <p className="mt-3 text-lg leading-snug font-semibold break-words">
        <Link to={hrefOf(entry)} className={nameLinkClassName}>
          {text.name(entry)}
        </Link>
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Clock3 aria-hidden className="size-4 shrink-0" />
          {text.range(entry)}
        </span>
        <span>
          {live
            ? t('dashboard.today.until', { time: formatWallClock(entry.endTime, language) })
            : t('dashboard.today.startsAt', { time: formatWallClock(entry.startTime, language) })}
        </span>
      </p>
      {!live && entry.session === null ? (
        <p className="mt-2 text-xs text-pretty text-muted-foreground">
          {t('dashboard.today.opensSoon')}
        </p>
      ) : null}
      {entry.session ? (
        <Link
          to={TEACHER_AREA_ROUTES.session(entry.groupId, entry.session.id)}
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {t('dashboard.today.openSession')}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      ) : null}
    </div>
  );
}

function EntryStatus({ entry, teacherId }: { entry: TodayEntry; teacherId: string | null }) {
  const { t } = useTranslation('teacherWorkspace');
  if (entry.session) {
    const covering = teacherId !== null && entry.session.substituteTeacherId === teacherId;
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        {covering ? <Badge tone="primary">{t('substitute.badge')}</Badge> : null}
        <ClassSessionBadge status={entry.session.status} />
      </span>
    );
  }
  return (
    <StatusBadge
      tone="neutral"
      label={t(
        entry.phase === 'later' ? 'dashboard.today.phase.later' : 'dashboard.today.phase.noSession',
      )}
    />
  );
}

function CancelNote({ entry }: { entry: TodayEntry }) {
  const { t } = useTranslation('teacherWorkspace');
  const session = entry.session;
  if (session?.status !== 'CANCELLED') return null;
  const note =
    session.cancelSource === 'SCHEDULE_SLOT_RETIRED'
      ? t('dashboard.today.cancelledBySystem')
      : session.cancelReason
        ? t('dashboard.today.cancelReason', { reason: session.cancelReason })
        : null;
  return note ? (
    <p className="mt-1 text-xs text-pretty break-words text-muted-foreground">{note}</p>
  ) : null;
}

/**
 * Today at the active school, in time order: the API's sessions of today with
 * their status, and today's slots that have no session yet. The spotlight puts
 * the session in progress first, otherwise the next one. Nothing here is an
 * estimate: a slot without a session is only "later today" or "no session listed".
 */
export function TodayPanel({
  query,
  now,
  language,
  teacherId = null,
}: {
  query: SectionQuery<TodayData>;
  now: BusinessMoment;
  language: string;
  /** `GET /teachers/me` → `id`: marks the sessions the caller covers as a substitute. */
  teacherId?: string | null;
}) {
  const { t } = useTranslation('teacherWorkspace');
  const text = useEntryText(language);

  return (
    <section
      aria-labelledby="teacher-today"
      className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="teacher-today" className="text-lg font-semibold">
          {t('dashboard.today.heading')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t(`days.${now.dayOfWeek}`, { ns: 'groups' })}
        </p>
      </div>

      <QueryContent
        query={query}
        errorTitle={t('dashboard.today.errorTitle')}
        skeleton={<TodaySkeleton />}
      >
        {({ entries, nextDay }) => {
          const nextDayText = nextDay
            ? t('dashboard.today.free.next', { day: t(`days.${nextDay}`, { ns: 'groups' }) })
            : t('dashboard.today.free.noSchedule');

          if (entries.length === 0) {
            return (
              <EmptyState
                icon={CalendarCheck2}
                title={t('dashboard.today.free.title')}
                description={nextDayText}
                className="py-10"
              />
            );
          }

          const spotlight = spotlightOf(entries);
          return (
            <div className="space-y-5">
              {spotlight ? (
                <Spotlight entry={spotlight} language={language} />
              ) : (
                <div role="status" className="rounded-xl bg-muted/60 px-4 py-3 text-sm">
                  <p className="font-medium">{t('dashboard.today.doneForToday')}</p>
                  {nextDay ? <p className="mt-0.5 text-muted-foreground">{nextDayText}</p> : null}
                </div>
              )}

              <ol className="divide-y divide-border">
                {entries.map((entry) => (
                  <li
                    key={entry.key}
                    className={cn(
                      'flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:gap-4',
                      entry === spotlight && 'font-medium',
                    )}
                  >
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums sm:w-40">
                      {text.range(entry)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words">
                        <Link to={hrefOf(entry)} className={nameLinkClassName}>
                          {text.name(entry)}
                        </Link>
                      </p>
                      <CancelNote entry={entry} />
                    </div>
                    <div className="shrink-0">
                      <EntryStatus entry={entry} teacherId={teacherId} />
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          );
        }}
      </QueryContent>
    </section>
  );
}
