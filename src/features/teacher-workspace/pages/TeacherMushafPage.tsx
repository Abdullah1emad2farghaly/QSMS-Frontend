import { BookMarked, Search } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader } from '@/components/shared';
import { Button, Input, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { toAsciiDigits } from '@/features/auth';
import {
  QURAN_PAGES,
  searchSurahs,
  useJuzList,
  useMushafStore,
  useQuarters,
  useQuranDataset,
  useSurahs,
  type QuranAyahRef,
  type QuranQuarter,
  type Surah,
} from '@/features/quran';
import { formatNumber } from '@/lib/utils/format-number';

import { QueryContent } from '../components/QueryContent';
import { TEACHER_AREA_ROUTES } from '../constants/routes';

const VIEWS = ['surahs', 'juz', 'hizb'] as const;
type IndexView = (typeof VIEWS)[number];
const isView = (value: string | null): value is IndexView => VIEWS.some((view) => view === value);

const QUARTER_KEYS = [
  'mushaf.index.quarters.q1',
  'mushaf.index.quarters.q2',
  'mushaf.index.quarters.q3',
  'mushaf.index.quarters.q4',
] as const;

function ListSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">{t('dashboard.loading')}</span>
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-20 rounded-xl" />
      ))}
    </div>
  );
}

/** "Al-Baqarah 142": an ayah named by its surah (from the surah list) and its number. */
function useRefLabel(surahs: readonly Surah[] | undefined, language: string) {
  const { t } = useTranslation('quran');
  return (ref: QuranAyahRef) =>
    t('mushaf.index.at', {
      surah:
        surahs?.find((surah) => surah.number === ref.surah)?.nameAr ??
        formatNumber(ref.surah, language),
      ayah: formatNumber(ref.ayah, language),
    });
}

/** The surah's number in a small eight-pointed ornament. */
function SurahNumber({ number, language }: { number: number; language: string }) {
  return (
    <span className="relative flex size-11 shrink-0 items-center justify-center text-ornament">
      <svg viewBox="0 0 44 44" aria-hidden className="absolute inset-0 size-full">
        <rect
          x="9"
          y="9"
          width="26"
          height="26"
          rx="3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect
          x="9"
          y="9"
          width="26"
          height="26"
          rx="3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          transform="rotate(45 22 22)"
        />
      </svg>
      <span className="relative text-sm font-semibold text-foreground tabular-nums">
        {formatNumber(number, language)}
      </span>
    </span>
  );
}

