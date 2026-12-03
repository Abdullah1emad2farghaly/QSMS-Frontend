/**
 * The Mushaf reader as plain data: which blocks of ayahs to read, how a page
 * or a surah is laid out (banners, basmala, ayahs, page and division marks),
 * and searching the surahs. Nothing here changes the text: the ayahs are shown
 * exactly as the API returns them.
 */
import {
  AYAHS_PER_REQUEST,
  type QuranAyah,
  type QuranJuz,
  type QuranPage,
  type QuranQuarter,
  type Surah,
} from '../types/quran.types';

/** A block of ayahs as the API returns them: up to 100 ayahs of one surah. */
export interface AyahBlock {
  surah: number;
  block: number;
}

const blockOf = (ayah: number) => Math.ceil(ayah / AYAHS_PER_REQUEST);

/** Every block of a surah (ayahs 1 to `ayahCount`). */
export function surahBlocks(surah: number, ayahCount: number): AyahBlock[] {
  return Array.from({ length: blockOf(ayahCount) }, (_, index) => ({ surah, block: index + 1 }));
}

/**
 * The blocks that hold every ayah of a page, from its first to its last ayah
 * (a page may cover the end of one surah and the start of others).
 */
export function pageBlocks(page: QuranPage, surahs: readonly Surah[]): AyahBlock[] {
  const blocks: AyahBlock[] = [];
  for (let surah = page.firstAyah.surah; surah <= page.lastAyah.surah; surah += 1) {
    const count = surahs.find((item) => item.number === surah)?.ayahCount;
    const from = surah === page.firstAyah.surah ? page.firstAyah.ayah : 1;
    const to = surah === page.lastAyah.surah ? page.lastAyah.ayah : count;
    if (to === undefined) continue;
    for (let block = blockOf(from); block <= blockOf(to); block += 1) blocks.push({ surah, block });
  }
  return blocks;
}

/** The id of an ayah's element in the reader, to scroll to it. */
export const ayahElementId = (surah: number, ayah: number) => `ayah-${surah}-${ayah}`;

/** Surah 9 has no basmala; in Al-Fatiha the basmala is its first ayah. */
export const hasBasmalaLine = (surah: number) => surah !== 1 && surah !== 9;

/**
 * The basmala as the official text writes it, taken from Al-Fatiha's first
 * ayah without its end-of-ayah number (the dataset has no separate basmala text).
 */
export function basmalaFrom(fatihaFirstAyah: string): string {
  return fatihaFirstAyah.replace(/[\s۝٠-٩۰-۹0-9]+$/u, '').trim();
}

/** Where a division starts at an ayah: a juz, a hizb, or a quarter of a hizb (2–4). */
export interface AyahMarks {
  juz: number | null;
  hizb: number | null;
  /** 1: the hizb starts; 2: a quarter; 3: a half; 4: three quarters. */
  quarterOfHizb: number | null;
}

/** The division starts, by global position, from the official juz and quarter lists. */
export function divisionStarts(
  juz: readonly QuranJuz[] | undefined,
  quarters: readonly QuranQuarter[] | undefined,
): (globalPosition: number) => AyahMarks | null {
  const juzAt = new Map((juz ?? []).map((item) => [item.start.globalPosition, item.juz]));
  const quarterAt = new Map((quarters ?? []).map((item) => [item.start.globalPosition, item]));
  return (globalPosition) => {
    const juzStart = juzAt.get(globalPosition) ?? null;
    const quarter = quarterAt.get(globalPosition);
    if (juzStart === null && !quarter) return null;
    return {
      juz: juzStart,
      hizb: quarter ? quarter.hizb : null,
      quarterOfHizb: quarter ? ((quarter.quarter - 1) % 4) + 1 : null,
    };
  };
}

