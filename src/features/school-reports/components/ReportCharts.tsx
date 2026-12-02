import { useMemo, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatBillingMonth, type AttendanceRow, type PaymentRow } from '@/features/reports';
import { formatNumber } from '@/lib/utils/format-number';

const AXIS_TICK = { fill: 'var(--color-muted-foreground)', fontSize: 12 };
const TOOLTIP_STYLE: CSSProperties = {
  background: 'var(--color-surface-raised)',
  border: '1px solid var(--color-border)',
  borderRadius: 12,
  color: 'var(--color-foreground)',
  fontSize: 13,
};

function useChartLanguage() {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return { language, rtl: i18n.dir(language) === 'rtl' };
}

/**
 * Subscriptions by status for each billing month the API returned (months
 * with no subscription or payment have no row and are not drawn as zeros).
 * The payment report is never paged, so every month of the period is here.
 */
export function PaymentMonthsChart({ rows }: { rows: readonly PaymentRow[] }) {
  const { t } = useTranslation('reports');
  const { language, rtl } = useChartLanguage();
  const data = useMemo(
    () =>
      [...rows]
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((row) => ({
          month: formatBillingMonth(row.month, language),
          paid: row.paid,
          unpaid: row.unpaid,
          waived: row.waived,
        })),
    [rows, language],
  );
  const summary = data
    .map((row) =>
      [
        row.month,
        `${t('payment.paid')} ${formatNumber(row.paid, language)}`,
        `${t('payment.unpaid')} ${formatNumber(row.unpaid, language)}`,
        `${t('payment.waived')} ${formatNumber(row.waived, language)}`,
      ].join(t('separator')),
    )
    .join('. ');

  return (
    <div role="img" aria-label={summary} className="h-72 w-full min-w-0" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="month"
            reversed={rtl}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            allowDecimals={false}
            orientation={rtl ? 'right' : 'left'}
            width={44}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => formatNumber(value, language)}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-muted)' }}
            contentStyle={TOOLTIP_STYLE}
            formatter={(value) => formatNumber(Number(value), language)}
          />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          <Bar
            dataKey="paid"
            name={t('payment.paid')}
            stackId="status"
            fill="var(--color-success)"
          />
          <Bar
            dataKey="unpaid"
            name={t('payment.unpaid')}
            stackId="status"
            fill="var(--color-warning)"
          />
          <Bar
            dataKey="waived"
            name={t('payment.waived')}
            stackId="status"
            fill="var(--color-muted-foreground)"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface GroupAttendance {
  groupId: string;
  groupName: string | null;
  present: number;
  absent: number;
}

/**
 * Students' PRESENT and ABSENT per group: the sum of the attendance report's
 * student rows of each group. The attendance report is never paged, so these
 * sums use every row of the period (teacher rows are not included).
 */
export function studentAttendanceByGroup(rows: readonly AttendanceRow[]): GroupAttendance[] {
  const byGroup = new Map<string, GroupAttendance>();
  for (const row of rows) {
    if (row.subjectType !== 'STUDENT') continue;
    const entry = byGroup.get(row.groupId) ?? {
      groupId: row.groupId,
      groupName: row.groupName,
      present: 0,
      absent: 0,
    };
    entry.present += row.present;
    entry.absent += row.absent;
    byGroup.set(row.groupId, entry);
  }
  return [...byGroup.values()];
}

export function GroupAttendanceChart({ groups }: { groups: readonly GroupAttendance[] }) {
  const { t } = useTranslation('reports');
  const { language, rtl } = useChartLanguage();
  const data = groups.map((group) => ({
    name: group.groupName ?? t('unnamed.group'),
    present: group.present,
    absent: group.absent,
  }));
  const summary = data
    .map(
      (row) =>
        `${row.name}: ${t('attendance.present')} ${formatNumber(row.present, language)}${t('separator')}${t('attendance.absent')} ${formatNumber(row.absent, language)}`,
    )
    .join('. ');

  return (
    <div
      role="img"
      aria-label={summary}
      className="w-full min-w-0"
      style={{ height: Math.max(160, data.length * 44 + 64) }}
      dir="ltr"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid horizontal={false} stroke="var(--color-border)" />
          <XAxis
            type="number"
            allowDecimals={false}
            reversed={rtl}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => formatNumber(value, language)}
          />
          <YAxis
            type="category"
            dataKey="name"
            orientation={rtl ? 'right' : 'left'}
            width={120}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-muted)' }}
            contentStyle={TOOLTIP_STYLE}
            formatter={(value) => formatNumber(Number(value), language)}
          />
          <Legend wrapperStyle={{ fontSize: 13 }} />
          <Bar
            dataKey="present"
            name={t('attendance.present')}
            stackId="attendance"
            fill="var(--color-success)"
          />
          <Bar
            dataKey="absent"
            name={t('attendance.absent')}
            stackId="attendance"
            fill="var(--color-destructive)"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
