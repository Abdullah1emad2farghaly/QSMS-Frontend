import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryContent } from '@/components/feedback';
import { Button, Dialog, FormField, Skeleton } from '@/components/ui';
import {
  AyahFlow,
  ayahElementId,
  globalPositionOf,
  mushafTextSize,
  SurahPicker,
  useSurahs,
  type MushafItem,
  type QuranAyah,
  type Surah,
} from '@/features/quran';
import { formatNumber } from '@/lib/utils/format-number';

import { useSelectionAyahs } from '../hooks/useSelectionAyahs';
import type { TeacherStudyKind } from '../types/study-kit.types';

/** Ayahs per request of the selection endpoints (the API's maximum page size). */
const BLOCK = 100;
const blockOf = (globalPosition: number) => Math.ceil(globalPosition / BLOCK);
const noMarks = () => null;

/** A block in reading order, each surah's start shown with its banner and basmala. */
function blockItems(ayahs: readonly QuranAyah[]): MushafItem[] {
  return [...ayahs]
    .sort((a, b) => a.globalPosition - b.globalPosition)
    .flatMap((ayah): MushafItem[] =>
      ayah.ayah === 1
        ? [
            { kind: 'header', surah: ayah.surah },
            { kind: 'basmala', surah: ayah.surah },
            { kind: 'ayah', ayah },
          ]
        : [{ kind: 'ayah', ayah }],
    );
}

function startBlock(surahs: readonly Surah[] | undefined, point: Point | null): number {
  if (!surahs || !point) return 1;
  const position =
    globalPositionOf(surahs, point) ?? globalPositionOf(surahs, { surah: point.surah, ayah: 1 });
  return position === null ? 1 : blockOf(position);
}

interface Point {
  surah: number;
  ayah: number;
}

/** The text, a block at a time: mounted while the dialog is open, starting at `initial`. */
function Picker({
  kind,
  initial,
  onPick,
}: {
  kind: TeacherStudyKind;
  initial: Point | null;
  onPick: (point: Point) => void;
}) {
  const { t, i18n } = useTranslation('quran');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const surahs = useSurahs();
  const [block, setBlock] = useState(() => startBlock(surahs.data, initial));
  const [target, setTarget] = useState<Point | null>(initial);
  const ayahs = useSelectionAyahs(kind, block, true);
  const items = useMemo(() => (ayahs.data ? blockItems(ayahs.data.items) : []), [ayahs.data]);
  const lastBlock = ayahs.data?.meta.totalPages ?? null;
  const selected = initial && surahs.data ? (globalPositionOf(surahs.data, initial) ?? null) : null;
  const scrolled = useRef<string | null>(null);
  const positioned = useRef(surahs.data !== undefined);

  // When the surah list arrives after opening, start at the target's block.
  useEffect(() => {
    if (positioned.current || !surahs.data) return;
    positioned.current = true;
    setBlock(startBlock(surahs.data, target));
  }, [surahs.data, target]);

  // Bring the target ayah into view once its block is on screen.
  useEffect(() => {
    if (!target || ayahs.isPlaceholderData || !ayahs.data) return;
    const id = ayahElementId(target.surah, target.ayah);
    if (scrolled.current === id) return;
    const element = document.getElementById(id);
    if (!element) return;
    scrolled.current = id;
    element.scrollIntoView({ block: 'center' });
  }, [target, ayahs.data, ayahs.isPlaceholderData]);

  const goToSurah = (surah: number | null) => {
    if (surah === null || !surahs.data) return;
    const point = { surah, ayah: 1 };
    setTarget(point);
    positioned.current = true;
    scrolled.current = null;
    setBlock(startBlock(surahs.data, point));
  };

  return (
    <div className="space-y-4">
      <FormField label={t('picker.goTo')}>
        {(control) => <SurahPicker {...control} value={null} onChange={goToSurah} />}
      </FormField>
      <div className="rounded-xl border border-ornament/40 bg-paper px-3 py-4 sm:px-5">
        <QueryContent
          query={ayahs}
          errorTitle={t('picker.error')}
          skeleton={
            <div role="status" className="space-y-3">
              <span className="sr-only">{t('picker.loading')}</span>
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} className="h-7 w-full rounded-md" />
              ))}
            </div>
          }
        >
          {() => (
            <AyahFlow
              items={items}
              marksAt={noMarks}
              textSize={mushafTextSize(1)}
              language={language}
              selected={selected}
              onSelect={(ayah) => onPick({ surah: ayah.surah, ayah: ayah.ayah })}
            />
          )}
        </QueryContent>
      </div>
      <nav
        aria-label={t('picker.blocks')}
        className="flex flex-wrap items-center justify-between gap-2"
      >
        <Button
          variant="secondary"
          size="sm"
          disabled={block <= 1 || ayahs.isFetching}
          onClick={() => setBlock((current) => current - 1)}
        >
          <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
          {t('picker.previous')}
        </Button>
        <span className="text-xs text-muted-foreground tabular-nums">
          {t('picker.position', {
            from: formatNumber((block - 1) * BLOCK + 1, language),
            to: formatNumber(Math.min(block * BLOCK, 6236), language),
          })}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={lastBlock === null || block >= lastBlock || ayahs.isFetching}
          onClick={() => setBlock((current) => current + 1)}
        >
          {t('picker.next')}
          <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
        </Button>
      </nav>
    </div>
  );
}

/**
 * Chooses where a range starts by tapping an ayah in the text, read from the
 * study's own selection endpoint (`GET /memorization/ayahs` or
 * `GET /revision/ayahs`, 100 ayahs at a time, in Quran order). The choice
 * fills the form's surah and ayah; nothing is sent until the form is saved.
 */
export function AyahPickerDialog({
  kind,
  open,
  onOpenChange,
  initial,
  onPick,
}: {
  kind: TeacherStudyKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the form's start is now (the text opens there). */
  initial: Point | null;
  onPick: (point: Point) => void;
}) {
  const { t } = useTranslation('quran');
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('picker.title')}
      description={t('picker.description')}
      className="sm:max-w-2xl"
      footer={
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          {t('actions.cancel', { ns: 'common' })}
        </Button>
      }
    >
      {open ? (
        <Picker
          kind={kind}
          initial={initial}
          onPick={(point) => {
            onPick(point);
            onOpenChange(false);
          }}
        />
      ) : null}
    </Dialog>
  );
}
