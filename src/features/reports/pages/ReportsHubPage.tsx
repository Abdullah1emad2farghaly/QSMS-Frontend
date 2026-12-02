import {
  BookOpen,
  CalendarCheck,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  Repeat,
  Star,
  UserRound,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageContainer, PageHeader } from '@/components/shared';

import { REPORTS_ROUTES } from '../constants/routes';
import { AGGREGATED_REPORTS, DETAILED_REPORTS, type ReportKind } from '../types/report-kinds';

const ICONS: Record<ReportKind, LucideIcon> = {
  payment: Wallet,
  attendance: CalendarCheck,
  memorization: BookOpen,
  revision: Repeat,
  evaluation: Star,
  student: GraduationCap,
  group: UsersRound,
  teacher: UserRound,
  parents: Users,
  parent: Users,
};

/** The organization-wide lists: the aggregated reports, then the Parents list (0.74.0). */
const ORGANIZATION_REPORTS: readonly ReportKind[] = [...AGGREGATED_REPORTS, 'parents'];

function ReportLink({ kind }: { kind: ReportKind }) {
  const { t } = useTranslation('reports');
  const Icon = ICONS[kind];
  return (
    <li>
      <Link
        to={REPORTS_ROUTES.report(kind)}
        className="group flex h-full items-start gap-4 rounded-2xl border border-border bg-surface p-5 shadow-card transition-colors hover:border-primary/40 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"
        >
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1 space-y-1">
          <span className="block font-medium">{t(`kinds.${kind}.title`)}</span>
          <span className="block text-sm text-pretty text-muted-foreground">
            {t(`kinds.${kind}.description`)}
          </span>
        </span>
        <ChevronRight
          aria-hidden
          className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
        />
      </Link>
    </li>
  );
}

/**
 * Every report the API offers the Organization Manager, for the ACTIVE
 * organization only. The detailed Parent report is opened from a row of the
 * Parents list, the only documented source of the `parentId` it requires.
 */
export default function ReportsHubPage() {
  const { t } = useTranslation('reports');
  return (
    <PageContainer>
      <PageHeader title={t('hub.title')} description={t('hub.description')} />
      <div className="space-y-8">
        <section aria-labelledby="reports-aggregated" className="space-y-4">
          <div className="space-y-1">
            <h2 id="reports-aggregated" className="text-base font-semibold">
              {t('hub.aggregatedTitle')}
            </h2>
            <p className="text-sm text-muted-foreground">{t('hub.aggregatedDescription')}</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {ORGANIZATION_REPORTS.map((kind) => (
              <ReportLink key={kind} kind={kind} />
            ))}
          </ul>
        </section>
        <section aria-labelledby="reports-detailed" className="space-y-4">
          <div className="space-y-1">
            <h2 id="reports-detailed" className="text-base font-semibold">
              {t('hub.detailedTitle')}
            </h2>
            <p className="text-sm text-muted-foreground">{t('hub.detailedDescription')}</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {DETAILED_REPORTS.map((kind) => (
              <ReportLink key={kind} kind={kind} />
            ))}
          </ul>
        </section>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <ClipboardList aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t('hub.scopeNote')}
        </p>
      </div>
    </PageContainer>
  );
}
