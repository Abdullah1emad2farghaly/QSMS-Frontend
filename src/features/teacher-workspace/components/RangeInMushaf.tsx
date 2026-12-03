import { BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { RangeView, type QuranRange } from '@/features/academics';

import { TEACHER_AREA_ROUTES } from '../constants/routes';

/**
 * A range as the API calculated it, with a link that opens the Mushaf on it
 * (its first ayah, the whole range highlighted). The Mushaf opens in a new tab
 * so that nothing typed on the session page is lost.
 */
export function RangeInMushaf({ range, language }: { range: QuranRange; language: string }) {
  const { t } = useTranslation('quran');
  const { first, last } = range;
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-1">
      <RangeView range={range} language={language} />
      <Link
        to={TEACHER_AREA_ROUTES.mushafSurah(first.surah, first.ayah, last)}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <BookOpen aria-hidden className="size-3.5" />
        {t('mushaf.showRange')}
        <span className="sr-only">{t('mushaf.newTab')}</span>
      </Link>
    </div>
  );
}
