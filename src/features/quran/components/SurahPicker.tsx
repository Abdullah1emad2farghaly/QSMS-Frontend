import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

import { useSurahs } from '../hooks/useSurahs';

interface SurahPickerProps extends Partial<FieldControlProps> {
  /** The surah NUMBER (1–114), or null. */
  value: number | null;
  onChange: (number: number | null) => void;
  onBlur?: () => void;
}

/**
 * Chooses a surah by its number, from `GET /quran/surahs` (114, in order),
 * searchable by name or number.
 */
export function SurahPicker({ value, onChange, onBlur, ...control }: SurahPickerProps) {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const surahs = useSurahs();

  const options = useMemo<ComboboxOption[]>(
    () =>
      (surahs.data ?? []).map((surah) => ({
        value: String(surah.number),
        label: t('surah.label', {
          number: formatNumber(surah.number, language),
          name: surah.nameAr,
        }),
        description: t('surah.ayahs', {
          count: surah.ayahCount,
          formatted: formatNumber(surah.ayahCount, language),
        }),
        keywords: [String(surah.number), surah.nameAr],
      })),
    [surahs.data, t, language],
  );

  return (
    <Combobox
      {...control}
      value={value === null ? null : String(value)}
      onChange={(next) => onChange(next === null ? null : Number(next))}
      onBlur={onBlur}
      options={options}
      loading={surahs.isLoading}
      error={surahs.isError ? getErrorMessage(surahs.error) : null}
      onRetry={() => void surahs.refetch()}
      placeholder={t('picker.placeholder')}
      searchPlaceholder={t('picker.search')}
      emptyMessage={t('picker.empty')}
    />
  );
}
