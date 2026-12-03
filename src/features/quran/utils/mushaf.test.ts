import { describe, expect, it } from 'vitest';

import type { QuranAyah, QuranLine, QuranPage, Surah } from '../types/quran.types';
import {
  basmalaFrom,
  divisionStarts,
  globalPositionOf,
  hasBasmalaLine,
  normalizeArabic,
  pageBlocks,
  pageItems,
  parseAyahRef,
  searchSurahs,
  surahBlocks,
  surahItems,
} from './mushaf';

const SURAHS: Surah[] = [
  { number: 1, nameAr: 'الفاتحة', ayahCount: 7, firstGlobalPosition: 1 },
  { number: 2, nameAr: 'البقرة', ayahCount: 286, firstGlobalPosition: 8 },
  { number: 112, nameAr: 'الإخلاص', ayahCount: 4, firstGlobalPosition: 6222 },
  { number: 113, nameAr: 'الفلق', ayahCount: 5, firstGlobalPosition: 6226 },
];

function ayah(surah: number, number: number, globalPosition: number, page: number): QuranAyah {
  return {
    globalPosition,
    surah,
    ayah: number,
    text: `text ${surah}:${number}`,
    firstPage: page,
    firstLine: 1,
    lastPage: page,
    lastLine: 1,
    juz: 30,
    quarter: 240,
    hizb: 60,
    startsRubMarker: false,
  };
}

const ref = (surah: number, ayahNumber: number, globalPosition: number) => ({
  surah,
  ayah: ayahNumber,
  globalPosition,
});

function line(number: number, kind: QuranLine['kind'], extra: Partial<QuranLine> = {}): QuranLine {
  return {
    globalLine: number,
    page: 604,
    line: number,
    kind,
    surah: null,
    firstAyah: null,
    lastAyah: null,
    ...extra,
  };
}

describe('blocks of ayahs', () => {
  it('reads a surah 100 ayahs at a time', () => {
    expect(surahBlocks(2, 286)).toEqual([
      { surah: 2, block: 1 },
      { surah: 2, block: 2 },
      { surah: 2, block: 3 },
    ]);
    expect(surahBlocks(1, 7)).toEqual([{ surah: 1, block: 1 }]);
  });

  it('reads only the blocks a page covers, across surahs', () => {
    const page = {
      page: 604,
      lineCount: 15,
      firstAyah: ref(112, 1, 6222),
      lastAyah: ref(113, 5, 6230),
      lines: [],
    } satisfies QuranPage;
    expect(pageBlocks(page, SURAHS)).toEqual([
      { surah: 112, block: 1 },
      { surah: 113, block: 1 },
    ]);
    const middle = { ...page, firstAyah: ref(2, 98, 105), lastAyah: ref(2, 103, 110) };
    expect(pageBlocks(middle, SURAHS)).toEqual([
      { surah: 2, block: 1 },
      { surah: 2, block: 2 },
    ]);
  });
});

describe('the basmala', () => {
  it('is Al-Fatiha’s first ayah without its number, and is not a line in surahs 1 and 9', () => {
    expect(basmalaFrom('بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ ١')).toBe(
      'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ',
    );
    expect(basmalaFrom('بسم الله ۝١ ')).toBe('بسم الله');
    expect(hasBasmalaLine(1)).toBe(false);
    expect(hasBasmalaLine(9)).toBe(false);
    expect(hasBasmalaLine(2)).toBe(true);
  });
});

describe('division marks', () => {
  it('marks where a juz, a hizb and the quarters of a hizb start', () => {
    const marksAt = divisionStarts(
      [{ juz: 2, start: ref(2, 142, 149), verification: 'MARKER_CONFIRMED' }],
      [
        { quarter: 5, hizb: 2, start: ref(2, 142, 149) },
        { quarter: 7, hizb: 2, start: ref(2, 158, 165) },
      ],
    );
    expect(marksAt(149)).toEqual({ juz: 2, hizb: 2, quarterOfHizb: 1 });
    expect(marksAt(165)).toEqual({ juz: null, hizb: 2, quarterOfHizb: 3 });
    expect(marksAt(150)).toBeNull();
    expect(divisionStarts(undefined, undefined)(1)).toBeNull();
  });
});

