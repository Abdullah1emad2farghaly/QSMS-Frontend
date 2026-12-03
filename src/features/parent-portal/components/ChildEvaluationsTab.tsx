import { Quote, Star } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { EvaluationScores, type Evaluation } from '@/features/academics';
import type { StudentWithGroup } from '@/features/students';

import { HISTORY_PAGE_SIZE } from '../constants/query-keys';
import { useChildEvaluations } from '../hooks/useChildEvaluations';
import { ChildHistory, type HistoryPaging } from './ChildHistory';
import { SessionWhen } from './SessionWhen';

/**
 * One evaluation: its session (date, time, group), the scores the API
 * returned (each on the 0–10 scale, in a fixed category order) and the
 * Teacher's one note, when there is one. Current values only: a Parent never
 * receives earlier ones.
 */
function EvaluationRow({
  evaluation,
  child,
  language,
}: {
  evaluation: Evaluation;
  child: StudentWithGroup;
  language: string;
}) {
  const { t } = useTranslation('parentPortal');
  return (
    <li className="grid gap-4 rounded-2xl border border-border bg-surface px-4 py-3.5 shadow-card sm:px-5 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] lg:items-start">
      <SessionWhen record={evaluation} child={child} language={language} />
      <div className="min-w-0 space-y-3">
        <EvaluationScores scores={evaluation.scores} language={language} />
        {evaluation.note === null ? null : (
          <blockquote className="flex gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm text-pretty">
            <Quote aria-hidden className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
            <span className="sr-only">{t('child.evaluations.note')}</span>
            <span dir="auto" className="min-w-0 break-words">
              {evaluation.note}
            </span>
          </blockquote>
        )}
      </div>
    </li>
  );
}

/**
 * The child's evaluations (`GET /evaluations/students/{id}`), one page at a
 * time as the API returns them, newest session first by default. Nothing is
 * averaged or summed here.
 */
export function ChildEvaluationsTab({
  child,
  ...paging
}: HistoryPaging & { child: StudentWithGroup }) {
  const { t, i18n } = useTranslation('parentPortal');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { page, sort } = paging;
  const params = useMemo(() => ({ page, pageSize: HISTORY_PAGE_SIZE, sort }), [page, sort]);
  const evaluations = useChildEvaluations(child.id, params);

  return (
    <ChildHistory
      {...paging}
      query={evaluations}
      label={t('child.tabs.evaluations')}
      errorTitle={t('history.evaluations.error', { ns: 'academics' })}
      emptyIcon={Star}
      emptyTitle={t('child.evaluations.emptyTitle')}
      emptyDescription={t('child.evaluations.emptyDescription')}
      renderRow={(evaluation) => (
        <EvaluationRow
          key={evaluation.id}
          evaluation={evaluation}
          child={child}
          language={language}
        />
      )}
    />
  );
}
