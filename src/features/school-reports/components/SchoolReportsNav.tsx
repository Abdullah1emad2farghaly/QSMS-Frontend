import {
  BookOpen,
  CalendarCheck,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Repeat,
  Star,
  UserRound,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { Combobox, FormField, type ComboboxOption } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

import { SCHOOL_REPORTS_ROUTES } from '../constants/routes';
import { withPeriod, type SchoolReportFilters } from '../utils/school-report-query';

export type SchoolReportPage =
  | 'overview'
  | 'attendance'
  | 'memorization'
  | 'revision'
  | 'evaluation'
  | 'payment'
  | 'group'
  | 'student'
  | 'studentSessions'
  | 'teacher'
  | 'parents';

interface NavEntry {
  page: SchoolReportPage;
  icon: LucideIcon;
}

/** The school as a whole, then one group, student, teacher or parent. */
const SECTIONS: { key: 'school' | 'one'; entries: NavEntry[] }[] = [
  {
    key: 'school',
    entries: [
      { page: 'overview', icon: LayoutDashboard },
      { page: 'attendance', icon: CalendarCheck },
      { page: 'memorization', icon: BookOpen },
      { page: 'revision', icon: Repeat },
      { page: 'evaluation', icon: Star },
      { page: 'payment', icon: Wallet },
    ],
  },
  {
    key: 'one',
    entries: [
      { page: 'group', icon: UsersRound },
      { page: 'student', icon: GraduationCap },
      { page: 'studentSessions', icon: ListChecks },
      { page: 'teacher', icon: UserRound },
      { page: 'parents', icon: Users },
    ],
  },
];

const PAGES: readonly SchoolReportPage[] = SECTIONS.flatMap(({ entries }) =>
  entries.map(({ page }) => page),
);

const pathOf = (page: SchoolReportPage) =>
  page === 'overview'
    ? SCHOOL_REPORTS_ROUTES.HUB
    : page === 'studentSessions'
      ? SCHOOL_REPORTS_ROUTES.STUDENT_SESSIONS
      : SCHOOL_REPORTS_ROUTES.report(page);

/**
 * Moves between the reports, keeping the period. Wrapping links from small
 * tablets up; on phones one searchable choice (nothing scrolls sideways).
 */
export function SchoolReportsNav({
  current,
  filters,
}: {
  current: SchoolReportPage;
  filters: SchoolReportFilters;
}) {
  const { t } = useTranslation('schoolReports');
  const navigate = useNavigate();
  const options = useMemo<ComboboxOption[]>(
    () =>
      SECTIONS.flatMap(({ key, entries }) =>
        entries.map(({ page }) => ({
          value: page,
          label: t(`pages.${page}.nav`),
          description: t(`nav.${key}`),
        })),
      ),
    [t],
  );

  return (
    <div className="mb-6">
      <div className="sm:hidden">
        <FormField label={t('nav.switch')}>
          {(control) => (
            <Combobox
              {...control}
              value={current}
              onChange={(value) => {
                const page = PAGES.find((candidate) => candidate === value);
                if (page && page !== current) void navigate(withPeriod(pathOf(page), filters));
              }}
              options={options}
            />
          )}
        </FormField>
      </div>
      <nav aria-label={t('nav.label')} className="hidden space-y-3 sm:block">
        {SECTIONS.map(({ key, entries }) => (
          <div key={key} className="flex flex-wrap items-center gap-2">
            <span className="w-full text-xs font-medium tracking-wide text-muted-foreground uppercase lg:w-auto lg:min-w-28">
              {t(`nav.${key}`)}
            </span>
            <ul className="flex flex-wrap gap-1.5">
              {entries.map(({ page, icon: Icon }) => (
                <li key={page}>
                  <Link
                    to={withPeriod(pathOf(page), filters)}
                    aria-current={page === current ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none',
                      page === current
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-surface text-muted-foreground hover:border-primary/40 hover:text-foreground',
                    )}
                  >
                    <Icon aria-hidden className="size-4" />
                    {t(`pages.${page}.nav`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}
