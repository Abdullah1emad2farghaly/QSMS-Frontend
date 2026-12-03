import { BookOpen, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';

import { PageContainer, UnavailableRecord } from '@/components/shared';
import { Button, Skeleton } from '@/components/ui';
import {
  AyahFlow,
  ayahElementId,
  Basmala,
  divisionStarts,
  globalPositionOf,
  mushafTextSize,
  parseAyahRef,
  QURAN_SURAHS,
  SurahBanner,
  surahItems,
  useJuzList,
  useMushafStore,
  useQuarters,
  useSurahAyahs,
  useSurahs,
  type QuranAyah,
  type Surah,
} from '@/features/quran';
import { formatNumber } from '@/lib/utils/format-number';

import { QueryContent } from '../components/QueryContent';
import { TEACHER_AREA_ROUTES } from '../constants/routes';

const navButton =
  'inline-flex h-9 items-center gap-1 rounded-lg border border-input bg-surface px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/** Text size, previous and next surah, and the page view of the chosen ayah. */
function ReaderTools({
  surah,
  pageOfSelection,
}: {
  surah: number;
  pageOfSelection: number | null;
}) {
  const { t } = useTranslation('quran');
  const { textSize, larger, smaller } = useMushafStore();
  return (
    <div
      role="toolbar"
      aria-label={t('reader.tools')}
      className="sticky top-16 z-20 -mx-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/90 p-2 backdrop-blur"
    >
      <div className="flex flex-wrap gap-2">
        {surah > 1 ? (
          <Link to={TEACHER_AREA_ROUTES.mushafSurah(surah - 1)} className={navButton}>
            <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
            {t('reader.previousSurah')}
          </Link>
        ) : null}
        {surah < QURAN_SURAHS ? (
          <Link to={TEACHER_AREA_ROUTES.mushafSurah(surah + 1)} className={navButton}>
            {t('reader.nextSurah')}
            <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
          </Link>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {pageOfSelection !== null ? (
          <Link to={TEACHER_AREA_ROUTES.mushafPage(pageOfSelection)} className={navButton}>
            <BookOpen aria-hidden className="size-4" />
            {t('reader.openPage')}
          </Link>
        ) : null}
        <Button
          variant="secondary"
          size="sm"
          onClick={smaller}
          disabled={textSize <= 0}
          aria-label={t('reader.smaller')}
        >
          <Minus aria-hidden className="size-4" />
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={larger}
          disabled={textSize >= 4}
          aria-label={t('reader.larger')}
        >
          <Plus aria-hidden className="size-4" />
        </Button>
      </div>
    </div>
  );
}

/** What is known about the chosen ayah: its page, juz and hizb. */
function SelectionInfo({ ayah, language }: { ayah: QuranAyah; language: string }) {
  const { t } = useTranslation('quran');
  return (
    <p aria-live="polite" className="text-center text-sm text-muted-foreground">
      {t('reader.selected', {
        ayah: formatNumber(ayah.ayah, language),
        page: formatNumber(ayah.firstPage, language),
        juz: formatNumber(ayah.juz, language),
        hizb: formatNumber(ayah.hizb, language),
      })}
    </p>
  );
}

/**
 * The range opened from an assignment or a record: what is highlighted, and
 * where it continues when it runs past this surah.
 */
function RangeNote({
  surah,
  from,
  until,
  surahs,
  language,
}: {
  surah: number;
  from: { surah: number; ayah: number };
  until: { surah: number; ayah: number };
  surahs: readonly Surah[];
  language: string;
}) {
  const { t } = useTranslation('quran');
  const name = (number: number) =>
    surahs.find((item) => item.number === number)?.nameAr ?? formatNumber(number, language);
  const label = (point: { surah: number; ayah: number }) =>
    t('mushaf.index.at', { surah: name(point.surah), ayah: formatNumber(point.ayah, language) });
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ornament/40 bg-ornament/10 px-3 py-2 text-sm">
      <p>
        <span
          aria-hidden
          className="me-2 inline-block size-3 rounded-sm bg-ayah-highlight align-middle ring-1 ring-ornament/50"
        />
        {t('reader.rangeNote', { from: label(from), to: label(until) })}
      </p>
      {until.surah > surah ? (
        <Link
          to={TEACHER_AREA_ROUTES.mushafSurah(surah + 1, 1, until)}
          className="font-medium text-primary hover:underline"
        >
          {t('reader.rangeContinues', { surah: name(surah + 1) })}
        </Link>
      ) : null}
    </div>
  );
}

function ReaderSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{t('dashboard.loading')}</span>
      <Skeleton className="h-16 w-full rounded-xl" />
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-8 w-full rounded-md" />
      ))}
    </div>
  );
}

