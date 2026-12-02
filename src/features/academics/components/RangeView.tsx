import { ArrowLeftRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useSurahs } from '@/features/quran';
import { formatNumber } from '@/lib/utils/format-number';

import type { QuranRange } from '../types/academics.types';

/**
 * A Quran range as the API calculated it: the first and last ayah (with the
 * surah names), how many ayahs it covers, and the request it came from
 * (unit, amount, direction). Nothing is recalculated here.
 */
export function RangeView({ range, language }: { range: QuranRange; language: string }) {
  const { t } = useTranslation('academics');
  const surahs = useSurahs();
  const name = (number: number) =>
    surahs.data?.find((surah) => surah.number === number)?.nameAr ??
    t('range.surahNumber', { number: formatNumber(number, language) });

  const { first, last, request } = range;
  const span =
    first.surah === last.surah
      ? t('range.sameSurah', {
          surah: name(first.surah),
          from: formatNumber(first.ayah, language),
          to: formatNumber(last.ayah, language),
        })
      : t('range.acrossSurahs', {
          fromSurah: name(first.surah),
          from: formatNumber(first.ayah, language),
          toSurah: name(last.surah),
          to: formatNumber(last.ayah, language),
        });

  return (
    <div className="min-w-0 space-y-0.5">
      <p className="font-medium break-words">{span}</p>
      <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
        <span>
          {t('range.ayahs', {
            count: range.ayahCount,
            formatted: formatNumber(range.ayahCount, language),
          })}
        </span>
        <span aria-hidden>·</span>
        <span>
          {t(`range.unit.${request.unit}`, {
            count: request.amount,
            formatted: formatNumber(request.amount, language),
          })}
        </span>
        {request.direction === 'BACKWARD' ? (
          <>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <ArrowLeftRight aria-hidden className="size-3" />
              {t('range.backward')}
            </span>
          </>
        ) : null}
      </p>
    </div>
  );
}
