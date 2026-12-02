import {
  Archive,
  ArrowRight,
  History,
  PenLine,
  RotateCw,
  Sparkles,
  UserRoundCog,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, Skeleton } from '@/components/ui';
import { SurahName } from '@/features/quran';
import { useSchoolTeachers } from '@/features/teachers';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';

import { useGroupHistory } from '../hooks/useGroups';
import {
  LEARNING_MODES,
  PROGRESSIONS,
  type Group,
  type GroupHistoryAction,
  type GroupHistoryEntry,
  type LearningMode,
  type Progression,
} from '../types/group.types';

const isLearningMode = (value: string | null): value is LearningMode =>
  (LEARNING_MODES as readonly (string | null)[]).includes(value);
const isProgression = (value: string | null): value is Progression =>
  (PROGRESSIONS as readonly (string | null)[]).includes(value);

const ACTION_ICON: Record<GroupHistoryAction, LucideIcon> = {
  CREATED: Sparkles,
  UPDATED: PenLine,
  TEACHER_CHANGED: UserRoundCog,
  ARCHIVED: Archive,
};

function Change({ label, from, to }: { label: string; from: ReactNode; to: ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-words">{from}</span>
      <ArrowRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180" />
      <span className="font-medium break-words">{to}</span>
    </p>
  );
}

function Entry({
  entry,
  teacherName,
  language,
}: {
  entry: GroupHistoryEntry;
  teacherName: (id: string | null) => string;
  language: string;
}) {
  const { t } = useTranslation('groups');
  const Icon = ACTION_ICON[entry.action];
  const mode = (value: string | null) =>
    isLearningMode(value) ? t(`learningMode.${value}.label`) : (value ?? '');
  const progression = (value: string | null) =>
    isProgression(value) ? t(`progression.${value}.label`) : (value ?? '');

  return (
    <li className="flex gap-4 px-5 py-4">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-muted-foreground"
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1.5 pt-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="font-medium">{t(`history.actions.${entry.action}`)}</p>
          <time dateTime={entry.occurredAt} className="text-xs text-muted-foreground">
            {formatDateTime(entry.occurredAt, language)}
          </time>
        </div>
        {entry.previousName !== null &&
        entry.newName !== null &&
        entry.previousName !== entry.newName ? (
          <Change label={t('fields.name')} from={entry.previousName} to={entry.newName} />
        ) : null}
        {entry.action === 'TEACHER_CHANGED' ? (
          <Change
            label={t('fields.teacher')}
            from={teacherName(entry.previousTeacherId)}
            to={teacherName(entry.newTeacherId)}
          />
        ) : null}
        {entry.previousLearningMode !== null && entry.newLearningMode !== null ? (
          <Change
            label={t('fields.learningMode')}
            from={mode(entry.previousLearningMode)}
            to={mode(entry.newLearningMode)}
          />
        ) : null}
        {entry.previousProgression !== null && entry.newProgression !== null ? (
          <Change
            label={t('fields.progression')}
            from={progression(entry.previousProgression)}
            to={progression(entry.newProgression)}
          />
        ) : null}
        {entry.previousStartingSurah !== null && entry.newStartingSurah !== null ? (
          <Change
            label={t('fields.startingSurah')}
            from={<SurahName number={entry.previousStartingSurah} />}
            to={<SurahName number={entry.newStartingSurah} />}
          />
        ) : null}
        {entry.reason ? (
          <p className="rounded-md bg-muted/60 px-3 py-2 text-sm break-words">
            <span className="text-muted-foreground">{t('history.reason')} </span>
            {entry.reason}
          </p>
        ) : null}
      </div>
    </li>
  );
}

/**
 * `GET /groups/{id}/history`: creation, corrections, Teacher changes and the
 * archive, newest first. Teachers are named from the school's Teacher list;
 * one no longer linked to the school is said so (the API gives only an id).
 */
export function GroupHistoryTab({ group }: { group: Group }) {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const history = useGroupHistory(group.id);
  const teachers = useSchoolTeachers();
  const entries = history.data ? [...history.data].reverse() : undefined;

  const teacherName = useMemo(() => {
    const names = new Map((teachers.data ?? []).map((teacher) => [teacher.id, teacher.name]));
    return (id: string | null) =>
      id === null ? t('teacher.none') : (names.get(id) ?? t('history.teacherNotListed'));
  }, [teachers.data, t]);

  if (history.isError && !history.data) {
    return (
      <Alert
        tone="danger"
        title={t('history.error')}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={history.isFetching}
            onClick={() => void history.refetch()}
          >
            {history.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(history.error)}
      </Alert>
    );
  }

  return (
    <section
      aria-label={t('history.title')}
      className="rounded-2xl border border-border bg-surface shadow-card"
    >
      {entries ? (
        entries.length === 0 ? (
          <EmptyState icon={History} className="py-10" title={t('history.emptyTitle')} />
        ) : (
          <ol className="divide-y divide-border">
            {entries.map((entry) => (
              <Entry key={entry.id} entry={entry} teacherName={teacherName} language={language} />
            ))}
          </ol>
        )
      ) : (
        <div role="status" className="space-y-3 p-5">
          <span className="sr-only">{t('loading')}</span>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}
    </section>
  );
}
