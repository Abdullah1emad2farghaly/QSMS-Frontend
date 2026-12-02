import {
  BookOpen,
  CalendarClock,
  CircleCheck,
  CircleDashed,
  CircleSlash,
  RotateCw,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Badge, Button, Skeleton, StatusBadge } from '@/components/ui';
import { useAllGroupMembers, type Group } from '@/features/groups';
import { getErrorMessage } from '@/lib/api';

import { useSessionStudy } from '../hooks/useAcademics';
import type { StudyAssignment, StudyKind, StudyRecord } from '../types/academics.types';
import { RangeView } from './RangeView';
import { StudentLabel } from './StudentLabel';

/** Whether a record is exactly the scheduled assignment (computed by the API, never here). */
export function MatchBadge({ value }: { value: boolean | null }) {
  const { t } = useTranslation('academics');
  if (value === null)
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <CircleDashed aria-hidden className="size-3.5" />
        {t('study.match.none')}
      </span>
    );
  return value ? (
    <StatusBadge tone="success" label={t('study.match.yes')} />
  ) : (
    <StatusBadge tone="warning" label={t('study.match.no')} />
  );
}

function Block({
  id,
  icon: Icon,
  title,
  description,
  children,
}: {
  id: string;
  icon: typeof BookOpen;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-2xl border border-border bg-surface shadow-card"
    >
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <h2 id={id} className="font-semibold">
            {title}
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function AssignmentList({
  assignments,
  names,
  language,
  empty,
}: {
  assignments: StudyAssignment[];
  names: ReadonlyMap<string, string>;
  language: string;
  empty: string;
}) {
  const { t } = useTranslation('academics');
  if (assignments.length === 0)
    return <p className="px-5 py-6 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y divide-border">
      {assignments.map((assignment) => (
        <li
          key={assignment.id}
          className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              {assignment.studentId === null ? (
                t('study.wholeGroup')
              ) : (
                <StudentLabel studentId={assignment.studentId} names={names} />
              )}
            </p>
            <RangeView range={assignment.range} language={language} />
          </div>
          {assignment.status === 'CANCELLED' ? (
            <Badge>
              <CircleSlash aria-hidden className="me-1 inline size-3" />
              {t('study.cancelled')}
            </Badge>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function RecordList({
  records,
  names,
  language,
}: {
  records: StudyRecord[];
  names: ReadonlyMap<string, string>;
  language: string;
}) {
  return (
    <ul className="divide-y divide-border">
      {records.map((record) => (
        <li
          key={record.id}
          className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 space-y-1">
            <p className="font-medium break-words">
              <StudentLabel studentId={record.studentId} names={names} />
            </p>
            <RangeView range={record.range} language={language} />
          </div>
          <MatchBadge value={record.matchesAssignment} />
        </li>
      ))}
    </ul>
  );
}

/**
 * A session's memorization or revision, read-only for the School Manager:
 * what was scheduled for it, what each student recorded (and whether it is
 * exactly the assignment), and what its Teacher set for the next session.
 */
export function StudyPanel({
  kind,
  sessionId,
  group,
  language,
}: {
  kind: StudyKind;
  sessionId: string;
  group: Group;
  language: string;
}) {
  const { t } = useTranslation('academics');
  const study = useSessionStudy(kind, sessionId);
  const members = useAllGroupMembers(group.id);
  const names = new Map((members.data ?? []).map((member) => [member.studentId, member.fullName]));

  if (study.isError) {
    return (
      <Alert
        tone="danger"
        title={t(`study.${kind}.error`)}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={study.isFetching}
            onClick={() => void study.refetch()}
          >
            {study.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(study.error)}
      </Alert>
    );
  }
  if (!study.data) {
    return (
      <div role="status" className="space-y-4">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  const { scheduled, defined } = study.data;
  const records = study.data.records.filter((record) => record.sessionId === sessionId);

  return (
    <div className="space-y-6">
      <p className="text-sm text-pretty text-muted-foreground">{t('study.readOnly')}</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <Block
          id={`${kind}-scheduled`}
          icon={CalendarClock}
          title={t('study.scheduledTitle')}
          description={t(`study.${kind}.scheduledDescription`)}
        >
          <AssignmentList
            assignments={scheduled}
            names={names}
            language={language}
            empty={t('study.scheduledEmpty')}
          />
        </Block>
        <Block
          id={`${kind}-defined`}
          icon={BookOpen}
          title={t('study.definedTitle')}
          description={t('study.definedDescription')}
        >
          <AssignmentList
            assignments={defined}
            names={names}
            language={language}
            empty={t('study.definedEmpty')}
          />
        </Block>
      </div>
      <Block
        id={`${kind}-records`}
        icon={CircleCheck}
        title={t('study.recordsTitle')}
        description={t(`study.${kind}.recordsDescription`)}
      >
        {records.length === 0 ? (
          <EmptyState
            icon={CircleDashed}
            className="py-10"
            title={t(`study.${kind}.recordsEmpty`)}
          />
        ) : (
          <RecordList records={records} names={names} language={language} />
        )}
      </Block>
    </div>
  );
}
