import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import { useSurah } from '../hooks/useSurahs';

/** A small eight-pointed star, the ornament at both ends of a banner. */
function Rosette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-5 shrink-0 text-ornament', className)}>
      <path
        fill="currentColor"
        d="M12 1.5l2.6 4.2 4.8-1.1-1.1 4.8 4.2 2.6-4.2 2.6 1.1 4.8-4.8-1.1L12 22.5l-2.6-4.2-4.8 1.1 1.1-4.8L1.5 12l4.2-2.6-1.1-4.8 4.8 1.1z"
        opacity="0.85"
      />
      <circle cx="12" cy="12" r="3.2" className="fill-paper" />
    </svg>
  );
}

/**
 * The banner that opens a surah, as a printed Mushaf frames it: the surah's
 * name between two ornaments, and its number of ayahs. The name comes from
 * `GET /quran/surahs`; only the number shows while it loads.
 */
export function SurahBanner({ surah, as: Tag = 'h2' }: { surah: number; as?: 'h1' | 'h2' | 'h3' }) {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const info = useSurah(surah);
  return (
    <div className="rounded-xl border-2 border-ornament/50 p-1">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-ornament/40 bg-ornament/10 px-3 py-2">
        <Rosette />
        <div className="min-w-0 text-center">
          <Tag
            lang="ar"
            dir="rtl"
            className="font-quran text-2xl leading-snug text-paper-foreground"
          >
            {info
              ? t('mushaf.surahTitle', { name: info.nameAr })
              : t('surah.numberOnly', { number: formatNumber(surah, language) })}
          </Tag>
          {info ? (
            <p className="text-xs text-muted-foreground">
              {t('surah.ayahs', {
                count: info.ayahCount,
                formatted: formatNumber(info.ayahCount, language),
              })}
            </p>
          ) : null}
        </div>
        <Rosette />
      </div>
    </div>
  );
}
