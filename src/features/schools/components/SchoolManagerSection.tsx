import { RotateCw, UserMinus, UserPlus, UserRound, UserRoundX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Badge, Button, Skeleton } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils/format-date';

import { useSchoolManager, useSchoolManagerHistory } from '../hooks/useSchools';
import type { School, SchoolManagerAssignment } from '../types/school.types';
import { AssignManagerDialog } from './AssignManagerDialog';
import { EndManagerDialog } from './EndManagerDialog';
import { SchoolSection } from './SchoolSection';

function QueryError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  const { t } = useTranslation('schools');
  return (
    <Alert
      tone="danger"
      title={t('manager.error')}
      action={
        <Button variant="secondary" size="sm" loading={retrying} onClick={onRetry}>
          {retrying ? null : <RotateCw aria-hidden className="size-3.5" />}
          {t('actions.retry', { ns: 'common' })}
        </Button>
      }
    >
      {getErrorMessage(error)}
    </Alert>
  );
}

/** Name (or why there is none), phone and account state of a manager assignment. */
function ManagerIdentity({ assignment }: { assignment: SchoolManagerAssignment }) {
  const { t } = useTranslation('schools');
  const user = assignment.user;
  if (!user) return <p className="text-sm text-muted-foreground">{t('manager.accountRemoved')}</p>;
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
        <span className="min-w-0 break-words">{user.fullName ?? t('manager.noName')}</span>
        {user.isActive ? null : <Badge>{t('manager.accountInactive')}</Badge>}
      </p>
      <bdi dir="ltr" className="block text-xs text-muted-foreground tabular-nums">
        {user.phone}
      </bdi>
    </div>
  );
}

/**
 * The school's manager (`GET /schools/{id}/manager`) and every previous one
 * (`/manager/history`), with the two operations the API offers: appoint a
 * manager (`PUT`, ACTIVE school without one) and end the current link
 * (`DELETE`). A school has at most one manager: replacing means ending first.
 */
export function SchoolManagerSection({ school }: { school: School }) {
  const { t, i18n } = useTranslation('schools');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const schoolId = school.id;
  const [dialog, setDialog] = useState<'assign' | 'end' | null>(null);
  // The manager being ended stays known while the dialog is open, even after the page reloads.
  const [endTarget, setEndTarget] = useState<SchoolManagerAssignment | null>(null);
  const current = useSchoolManager(schoolId, { enabled: true });
  const history = useSchoolManagerHistory(schoolId, { enabled: true });
  const manager = current.data?.manager;
  const loaded = current.isSuccess;
  const canAssign = loaded && !manager && school.status === 'ACTIVE';
  const canEnd = loaded && Boolean(manager);
  // The API lists the oldest first; the newest reads first here.
  const past = (history.data ?? []).filter((assignment) => !assignment.isActive).toReversed();

  return (
    <SchoolSection
      headingId="school-manager"
      title={t('manager.title')}
      aside={
        canAssign ? (
          <Button size="sm" onClick={() => setDialog('assign')}>
            <UserPlus aria-hidden className="size-3.5" />
            {t('managerActions.assign.open')}
          </Button>
        ) : canEnd ? (
          <Button
            size="sm"
            variant="danger-outline"
            onClick={() => {
              setEndTarget(manager ?? null);
              setDialog('end');
            }}
          >
            <UserMinus aria-hidden className="size-3.5" />
            {t('managerActions.end.open')}
          </Button>
        ) : null
      }
    >
      <div className="space-y-5 px-5 py-4">
        {current.isError ? (
          <QueryError
            error={current.error}
            retrying={current.isFetching}
            onRetry={() => void current.refetch()}
          />
        ) : current.isPending ? (
          <div role="status" className="flex items-center gap-3">
            <span className="sr-only">{t('loading')}</span>
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        ) : manager ? (
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"
            >
              <UserRound className="size-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <ManagerIdentity assignment={manager} />
              <p className="text-xs text-muted-foreground">
                {t('manager.since', { date: formatDate(manager.assignedAt, language) })}{' '}
                {t(`manager.source.${manager.source}`)}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-full bg-muted"
            >
              <UserRoundX className="size-5" />
            </span>
            <span>
              {t('manager.none')}
              {school.status !== 'ACTIVE' ? (
                <span className="block text-xs">{t('managerActions.assign.activeOnly')}</span>
              ) : null}
            </span>
          </div>
        )}

        <div>
          <h3 className="mb-2 text-sm font-medium">{t('manager.historyTitle')}</h3>
          {history.isError ? (
            <QueryError
              error={history.error}
              retrying={history.isFetching}
              onRetry={() => void history.refetch()}
            />
          ) : history.isPending ? (
            <div role="status" className="space-y-2">
              <span className="sr-only">{t('loading')}</span>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : past.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {(history.data ?? []).length === 0 ? t('manager.neverHad') : t('manager.noPrevious')}
            </p>
          ) : (
            <ol className="divide-y divide-border rounded-xl border border-border">
              {past.map((assignment) => (
                <li
                  key={assignment.id}
                  className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <ManagerIdentity assignment={assignment} />
                  <p className="shrink-0 text-xs text-muted-foreground">
                    {t('manager.period', {
                      from: formatDate(assignment.assignedAt, language),
                      to: assignment.revokedAt
                        ? formatDate(assignment.revokedAt, language)
                        : t('manager.unknownEnd'),
                    })}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
      <AssignManagerDialog
        school={school}
        open={dialog === 'assign'}
        onOpenChange={(open) => setDialog(open ? 'assign' : null)}
      />
      {endTarget ? (
        <EndManagerDialog
          school={school}
          manager={endTarget}
          open={dialog === 'end'}
          onOpenChange={(open) => setDialog(open ? 'end' : null)}
        />
      ) : null}
    </SchoolSection>
  );
}
