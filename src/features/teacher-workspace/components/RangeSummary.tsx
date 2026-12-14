import { useTranslation } from 'react-i18next';

import { useSurahs } from '@/features/quran';
import { formatNumber } from '@/lib/utils/format-number';

import type { StudyRangeSummaryProps } from '../types/study-kit.types';
import type { RangeRequest, RevisionRangeRequest } from '../types/teacher-workspace.types';

/** A surah's name from the Quran structure, or its number until the list is loaded. */
function useSurahName(language: string) {
  const { t } = useTranslation('academics');
  const surahs = useSurahs();
  return (number: number) =>
    surahs.data?.find((surah) => surah.number === number)?.nameAr ??
    t('range.surahNumber', { number: formatNumber(number, language) });
}

function Summary({ text, backward }: { text: string; backward: boolean }) {
  const { t } = useTranslation('academics');
  return (
    <span className="break-words">
      {text}
      {backward ? <span className="text-muted-foreground"> ({t('range.backward')})</span> : null}
    </span>
  );
}

/**
 * A staged memorization range in words, before the API calculates its ayahs:
 * where it starts, the unit and the amount (and the direction when backward).
 */
export function MemorizationRangeSummary({
  range,
  language,
}: StudyRangeSummaryProps<RangeRequest>) {
  const { t } = useTranslation('teacherWorkspace');
  const academics = useTranslation('academics');
  const surah = useSurahName(language);
  const amount = academics.t(`range.unit.${range.unit}`, {
    count: range.amount,
    formatted: formatNumber(range.amount, language),
  });
  const text =
    range.start.ayah === null
      ? t('recitation.summary.fromSurah', { surah: surah(range.start.surah), amount })
      : t('recitation.summary.fromAyah', {
          surah: surah(range.start.surah),
          ayah: formatNumber(range.start.ayah, language),
          amount,
        });
  return <Summary text={text} backward={range.direction === 'BACKWARD'} />;
}

/**
 * A staged revision range in words, in the form it was entered: a start (ayah,
 * page, quarter or surah) and an amount, or complete surahs from one to another.
 */
export function RevisionRangeSummary({
  range,
  language,
}: StudyRangeSummaryProps<RevisionRangeRequest>) {
  const { t } = useTranslation('teacherWorkspace');
  const academics = useTranslation('academics');
  const surah = useSurahName(language);

  if ('fromSurah' in range) {
    return (
      <Summary
        text={t('recitation.summary.surahToSurah', {
          from: surah(range.fromSurah),
          to: surah(range.toSurah),
        })}
        backward={false}
      />
    );
  }

  const amount = academics.t(`range.unit.${range.unit}`, {
    count: range.amount,
    formatted: formatNumber(range.amount, language),
  });
  const start = formatNumber(range.start, language);
  const text =
    range.unit === 'AYAHS'
      ? t('recitation.summary.fromAyah', { surah: surah(range.surah), ayah: start, amount })
      : range.unit === 'PAGES'
        ? t('recitation.summary.fromPage', { page: start, amount })
        : range.unit === 'QUARTERS'
          ? t('recitation.summary.fromQuarter', { quarter: start, amount })
          : t('recitation.summary.fromSurah', { surah: surah(range.start), amount });
  return <Summary text={text} backward={range.direction === 'BACKWARD'} />;
}
