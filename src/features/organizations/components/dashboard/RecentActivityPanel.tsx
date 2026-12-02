import {
  ArrowLeftRight,
  Ban,
  CircleCheck,
  CircleX,
  FilePen,
  FilePlus2,
  History,
  Power,
  ShieldUser,
  Trash2,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils/cn';
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format-date';

import { ORGANIZATION_ROUTES } from '../../constants/routes';
import { useRecentActivity } from '../../hooks/useDashboard';
import type { AuditAction, AuditRecord } from '../../types/dashboard.types';
import { DashboardPanel, PanelError } from './DashboardPanel';

interface ActionStyle {
  icon: LucideIcon;
  tone: string;
}

const ACTION_STYLE: Record<AuditAction, ActionStyle> = {
  CREATE: { icon: FilePlus2, tone: 'bg-primary-soft text-primary' },
  UPDATE: { icon: FilePen, tone: 'bg-muted text-muted-foreground' },
  CORRECTION: { icon: FilePen, tone: 'bg-muted text-muted-foreground' },
  DELETE: { icon: Trash2, tone: 'bg-destructive-soft text-destructive' },
  ACTIVATE: { icon: Power, tone: 'bg-success-soft text-success' },
  DEACTIVATE: { icon: Ban, tone: 'bg-muted text-muted-foreground' },
  APPROVE: { icon: CircleCheck, tone: 'bg-success-soft text-success' },
  REJECT: { icon: CircleX, tone: 'bg-destructive-soft text-destructive' },
  ROLE_CHANGE: { icon: ShieldUser, tone: 'bg-primary-soft text-primary' },
  RELATIONSHIP_CHANGE: { icon: ArrowLeftRight, tone: 'bg-muted text-muted-foreground' },
  STATUS_CHANGE: { icon: ArrowLeftRight, tone: 'bg-muted text-muted-foreground' },
  PAYMENT: { icon: Wallet, tone: 'bg-success-soft text-success' },
  WAIVER: { icon: Wallet, tone: 'bg-warning-soft text-warning' },
};

const UNKNOWN_ACTION_STYLE: ActionStyle = { icon: History, tone: 'bg-muted text-muted-foreground' };

const isKnownAction = (value: string): value is AuditAction => Object.hasOwn(ACTION_STYLE, value);

/** Record kinds with a translated name; any other `entityType` is shown as the API sends it. */
const KNOWN_ENTITY_TYPES = [
  'School',
  'Organization',
  'Student',
  'Teacher',
  'Parent',
  'Group',
  'Subscription',
  'Payment',
  'Exam',
] as const;
type KnownEntityType = (typeof KNOWN_ENTITY_TYPES)[number];

const isKnownEntityType = (value: string): value is KnownEntityType =>
  (KNOWN_ENTITY_TYPES as readonly string[]).includes(value);

function ActivityRow({ record, language }: { record: AuditRecord; language: string }) {
  const { t } = useTranslation('organization');
  // An action added to the API after this build is shown as sent, with a neutral icon.
  const known = isKnownAction(record.action);
  const style = known ? ACTION_STYLE[record.action] : UNKNOWN_ACTION_STYLE;
  const actor =
    record.actorName ??
    (record.actorUserId === null
      ? t('dashboard.activity.system')
      : t('dashboard.activity.unknownActor'));
  const action = known ? t(`dashboard.activity.actions.${record.action}`) : record.action;
  const entity = isKnownEntityType(record.entityType)
    ? t(`dashboard.activity.entityTypes.${record.entityType}`)
    : record.entityType;

  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <span
        aria-hidden
        className={cn('mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg', style.tone)}
      >
        <style.icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-medium">{actor}</span>
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t('dashboard.activity.summary', { action, entity })}
        </p>
      </div>
      <time
        dateTime={record.timestamp}
        title={formatDateTime(record.timestamp, language)}
        className="shrink-0 text-xs whitespace-nowrap text-muted-foreground"
      >
        {formatRelativeTime(record.timestamp, language)}
      </time>
    </li>
  );
}

/** The newest audit records of the active organization (`GET /audit-logs`). */
export function RecentActivityPanel() {
  const { t, i18n } = useTranslation('organization');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const activity = useRecentActivity();
  const page = activity.data;

  return (
    <DashboardPanel
      headingId="dashboard-activity"
      title={t('dashboard.activity.title')}
      description={t('dashboard.activity.description')}
      busy={activity.isFetching && !activity.isPending}
      footer={
        page && page.items.length > 0 ? (
          <Link
            to={ORGANIZATION_ROUTES.ACTIVITY_LOG}
            className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {t('dashboard.activity.viewAll')}
          </Link>
        ) : undefined
      }
    >
      {page ? (
        page.items.length === 0 ? (
          <EmptyState
            icon={History}
            className="py-8"
            title={t('dashboard.activity.emptyTitle')}
            description={t('dashboard.activity.emptyDescription')}
          />
        ) : (
          <ul className="divide-y divide-border">
            {page.items.map((record) => (
              <ActivityRow key={record.id} record={record} language={language} />
            ))}
          </ul>
        )
      ) : activity.isError ? (
        <PanelError
          error={activity.error}
          retrying={activity.isFetching}
          onRetry={() => void activity.refetch()}
        />
      ) : (
        <div role="status" className="space-y-4">
          <span className="sr-only">{t('dashboard.loading')}</span>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex gap-3">
              <Skeleton className="size-8 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardPanel>
  );
}
