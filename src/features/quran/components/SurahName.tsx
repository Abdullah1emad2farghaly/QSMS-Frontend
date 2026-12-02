import { useTranslation } from 'react-i18next';

import { formatNumber } from '@/lib/utils/format-number';

import { useSurah } from '../hooks/useSurahs';

/**
 * A surah shown by its number and Arabic name (`GET /quran/surahs`); only the
 * number while the names are loading or unavailable (nothing is invented).
 */
export function SurahName({ number }: { number: number }) {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const surah = useSurah(number);
  const formatted = formatNumber(number, language);
  return (
    <>
      {surah
        ? t('surah.label', { number: formatted, name: surah.nameAr })
        : t('surah.numberOnly', { number: formatted })}
    </>
  );
}
