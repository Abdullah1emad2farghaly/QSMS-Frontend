/**
 * Search normalization for selector filtering, tuned for Arabic and Latin text:
 * - case-insensitive, Latin accents ignored (é → e);
 * - Arabic diacritics (tashkeel) and tatweel ignored;
 * - common Arabic letter variants unified (أ إ آ ٱ → ا, ى/ئ → ي, ة → ه, ؤ → و).
 * A user typing "مدرسه الهدي" finds "مدرسة الهُدى".
 */
const IGNORED = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/;
const LETTER_VARIANTS: Readonly<Record<string, string>> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ٱ: 'ا',
  ى: 'ي',
  ئ: 'ي',
  ة: 'ه',
  ؤ: 'و',
};
const COMBINING_MARKS = /[̀-ͯ]/g;
const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

interface NormalizedText {
  normalized: string;
  /** For each normalized UTF-16 unit, the index of the original unit it came from. */
  sourceIndex: number[];
}

function normalizeWithMap(text: string): NormalizedText {
  let normalized = '';
  const sourceIndex: number[] = [];

  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (IGNORED.test(char)) continue;

    // Map variants BEFORE decomposing: NFD splits أ into ا + combining hamza (U+0654),
    // which would defeat both the lookup and matching.
    const folded = (LETTER_VARIANTS[char] ?? char)
      .normalize('NFD')
      .replace(COMBINING_MARKS, '')
      .replace(ARABIC_MARKS, '')
      .toLocaleLowerCase();

    for (let offset = 0; offset < folded.length; offset += 1) {
      normalized += folded.charAt(offset);
      sourceIndex.push(index);
    }
  }

  return { normalized, sourceIndex };
}

export function normalizeSearchText(text: string): string {
  return normalizeWithMap(text).normalized.replace(/\s+/g, ' ').trim();
}

/** Range `[start, end)` of the first match of `query` inside `text`, in original indices. */
export function findMatchRange(text: string, query: string): [number, number] | null {
  const needle = normalizeSearchText(query);
  if (!needle) return null;

  const { normalized, sourceIndex } = normalizeWithMap(text);
  const position = normalized.indexOf(needle);
  if (position < 0) return null;

  const start = sourceIndex[position];
  const last = sourceIndex[position + needle.length - 1];
  if (start === undefined || last === undefined) return null;

  // Extend over trailing ignored marks (e.g. tashkeel) so highlighting keeps letters intact.
  let end = last + 1;
  while (end < text.length && IGNORED.test(text.charAt(end))) end += 1;

  return [start, end];
}

/** True when every whitespace-separated term of the query appears in one of the texts. */
export function matchesSearch(query: string, ...texts: ReadonlyArray<string | undefined>): boolean {
  const terms = normalizeSearchText(query).split(' ').filter(Boolean);
  if (terms.length === 0) return true;

  const haystack = texts
    .filter((text): text is string => Boolean(text))
    .map(normalizeSearchText)
    .join(' ');

  return terms.every((term) => haystack.includes(term));
}
