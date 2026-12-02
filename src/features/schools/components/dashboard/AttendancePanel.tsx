import { BookOpenText, CalendarClock, GraduationCap, Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { cn } from '@/lib/utils/cn';
import { formatNumber, formatPercent } from '@/lib/utils/format-number';

import type { DashboardAttendance } from '../../types/school.types';

export type AttendanceAudience = 'teachers' | 'students';

const AUDIENCE_ICON = { teachers: BookOpenText, students: GraduationCap } as const;

/** Colours shared by the ring and its legend (colour is never the only signal: the legend names each part). */
const PRESENT = { stroke: 'stroke-success', dot: 'bg-success' };
const ABSENT = { stroke: 'stroke-destructive', dot: 'bg-destructive' };
const PENDING = { stroke: 'stroke-muted-foreground/20', dot: 'bg-muted-foreground/25' };

const CENTER = 60;
const RADIUS = 50;
const STROKE = 12;

/**
 * Present and absent arcs drawn with the API's own percentages (`pathLength`
 * 100); the rest of the ring is the occurrences not recorded yet. Nothing is
 * recomputed. It starts at the top and runs in the reading direction.
 */
function AttendanceRing({
  attendance,
  label,
  rtl,
}: {
  attendance: DashboardAttendance;
  label: string;
  rtl: boolean;
}) {
  const { presentPercentage: present, absentPercentage: absent } = attendance;
  const orientation = rtl
    ? `translate(${CENTER * 2} 0) scale(-1 1) rotate(-90 ${CENTER} ${CENTER})`
    : `rotate(-90 ${CENTER} ${CENTER})`;
  const arc = {
    cx: CENTER,
    cy: CENTER,
    r: RADIUS,
    fill: 'none',
    strokeWidth: STROKE,
    pathLength: 100,
  };

  return (
    <svg
      viewBox={`0 0 ${CENTER * 2} ${CENTER * 2}`}
      role="img"
      aria-label={label}
      className="size-full"
    >
      <g transform={orientation}>
        <circle {...arc} className={PENDING.stroke} />
        {present > 0 ? (
          <circle {...arc} className={PRESENT.stroke} strokeDasharray={`${present} 100`} />
        ) : null}
        {absent > 0 ? (
          <circle
            {...arc}
            className={ABSENT.stroke}
            strokeDasharray={`${absent} 100`}
            strokeDashoffset={-present}
          />
        ) : null}
      </g>
    </svg>
  );
}

interface LegendRowProps {
  dot: string;
  label: string;
  count: string;
  /** The API's percentage; pending has none in the contract, so none is shown. */
  percent?: string;
}

function LegendRow({ dot, label, count, percent }: LegendRowProps) {
  return (
    <div className="flex items-center gap-3 py-2.5 text-sm">
      <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', dot)} />
      <dt className="min-w-0 flex-1">{label}</dt>
      <dd className="font-semibold tabular-nums">{count}</dd>
      <dd className="w-16 shrink-0 text-end text-muted-foreground tabular-nums">{percent ?? ''}</dd>
    </div>
  );
}

interface AttendancePanelProps {
  audience: AttendanceAudience;
  attendance: DashboardAttendance;
  language: string;
  /** True while a refresh runs over the figures on screen. */
  busy: boolean;
}

/**
 * Today's attendance of teachers (session occurrences) or students (each once),
 * exactly as `GET /schools/{id}/dashboard` returns it: counts, the API's
 * percentages and its total. An empty day (total 0) is said in words, never as 0%.
 */
export function AttendancePanel({ audience, attendance, language, busy }: AttendancePanelProps) {
  const { t, i18n } = useTranslation('schools');
  const headingId = `dashboard-attendance-${audience}`;
  const Icon = AUDIENCE_ICON[audience];
  const number = (value: number) => formatNumber(value, language);
  const percent = (value: number) => formatPercent(value, language);
  const { present, absent, pending, total, presentPercentage, absentPercentage } = attendance;

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={busy || undefined}
      className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface shadow-card"
    >
      <header className="flex items-start gap-3 px-5 pt-5">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 id={headingId} className="text-base font-semibold">
            {t(`dashboard.attendance.${audience}.title`)}
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">
            {t(`dashboard.attendance.${audience}.description`)}
          </p>
        </div>
      </header>

      <div className="flex-1 px-5 pt-4 pb-5">
        {total === 0 ? (
          <EmptyState
            icon={CalendarClock}
            className="py-8"
            title={t('dashboard.attendance.emptyTitle')}
            description={t(`dashboard.attendance.${audience}.emptyDescription`)}
          />
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative size-36 shrink-0">
              <AttendanceRing
                attendance={attendance}
                rtl={i18n.dir(language) === 'rtl'}
                label={t('dashboard.attendance.ringLabel', {
                  present: percent(presentPercentage),
                  absent: percent(absentPercentage),
                  pending: number(pending),
                })}
              />
              <div
                aria-hidden
                className="absolute inset-0 flex flex-col items-center justify-center text-center"
              >
                <span className="text-2xl leading-tight font-semibold tracking-tight tabular-nums">
                  {percent(presentPercentage)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t('dashboard.attendance.presentShort')}
                </span>
              </div>
            </div>

            <dl className="w-full min-w-0 flex-1 divide-y divide-border">
              <LegendRow
                dot={PRESENT.dot}
                label={t('dashboard.attendance.present')}
                count={number(present)}
                percent={percent(presentPercentage)}
              />
              <LegendRow
                dot={ABSENT.dot}
                label={t('dashboard.attendance.absent')}
                count={number(absent)}
                percent={percent(absentPercentage)}
              />
              <LegendRow
                dot={PENDING.dot}
                label={t('dashboard.attendance.pending')}
                count={number(pending)}
              />
              <div className="flex items-center gap-3 pt-3 text-sm">
                <dt className="min-w-0 flex-1 text-muted-foreground">
                  {t(`dashboard.attendance.${audience}.total`)}
                </dt>
                <dd className="font-semibold tabular-nums">{number(total)}</dd>
                <dd aria-hidden className="w-16 shrink-0" />
              </div>
            </dl>
          </div>
        )}
      </div>

      {total > 0 && pending > 0 ? (
        <p className="flex gap-2 border-t border-border px-5 py-3 text-sm text-pretty text-muted-foreground">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t('dashboard.attendance.pendingNote', { formatted: number(pending) })}
        </p>
      ) : null}
    </section>
  );
}
