import { ChevronLeft, ChevronRight, Minus, Plus, ScrollText } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { PageContainer, UnavailableRecord } from '@/components/shared';
import { Button, Skeleton } from '@/components/ui';
import {
  AyahFlow,
  divisionStarts,
  mushafTextSize,
  pageItems,
  QURAN_PAGES,
  useJuzList,
  useMushafStore,
  useQuarters,
  useQuranPage,
} from '@/features/quran';
import { formatNumber } from '@/lib/utils/format-number';

import { QueryContent } from '../components/QueryContent';
import { TEACHER_AREA_ROUTES } from '../constants/routes';

const navButton =
  'inline-flex h-9 items-center gap-1 rounded-lg border border-input bg-surface px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

function PageSkeleton() {
  const { t } = useTranslation('teacherWorkspace');
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{t('dashboard.loading')}</span>
      {Array.from({ length: 10 }, (_, index) => (
        <Skeleton key={index} className="h-8 w-full rounded-md" />
      ))}
    </div>
  );
}

function PageReader({ page }: { page: number }) {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const data = useQuranPage(page);
  const juz = useJuzList();
  const quarters = useQuarters();
  const { textSize, larger, smaller } = useMushafStore();
  const marksAt = useMemo(() => divisionStarts(juz.data, quarters.data), [juz.data, quarters.data]);
  const label = formatNumber(page, language);

  return (
    <div className="space-y-4">
      <div
        role="toolbar"
        aria-label={t('reader.tools')}
        className="sticky top-16 z-20 -mx-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/90 p-2 backdrop-blur"
      >
        <div className="flex flex-wrap gap-2">
          {page > 1 ? (
            <Link to={TEACHER_AREA_ROUTES.mushafPage(page - 1)} className={navButton}>
              <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
              {t('reader.previousPage')}
            </Link>
          ) : null}
          {page < QURAN_PAGES ? (
            <Link to={TEACHER_AREA_ROUTES.mushafPage(page + 1)} className={navButton}>
              {t('reader.nextPage')}
              <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.data ? (
            <Link
              to={TEACHER_AREA_ROUTES.mushafSurah(
                data.data.page.firstAyah.surah,
                data.data.page.firstAyah.ayah,
              )}
              className={navButton}
            >
              <ScrollText aria-hidden className="size-4" />
              {t('reader.openSurah')}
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

      <article
        aria-labelledby="mushaf-page-title"
        className="mx-auto max-w-3xl rounded-2xl border border-ornament/40 bg-paper p-2 shadow-card sm:p-3"
      >
        <div className="rounded-xl border border-ornament/25 px-3 py-5 sm:px-8 sm:py-6">
          <h1 id="mushaf-page-title" className="sr-only">
            {t('mushaf.page', { number: label })}
          </h1>
          <QueryContent query={data} errorTitle={t('reader.pageError')} skeleton={<PageSkeleton />}>
            {({ page: layout, ayahs }) => {
              const first = ayahs.find((ayah) => ayah.firstPage === layout.page) ?? ayahs[0];
              return (
                <div className="space-y-3">
                  {first ? (
                    <p className="flex justify-between gap-2 font-sans text-xs text-muted-foreground">
                      <span>
                        {t('mushaf.marks.juz', { number: formatNumber(first.juz, language) })}
                      </span>
                      <span>
                        {t('mushaf.marks.quarter1', { number: formatNumber(first.hizb, language) })}
                      </span>
                    </p>
                  ) : null}
                  <AyahFlow
                    items={pageItems(layout, ayahs)}
                    marksAt={marksAt}
                    textSize={mushafTextSize(textSize)}
                    language={language}
                  />
                </div>
              );
            }}
          </QueryContent>
          <p className="mt-4 flex items-center justify-center gap-3 text-sm text-ornament">
            <span aria-hidden className="h-px w-12 bg-ornament/40" />
            <span className="tabular-nums">{label}</span>
            <span aria-hidden className="h-px w-12 bg-ornament/40" />
          </p>
        </div>
      </article>
      <p className="text-center text-xs text-pretty text-muted-foreground">
        {t('reader.wholeAyahs')}
      </p>
    </div>
  );
}

/**
 * One of the Mushaf's 604 pages (`GET /quran/pages/{page}` for its layout,
 * and the ayahs it carries): its surah banners and basmala where the layout
 * puts them, and the ayahs that start on it, whole. The dataset gives each
 * line's ayahs, not its words, so the page is not cut line by line.
 */
export default function TeacherMushafPagePage() {
  const { t } = useTranslation('quran');
  const { page: param = '' } = useParams();
  const page = Number(param);

  if (!/^\d+$/.test(param) || page < 1 || page > QURAN_PAGES) {
    return (
      <UnavailableRecord
        title={t('reader.unavailablePageTitle')}
        description={t('reader.unavailablePageDescription', { max: QURAN_PAGES })}
        backTo={TEACHER_AREA_ROUTES.MUSHAF}
        backLabel={t('reader.backToIndex')}
      />
    );
  }
  return (
    <PageContainer>
      <PageReader key={page} page={page} />
    </PageContainer>
  );
}
