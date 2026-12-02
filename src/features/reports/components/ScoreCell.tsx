import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/lib/utils/format-number';

import type { CategoryScore } from '../types/report.types';
import { formatAverage } from './ScoreBars';

/** "7.25 (4)": the API's mean and how many scores it averages; "—" with a label when there is none. */
export function ScoreCell({ score }: { score: CategoryScore }) {
  const { t, i18n } = useTranslation('reports');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const average = formatAverage(score.average, language);
  if (average === null) {
    return (
      <span className="text-muted-foreground" title={t('scores.none')}>
        <span aria-hidden>—</span>
        <span className="sr-only">{t('scores.none')}</span>
      </span>
    );
  }
  return (
    <span>
      <span className="font-medium">{average}</span>{' '}
      <span className="text-xs text-muted-foreground">({formatNumber(score.count, language)})</span>
    </span>
  );
}