function SurahReader({ surah }: { surah: number }) {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const ayahs = useSurahAyahs(surah);
  const surahs = useSurahs();
  const juz = useJuzList();
  const quarters = useQuarters();
  const textSize = useMushafStore((state) => state.textSize);
  const setLastRead = useMushafStore((state) => state.setLastRead);
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = Number(searchParams.get('ayah'));
  const selected = ayahs.data?.find((ayah) => ayah.ayah === requested) ?? null;
  // A range opened from an assignment or a record: `?from=` is where it starts in this
  // surah (1 when it began in an earlier one), `?until=` where it ends.
  const until = parseAyahRef(searchParams.get('until'));
  const fromParam = Number(searchParams.get('from'));
  const rangeStart = until && Number.isInteger(fromParam) && fromParam >= 1 ? fromParam : null;
  const from =
    rangeStart && surahs.data ? globalPositionOf(surahs.data, { surah, ayah: rangeStart }) : null;
  const to = until && surahs.data ? globalPositionOf(surahs.data, until) : null;
  const highlight = from !== null && to !== null && from <= to ? { from, to } : null;
  const marksAt = useMemo(() => divisionStarts(juz.data, quarters.data), [juz.data, quarters.data]);
  const scrolled = useRef<string | null>(null);

  // Bring the chosen ayah (or the range's first) into view once the text is there.
  const target = selected?.ayah ?? (ayahs.data ? rangeStart : null);
  useEffect(() => {
    if (target === null) return;
    const id = ayahElementId(surah, target);
    if (scrolled.current === id) return;
    scrolled.current = id;
    document.getElementById(id)?.scrollIntoView({ block: 'center' });
  }, [surah, target]);

  const choose = (ayah: QuranAyah) => {
    scrolled.current = ayahElementId(ayah.surah, ayah.ayah);
    setLastRead({ surah: ayah.surah, ayah: ayah.ayah });
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('ayah', String(ayah.ayah));
        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className="space-y-4">
      <ReaderTools
        surah={surah}
        pageOfSelection={selected?.firstPage ?? ayahs.data?.[0]?.firstPage ?? null}
      />
      <article
        aria-labelledby="mushaf-surah-title"
        className="rounded-2xl border border-ornament/40 bg-paper p-2 shadow-card sm:p-3"
      >
        <div className="rounded-xl border border-ornament/25 px-3 py-5 sm:px-8 sm:py-8">
          <div id="mushaf-surah-title">
            <SurahBanner surah={surah} as="h1" />
          </div>
          <QueryContent query={ayahs} errorTitle={t('reader.error')} skeleton={<ReaderSkeleton />}>
            {(items) => {
              const first = items[0];
              const last = items[items.length - 1];
              return (
                <div className="mt-4 space-y-4">
                  {first && last ? (
                    <p className="text-center text-xs text-muted-foreground">
                      {t('reader.info', {
                        juz: formatNumber(first.juz, language),
                        from: formatNumber(first.firstPage, language),
                        to: formatNumber(last.lastPage, language),
                      })}
                    </p>
                  ) : null}
                  {highlight && until && surahs.data ? (
                    <RangeNote
                      surah={surah}
                      from={{ surah, ayah: rangeStart ?? 1 }}
                      until={until}
                      surahs={surahs.data}
                      language={language}
                    />
                  ) : null}
                  {surah !== 1 && surah !== 9 ? <Basmala className="text-3xl" /> : null}
                  <AyahFlow
                    items={surahItems(items)}
                    marksAt={marksAt}
                    textSize={mushafTextSize(textSize)}
                    language={language}
                    selected={selected?.globalPosition ?? null}
                    highlight={highlight}
                    onSelect={choose}
                  />
                </div>
              );
            }}
          </QueryContent>
        </div>
      </article>
      {selected ? <SelectionInfo ayah={selected} language={language} /> : null}
    </div>
  );
}

/**
 * One surah of the Mushaf (`GET /quran/surahs/{surah}/ayahs`, every block):
 * its banner, the basmala, and every ayah as the official text writes it,
 * with the pages, juz, hizb and quarters marked where they start. `?ayah=`
 * brings an ayah into view; choosing an ayah keeps it there and remembers it
 * as the place to continue reading on this browser.
 */
export default function TeacherMushafSurahPage() {
  const { t } = useTranslation('quran');
  const { surah: param = '' } = useParams();
  const surah = Number(param);

  if (!/^\d+$/.test(param) || surah < 1 || surah > QURAN_SURAHS) {
    return (
      <UnavailableRecord
        title={t('reader.unavailableTitle')}
        description={t('reader.unavailableDescription')}
        backTo={TEACHER_AREA_ROUTES.MUSHAF}
        backLabel={t('reader.backToIndex')}
      />
    );
  }
  return (
    <PageContainer>
      <SurahReader key={surah} surah={surah} />
    </PageContainer>
  );
}
