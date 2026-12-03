import { useTranslation } from 'react-i18next';

import { Skeleton } from '@/components/ui';
import { useQuranAyah, useQuranPageLayout, useSurahs } from '@/features/quran';
import { formatNumber } from '@/lib/utils/format-number';

/** A short Quran text in its own font, cut to two lines. */
function Excerpt({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg border border-ornament/30 bg-paper px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        lang="ar"
        dir="rtl"
        className="line-clamp-2 font-quran text-xl leading-loose text-paper-foreground"
      >
        {text}
      </p>
    </div>
  );
}

/**
 * The ayah a range starts with (`GET /quran/surahs/{surah}/ayahs/{ayah}`), so
 * the Teacher sees what they chose. Nothing shows for an incomplete start or
 * one that does not exist (the form or the API says why).
 */
export function StartPreview({ point }: { point: { surah: number; ayah: number } | null }) {
  const { t } = useTranslation('quran');
  const ayah = useQuranAyah(point);
  if (point === null || ayah.isError) return null;
  if (!ayah.data) return <Skeleton className="h-16 w-full rounded-lg" />;
  return <Excerpt label={t('preview.startsWith')} text={ayah.data.text} />;
}

/** Where a Mushaf page starts (`GET /quran/pages/{page}`), and that ayah's text. */
export function PagePreview({ page }: { page: number | null }) {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const layout = useQuranPageLayout(page);
  const surahs = useSurahs();
  const first = layout.data?.firstAyah ?? null;
  const ayah = useQuranAyah(first ? { surah: first.surah, ayah: first.ayah } : null);
  if (page === null || layout.isError) return null;
  if (!first || !ayah.data) return <Skeleton className="h-16 w-full rounded-lg" />;
  const name =
    surahs.data?.find((surah) => surah.number === first.surah)?.nameAr ??
    formatNumber(first.surah, language);
  return (
    <Excerpt
      label={t('preview.pageStarts', {
        page: formatNumber(page, language),
        surah: name,
        ayah: formatNumber(first.ayah, language),
      })}
      text={ayah.data.text}
    />
  );
}
