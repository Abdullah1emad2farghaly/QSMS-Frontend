import { Fragment, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import type { QuranAyah } from '../types/quran.types';
import { ayahElementId, hasBasmalaLine, type AyahMarks, type MushafItem } from '../utils/mushaf';
import { Basmala } from './Basmala';
import { SurahBanner } from './SurahBanner';

const QUARTER_KEYS = [
  'mushaf.marks.quarter1',
  'mushaf.marks.quarter2',
  'mushaf.marks.quarter3',
  'mushaf.marks.quarter4',
] as const;

/** A juz, hizb or quarter that starts at an ayah, as a small gold label before it. */
function MarkLabel({ marks, language }: { marks: AyahMarks; language: string }) {
  const { t } = useTranslation('quran');
  const parts: string[] = [];
  if (marks.juz !== null)
    parts.push(t('mushaf.marks.juz', { number: formatNumber(marks.juz, language) }));
  if (marks.hizb !== null && marks.quarterOfHizb !== null) {
    const key = QUARTER_KEYS[marks.quarterOfHizb - 1] ?? QUARTER_KEYS[0];
    parts.push(t(key, { number: formatNumber(marks.hizb, language) }));
  }
  return (
    <span className="mx-1 inline-block rounded-full border border-ornament/50 bg-ornament/10 px-2 align-middle font-sans text-xs leading-5 text-ornament">
      {parts.join(' · ')}
    </span>
  );
}

/** A thin divider naming the page an ayah starts on. */
function PageMark({ page, language }: { page: number; language: string }) {
  const { t } = useTranslation('quran');
  return (
    <span
      role="separator"
      aria-label={t('mushaf.page', { number: formatNumber(page, language) })}
      className="my-3 flex items-center gap-3 font-sans text-xs text-muted-foreground"
    >
      <span aria-hidden className="h-px flex-1 bg-ornament/30" />
      <span aria-hidden>{t('mushaf.page', { number: formatNumber(page, language) })}</span>
      <span aria-hidden className="h-px flex-1 bg-ornament/30" />
    </span>
  );
}

/**
 * Laid-out Quran text in reading order (right to left, in Arabic whatever the
 * interface language): banners, basmala and page marks between runs of ayahs,
 * each ayah exactly as the API returned it (its number is part of its text).
 * Ayahs inside `highlight` are tinted; `selected` is outlined. With `onSelect`
 * each ayah can be chosen with the pointer or the keyboard.
 */
export function AyahFlow({
  items,
  marksAt,
  textSize,
  language,
  selected = null,
  highlight = null,
  onSelect,
}: {
  items: readonly MushafItem[];
  /** The divisions that start at an ayah (by global position). */
  marksAt: (globalPosition: number) => AyahMarks | null;
  /** A text-size class. */
  textSize: string;
  language: string;
  /** The global position of the chosen ayah. */
  selected?: number | null;
  /** Global positions, both included. */
  highlight?: { from: number; to: number } | null;
  /** Makes each ayah a button (its name is its own text, which ends with its number). */
  onSelect?: (ayah: QuranAyah) => void;
}) {
  const runs: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = (key: string) => {
    if (run.length === 0) return;
    runs.push(
      <p key={key} className="text-justify [text-align-last:center]">
        {run}
      </p>,
    );
    run = [];
  };

  items.forEach((item, index) => {
    if (item.kind === 'ayah') {
      const { ayah } = item;
      const marks = marksAt(ayah.globalPosition);
      const inRange =
        highlight !== null &&
        ayah.globalPosition >= highlight.from &&
        ayah.globalPosition <= highlight.to;
      const chosen = selected === ayah.globalPosition;
      const select = onSelect
        ? {
            role: 'button' as const,
            tabIndex: 0,
            'aria-pressed': chosen,
            onClick: () => onSelect(ayah),
            onKeyDown: (event: KeyboardEvent) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(ayah);
              }
            },
          }
        : {};
      run.push(
        <Fragment key={`a-${ayah.globalPosition}`}>
          {marks ? <MarkLabel marks={marks} language={language} /> : null}
          <span
            id={ayahElementId(ayah.surah, ayah.ayah)}
            data-ayah={`${ayah.surah}:${ayah.ayah}`}
            className={cn(
              'scroll-mt-40 rounded-md decoration-clone px-0.5 transition-colors',
              inRange && 'bg-ayah-highlight',
              chosen && 'bg-ayah-highlight ring-2 ring-ornament/60',
              onSelect &&
                'cursor-pointer hover:bg-ayah-highlight focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            )}
            {...select}
          >
            {ayah.text}
          </span>{' '}
        </Fragment>,
      );
      return;
    }
    flush(`run-${index}`);
    if (item.kind === 'header') {
      runs.push(
        <div key={`h-${index}`} className="my-4">
          <SurahBanner surah={item.surah} as="h3" />
        </div>,
      );
    } else if (item.kind === 'basmala') {
      if (hasBasmalaLine(item.surah)) runs.push(<Basmala key={`b-${index}`} className="my-3" />);
    } else {
      runs.push(<PageMark key={`p-${index}`} page={item.page} language={language} />);
    }
  });
  flush('run-end');

  return (
    <div
      lang="ar"
      dir="rtl"
      className={cn('font-quran leading-[2.3] text-paper-foreground', textSize)}
    >
      {runs}
    </div>
  );
}