describe('laying out', () => {
  it('lays out a page with its banners and basmala where the layout puts them', () => {
    const page: QuranPage = {
      page: 604,
      lineCount: 6,
      firstAyah: ref(112, 1, 6222),
      lastAyah: ref(113, 2, 6227),
      lines: [
        line(1, 'SURAH_HEADER', { surah: 112 }),
        line(2, 'BASMALA', { surah: 112 }),
        line(3, 'TEXT', { firstAyah: ref(112, 1, 6222), lastAyah: ref(112, 4, 6225) }),
        line(4, 'SURAH_HEADER', { surah: 113 }),
        line(5, 'BASMALA', { surah: 113 }),
        line(6, 'TEXT', { firstAyah: ref(113, 1, 6226), lastAyah: ref(113, 2, 6227) }),
      ],
    };
    const ayahs = [
      ayah(113, 1, 6226, 604),
      ayah(112, 1, 6222, 604),
      ayah(112, 2, 6223, 604),
      ayah(112, 3, 6224, 604),
      ayah(112, 4, 6225, 604),
      ayah(113, 2, 6227, 604),
      ayah(111, 5, 6221, 603),
    ];
    expect(
      pageItems(page, ayahs).map((item) =>
        item.kind === 'ayah'
          ? `${item.ayah.surah}:${item.ayah.ayah}`
          : `${item.kind} ${item.kind === 'page' ? item.page : item.surah}`,
      ),
    ).toEqual([
      'header 112',
      'basmala 112',
      '112:1',
      '112:2',
      '112:3',
      '112:4',
      'header 113',
      'basmala 113',
      '113:1',
      '113:2',
    ]);
  });

  it('lays out a surah with a mark wherever an ayah starts on a new page', () => {
    const items = surahItems([ayah(2, 2, 9, 2), ayah(2, 1, 8, 2), ayah(2, 6, 13, 3)]);
    expect(
      items.map((item) =>
        item.kind === 'ayah' ? item.ayah.ayah : `p${item.kind === 'page' ? item.page : ''}`,
      ),
    ).toEqual(['p2', 1, 2, 'p3', 6]);
  });
});

describe('searching the surahs', () => {
  it('finds a surah by number (any digits) or by name, without diacritics or hamza forms', () => {
    expect(searchSurahs(SURAHS, '٢').map((surah) => surah.number)).toEqual([2]);
    expect(searchSurahs(SURAHS, '112').map((surah) => surah.number)).toEqual([112]);
    expect(searchSurahs(SURAHS, 'الاخلاص').map((surah) => surah.number)).toEqual([112]);
    expect(searchSurahs(SURAHS, 'فلق').map((surah) => surah.number)).toEqual([113]);
    expect(searchSurahs(SURAHS, '  ')).toHaveLength(4);
    expect(normalizeArabic('ٱلرَّحۡمَٰنِ')).toBe('الرحمن');
  });
});

describe('ranges in the reader', () => {
  it('reads an ayah reference and finds its global position', () => {
    expect(parseAyahRef('78:5')).toEqual({ surah: 78, ayah: 5 });
    expect(parseAyahRef('115:1')).toBeNull();
    expect(parseAyahRef('2')).toBeNull();
    expect(parseAyahRef(null)).toBeNull();
    expect(globalPositionOf(SURAHS, { surah: 2, ayah: 1 })).toBe(8);
    expect(globalPositionOf(SURAHS, { surah: 113, ayah: 5 })).toBe(6230);
    expect(globalPositionOf(SURAHS, { surah: 1, ayah: 8 })).toBeNull();
    expect(globalPositionOf(SURAHS, { surah: 50, ayah: 1 })).toBeNull();
  });
});