/** One item of a laid-out page or surah, in reading order. */
export type MushafItem =
  | { kind: 'header'; surah: number }
  | { kind: 'basmala'; surah: number }
  | { kind: 'page'; page: number }
  | { kind: 'ayah'; ayah: QuranAyah };

/**
 * A page in reading order: its surah banners and basmala lines where the page
 * layout puts them, and the ayahs that START on this page (an ayah that
 * continues from the previous page belongs to that page; one that continues
 * onto the next is shown whole here).
 */
export function pageItems(page: QuranPage, ayahs: readonly QuranAyah[]): MushafItem[] {
  const own = ayahs
    .filter((ayah) => ayah.firstPage === page.page)
    .sort((a, b) => a.globalPosition - b.globalPosition);
  const items: MushafItem[] = [];
  let next = 0;
  const emitUpTo = (globalPosition: number) => {
    while (next < own.length && (own[next]?.globalPosition ?? Infinity) <= globalPosition) {
      const ayah = own[next];
      if (ayah) items.push({ kind: 'ayah', ayah });
      next += 1;
    }
  };
  const lines = [...page.lines].sort((a, b) => a.line - b.line);
  for (const line of lines) {
    if (line.kind === 'TEXT') {
      if (line.lastAyah) emitUpTo(line.lastAyah.globalPosition);
    } else if (line.surah !== null) {
      // Ayahs before a new surah's banner belong to the surah that ends above it.
      const first = surahStart(line.surah, own);
      if (first !== null) emitUpTo(first - 1);
      items.push({ kind: line.kind === 'SURAH_HEADER' ? 'header' : 'basmala', surah: line.surah });
    }
  }
  emitUpTo(Infinity);
  return items;
}

function surahStart(surah: number, ayahs: readonly QuranAyah[]): number | null {
  return ayahs.find((ayah) => ayah.surah === surah && ayah.ayah === 1)?.globalPosition ?? null;
}

/**
 * A whole surah in reading order: its ayahs, with a page mark wherever an ayah
 * starts on a new page (the first ayah's page included).
 */
export function surahItems(ayahs: readonly QuranAyah[]): MushafItem[] {
  const items: MushafItem[] = [];
  let page: number | null = null;
  for (const ayah of [...ayahs].sort((a, b) => a.ayah - b.ayah)) {
    if (ayah.firstPage !== page) {
      page = ayah.firstPage;
      items.push({ kind: 'page', page });
    }
    items.push({ kind: 'ayah', ayah });
  }
  return items;
}

/**
 * Arabic text reduced for searching: no diacritics, no tatweel, the alef
 * forms and the final ya/ta marbuta made one letter.
 */
export function normalizeArabic(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Surahs whose number or name matches what was typed (Arabic-Indic digits accepted). */
export function searchSurahs(surahs: readonly Surah[], query: string): Surah[] {
  const ascii = query.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  const text = normalizeArabic(ascii);
  if (text === '') return [...surahs];
  if (/^\d+$/.test(text)) return surahs.filter((surah) => String(surah.number) === text);
  return surahs.filter((surah) => normalizeArabic(surah.nameAr).includes(text));
}

/** "78:5" → { surah: 78, ayah: 5 }; null for anything else. */
export function parseAyahRef(value: string | null): { surah: number; ayah: number } | null {
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(value ?? '');
  if (!match) return null;
  const surah = Number(match[1]);
  const ayah = Number(match[2]);
  return surah >= 1 && surah <= 114 && ayah >= 1 ? { surah, ayah } : null;
}

/**
 * The global position (1–6236) of an ayah, from the surah list
 * (`firstGlobalPosition`); null when the surah is unknown or the ayah is not in it.
 */
export function globalPositionOf(
  surahs: readonly Surah[],
  point: { surah: number; ayah: number },
): number | null {
  const surah = surahs.find((item) => item.number === point.surah);
  if (!surah || point.ayah < 1 || point.ayah > surah.ayahCount) return null;
  return surah.firstGlobalPosition + point.ayah - 1;
}
