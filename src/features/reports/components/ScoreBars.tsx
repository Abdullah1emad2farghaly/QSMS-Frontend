import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/lib/utils/format-number';

import { SCORE_CATEGORIES, type EvaluationFigures } from '../types/report.types';

/** The API's scores are 0.00–10.00. */
const MAX_SCORE = 10;

export function formatAverage(average: number | null, language: string): string | null {
  return average === null
    ? null
    : new Intl.NumberFormat(language, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(average);
}

/**
 * The mean of each category as the API computed it, on its 0–10 scale. Each
 * category stands alone: there is no overall score. No score means "no scores",
 * never 0.
 */
export function ScoreBars({ figures }: { figures: EvaluationFigures }) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;

  return (
    <ul className="space-y-4">
      {SCORE_CATEGORIES.map((category) => {
        const { count, average } = figures.scores[category];
        const shown = formatAverage(average, language);
        return (
          <li key={category} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{t(`scores.${category}`)}</span>
              <span className="text-muted-foreground tabular-nums">
                {shown === null
                  ? t('scores.none')
                  : t('scores.average', { average: shown, max: formatNumber(MAX_SCORE, language) })}
                {' · '}
                {t('scores.count', { count, formatted: formatNumber(count, language) })}
              </span>
            </div>
            <div
              role="img"
              aria-label={
                shown === null
                  ? t('scores.noneLabel', { category: t(`scores.${category}`) })
                  : t('scores.label', { category: t(`scores.${category}`), average: shown })
              }
              className="h-2 w-full overflow-hidden rounded-full bg-muted"
            >
              {average === null ? null : (
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(Math.max(average / MAX_SCORE, 0), 1) * 100}%` }}
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