function SurahList({ surahs, language }: { surahs: Surah[]; language: string }) {
  const { t } = useTranslation('quran');
  const [query, setQuery] = useState('');
  const found = useMemo(() => searchSurahs(surahs, query), [surahs, query]);

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search
          aria-hidden
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('mushaf.index.search')}
          aria-label={t('mushaf.index.search')}
          className="ps-9"
        />
      </div>
      {found.length === 0 ? (
        <EmptyState
          icon={Search}
          title={t('mushaf.index.noMatch')}
          className="rounded-xl border border-dashed border-border"
        />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {found.map((surah) => (
            <li key={surah.number}>
              <Link
                to={TEACHER_AREA_ROUTES.mushafSurah(surah.number)}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition-colors hover:border-ornament/60 hover:bg-ornament/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <SurahNumber number={surah.number} language={language} />
                <span className="min-w-0 flex-1">
                  <span lang="ar" dir="rtl" className="block font-quran text-xl leading-snug">
                    {t('mushaf.surahTitle', { name: surah.nameAr })}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {t('surah.ayahs', {
                      count: surah.ayahCount,
                      formatted: formatNumber(surah.ayahCount, language),
                    })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function JuzList({ surahs, language }: { surahs: Surah[] | undefined; language: string }) {
  const { t } = useTranslation('quran');
  const juz = useJuzList();
  const at = useRefLabel(surahs, language);
  return (
    <QueryContent query={juz} errorTitle={t('mushaf.index.error')} skeleton={<ListSkeleton />}>
      {(items) => (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.juz}>
              <Link
                to={TEACHER_AREA_ROUTES.mushafSurah(item.start.surah, item.start.ayah)}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition-colors hover:border-ornament/60 hover:bg-ornament/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <SurahNumber number={item.juz} language={language} />
                <span className="min-w-0">
                  <span className="block font-medium">
                    {t('mushaf.marks.juz', { number: formatNumber(item.juz, language) })}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {t('mushaf.index.startsAt', { at: at(item.start) })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </QueryContent>
  );
}

function HizbList({ surahs, language }: { surahs: Surah[] | undefined; language: string }) {
  const { t } = useTranslation('quran');
  const quarters = useQuarters();
  const at = useRefLabel(surahs, language);
  return (
    <QueryContent query={quarters} errorTitle={t('mushaf.index.error')} skeleton={<ListSkeleton />}>
      {(items) => {
        const byHizb = new Map<number, QuranQuarter[]>();
        for (const item of items) byHizb.set(item.hizb, [...(byHizb.get(item.hizb) ?? []), item]);
        return (
          <ul className="grid gap-3 lg:grid-cols-2">
            {[...byHizb.entries()].map(([hizb, quarters]) => (
              <li key={hizb} className="min-w-0 rounded-xl border border-border bg-surface p-3">
                <h3 className="mb-2 font-medium">
                  {t('mushaf.marks.quarter1', { number: formatNumber(hizb, language) })}
                </h3>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {quarters.map((quarter) => (
                    <li key={quarter.quarter} className="min-w-0">
                      <Link
                        to={TEACHER_AREA_ROUTES.mushafSurah(
                          quarter.start.surah,
                          quarter.start.ayah,
                        )}
                        className="block h-full rounded-lg border border-border px-2 py-1.5 text-sm transition-colors hover:border-ornament/60 hover:bg-ornament/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <span className="block font-medium">
                          {t(QUARTER_KEYS[(quarter.quarter - 1) % 4] ?? QUARTER_KEYS[0])}
                        </span>
                        <span className="block text-xs break-words text-muted-foreground">
                          {at(quarter.start)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        );
      }}
    </QueryContent>
  );
}

/** Opens one of the 604 pages by its number. */
function GoToPage() {
  const { t } = useTranslation('quran');
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const number = Number(toAsciiDigits(value.trim()));
    if (!Number.isInteger(number) || number < 1 || number > QURAN_PAGES) {
      setInvalid(true);
      return;
    }
    void navigate(TEACHER_AREA_ROUTES.mushafPage(number));
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-wrap items-start gap-2">
      <div className="w-36">
        <Input
          inputMode="numeric"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
          aria-label={t('mushaf.index.pageInput')}
          aria-invalid={invalid || undefined}
          aria-describedby="mushaf-page-hint"
          placeholder={t('mushaf.index.pageInput')}
        />
      </div>
      <Button type="submit" variant="secondary">
        {t('mushaf.index.openPage')}
      </Button>
      <p
        id="mushaf-page-hint"
        className={
          invalid
            ? 'basis-full text-sm text-destructive'
            : 'basis-full text-sm text-muted-foreground'
        }
      >
        {t('mushaf.index.pageHint', { max: QURAN_PAGES })}
      </p>
    </form>
  );
}

/** Where the text comes from, as the API states it (`GET /quran/dataset`). */
function Attribution() {
  const { t } = useTranslation('quran');
  const dataset = useQuranDataset();
  if (!dataset.data) return null;
  const { source } = dataset.data;
  return (
    <p className="text-xs text-pretty text-muted-foreground">
      {t('mushaf.index.source', {
        provider: source.provider,
        name: [source.name, source.version].filter(Boolean).join(' '),
      })}
    </p>
  );
}

/**
 * The Mushaf's index for the Teacher (Quran structure, read-only): the surahs
 * (searchable by name or number), the 30 juz and the 60 hizb with their
 * quarters, each opening the reader where it starts; a page by its number;
 * and where the Teacher stopped reading last on this browser.
 */
export default function TeacherMushafPage() {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const surahs = useSurahs();
  const lastRead = useMushafStore((state) => state.lastRead);
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('view');
  const view: IndexView = isView(requested) ? requested : 'surahs';
  const lastSurah = lastRead
    ? surahs.data?.find((surah) => surah.number === lastRead.surah)
    : undefined;

  const select = (value: string) => {
    if (!isView(value)) return;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === 'surahs') next.delete('view');
        else next.set('view', value);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <PageContainer>
      <PageHeader title={t('mushaf.index.title')} description={t('mushaf.index.description')} />
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          {lastRead && lastSurah ? (
            <Link
              to={TEACHER_AREA_ROUTES.mushafSurah(lastRead.surah, lastRead.ayah)}
              className="flex min-w-0 items-center gap-3 rounded-2xl border border-ornament/40 bg-paper p-4 text-paper-foreground shadow-card transition-colors hover:border-ornament focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <BookMarked aria-hidden className="size-6 shrink-0 text-ornament" />
              <span className="min-w-0">
                <span className="block text-sm text-muted-foreground">
                  {t('mushaf.index.continue')}
                </span>
                <span className="block font-semibold">
                  {t('mushaf.index.at', {
                    surah: lastSurah.nameAr,
                    ayah: formatNumber(lastRead.ayah, language),
                  })}
                </span>
              </span>
            </Link>
          ) : null}
          <section
            aria-labelledby="mushaf-go-to-page"
            className="rounded-2xl border border-border bg-surface p-4 shadow-card"
          >
            <h2 id="mushaf-go-to-page" className="mb-2 font-semibold">
              {t('mushaf.index.goToPage')}
            </h2>
            <GoToPage />
          </section>
        </div>

        <Tabs value={view} onValueChange={select}>
          <TabsList aria-label={t('mushaf.index.tabsLabel')}>
            <TabsTrigger value="surahs">{t('mushaf.index.tabs.surahs')}</TabsTrigger>
            <TabsTrigger value="juz">{t('mushaf.index.tabs.juz')}</TabsTrigger>
            <TabsTrigger value="hizb">{t('mushaf.index.tabs.hizb')}</TabsTrigger>
          </TabsList>
          <TabsContent value="surahs" className="pt-4">
            <QueryContent
              query={surahs}
              errorTitle={t('mushaf.index.error')}
              skeleton={<ListSkeleton />}
            >
              {(items) => <SurahList surahs={items} language={language} />}
            </QueryContent>
          </TabsContent>
          <TabsContent value="juz" className="pt-4">
            <JuzList surahs={surahs.data} language={language} />
          </TabsContent>
          <TabsContent value="hizb" className="pt-4">
            <HizbList surahs={surahs.data} language={language} />
          </TabsContent>
        </Tabs>

        <Attribution />
      </div>
    </PageContainer>
  );
}
