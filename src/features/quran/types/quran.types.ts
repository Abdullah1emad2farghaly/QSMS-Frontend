/** An item of `GET /quran/surahs` (Swagger tag "Quran Structure"). */
export interface Surah {
  /** 1–114. */
  number: number;
  /** The surah's Arabic name (the API has no other). */
  nameAr: string;
  ayahCount: number;
  firstGlobalPosition: number;
}

/** `QuranAyahRef`: an ayah position (surah, ayah and its global position 1–6236). */
export interface QuranAyahRef {
  surah: number;
  ayah: number;
  globalPosition: number;
}

/**
 * `QuranAyah`: the official text, verbatim (it ends with the end-of-ayah mark
 * and number, and starts with the quarter marker when one is printed there),
 * the page/line span, the juz, the quarter and the hizb.
 */
export interface QuranAyah {
  globalPosition: number;
  surah: number;
  ayah: number;
  text: string;
  firstPage: number;
  firstLine: number;
  lastPage: number;
  lastLine: number;
  juz: number;
  quarter: number;
  hizb: number;
  startsRubMarker: boolean;
}

/** `QuranLine`: TEXT lines name the ayahs they touch; banners and basmala name their surah. */
export interface QuranLine {
  globalLine: number;
  page: number;
  line: number;
  kind: 'TEXT' | 'SURAH_HEADER' | 'BASMALA';
  surah: number | null;
  firstAyah: QuranAyahRef | null;
  lastAyah: QuranAyahRef | null;
}

/** `QuranPage`: one of the 604 pages, with its lines and the first and last ayah on it. */
export interface QuranPage {
  page: number;
  lineCount: number;
  firstAyah: QuranAyahRef;
  lastAyah: QuranAyahRef;
  lines: QuranLine[];
}

/** `QuranJuz`: where each of the 30 juz starts (official KFGQPC values). */
export interface QuranJuz {
  juz: number;
  start: QuranAyahRef;
  verification: 'MARKER_CONFIRMED' | 'SURAH_START_NO_MARKER' | 'MARKER_CONFLICT';
}

/** `QuranQuarter`: where each of the 240 quarters (rub' al-hizb) starts. */
export interface QuranQuarter {
  quarter: number;
  hizb: number;
  start: QuranAyahRef;
}

/** `QuranDataset` (attribution part): the edition and where the text comes from. */
export interface QuranDataset {
  editionCode: string;
  source: {
    provider: string;
    name: string;
    version: string | null;
    url: string | null;
    license: string | null;
    retrievedOn: string | null;
    attributions: {
      role: string;
      provider: string;
      name: string;
      version: string | null;
      license: string | null;
      notice: string | null;
    }[];
  };
  counts: { surahs: number; ayahs: number; pages: number };
}

/** The edition's fixed numbers (Madinah Mushaf, Hafs from Asim, 604 pages). */
export const QURAN_PAGES = 604;
export const QURAN_SURAHS = 114;
export const QURAN_AYAHS = 6236;
/** The API caps every page of a list at 100 items. */
export const AYAHS_PER_REQUEST = 100;
