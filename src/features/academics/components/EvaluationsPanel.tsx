import { Quote, RotateCw, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, Skeleton } from '@/components/ui';
import { useAllGroupMembers, type Group } from '@/features/groups';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';

import { useSessionEvaluations } from '../hooks/useAcademics';
import { EvaluationScores } from './EvaluationScores';
import { StudentLabel } from './StudentLabel';

/**
 * A session's evaluations, read-only for the School Manager (recording and
 * changing scores are the Teacher's). Only students with an evaluation are
 * listed: nothing creates a default or zero score.
 */
export function EvaluationsPanel({
  sessionId,
  group,
  language,
}: {
  sessionId: string;
  group: Group;
  language: string;
}) {
  const { t } = useTranslation('academics');
  const evaluations = useSessionEvaluations(sessionId);
  const members = useAllGroupMembers(group.id);
  const names = new Map((members.data ?? []).map((member) => [member.studentId, member.fullName]));

  if (evaluations.isError) {
    return (
      <Alert
        tone="danger"
        title={t('evaluations.error')}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={evaluations.isFetching}
            onClick={() => void evaluations.refetch()}
          >
            {evaluations.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
            {t('actions.retry', { ns: 'common' })}
          </Button>
        }
      >
        {getErrorMessage(evaluations.error)}
      </Alert>
    );
  }
  if (!evaluations.data) {
    return (
      <div role="status" className="grid gap-4 md:grid-cols-2">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
      </div>
    );
  }

  const list = evaluations.data.evaluations.filter((entry) => entry.sessionId === sessionId);
  if (list.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface shadow-card">
        <EmptyState
          icon={Star}
          title={t('evaluations.emptyTitle')}
          description={t('evaluations.emptyDescription')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-pretty text-muted-foreground">{t('evaluations.readOnly')}</p>
      <ul className="grid gap-4 md:grid-cols-2">
        {list.map((evaluation) => (
          <li
            key={evaluation.id}
            className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
          >
            <div className="min-w-0">
              <p className="font-semibold break-words">
                <StudentLabel studentId={evaluation.studentId} names={names} />
              </p>
              <p className="text-xs text-muted-foreground">
                {t('evaluations.recordedAt', {
                  date: formatDateTime(evaluation.recordedAt, language),
                })}
              </p>
            </div>
            <EvaluationScores scores={evaluation.scores} language={language} />
            {evaluation.note === null ? null : (
              <blockquote className="flex gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm text-pretty">
                <Quote aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{evaluation.note}</span>
              </blockquote>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
