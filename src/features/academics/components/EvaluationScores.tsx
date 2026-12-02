import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import { EVALUATION_CATEGORIES, MAX_SCORE, type EvaluationScore } from '../types/academics.types';

/** A score of 0–10 with two decimals at most, as returned. */
export function formatScore(score: number, language: string): string {
  return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(score);
}

/**
 * The scores of one evaluation, in a fixed category order, each with a bar on
 * the 0–10 scale. Only the categories the API returned are shown.
 */
export function EvaluationScores({
  scores,
  language,
}: {
  scores: readonly EvaluationScore[];
  language: string;
}) {
  const { t } = useTranslation('academics');
  const ordered = EVALUATION_CATEGORIES.flatMap((category) =>
    scores.filter((score) => score.category === category),
  );
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {ordered.map((score) => {
        const width = Math.min(100, Math.max(0, (score.score / MAX_SCORE) * 100));
        return (
          <div key={score.category} className="min-w-0 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-sm text-muted-foreground">
                {t(`evaluations.category.${score.category}`)}
              </dt>
              <dd className="text-sm font-semibold tabular-nums">
                {t('evaluations.score', {
                  score: formatScore(score.score, language),
                  max: formatScore(MAX_SCORE, language),
                })}
              </dd>
            </div>
            <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
              <span
                className={cn(
                  'block h-full rounded-full',
                  score.score >= 8 ? 'bg-success' : score.score >= 5 ? 'bg-primary' : 'bg-warning',
                )}
                style={{ width: `${width}%` }}
              />
            </div>
          </div>
        );
      })}
    </dl>
  );
}
