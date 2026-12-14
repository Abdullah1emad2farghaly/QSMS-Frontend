import { env } from '@/lib/env';

/*
 * The Mushaf of the hero: the Madinah Mushaf (Hafs ʿan ʿĀṣim, 1441 AH print) of
 * the King Fahd Glorious Quran Printing Complex, as page images (free for use in
 * websites and software: https://dm.qurancomplex.gov.sa/rights/). The pages are
 * shown exactly as printed; nothing is drawn over the text.
 *
 * A Mushaf is bound on the right: in an open spread the odd page is on the right
 * and is read first. Al-Baqarah 2:121 is on page 19 (2:120–126), so the book
 * opens on the spread 19 | 20.
 */

/** Right-hand page of the spread the book opens on. */
export const OPENING_RIGHT_PAGE = 19;

/**
 * The few pages the hero may show: two spreads either side of the opening one.
 * Only these are ever requested; nothing else of the 604 pages is loaded.
 */
export const PAGE_WINDOW = { first: 15, last: 24 } as const;

/** Leaves riffled over while the book opens (front | back), before landing on page 19. */
export const OPENING_LEAVES = [
  { front: 16, back: 17 },
  { front: 18, back: 19 },
] as const;

/** Width : height of a printed page (the images are shown whole, never stretched). */
export const PAGE_RATIO = 1.45;

/** How long to wait for the opening spread before keeping the book closed. */
export const PAGE_LOAD_TIMEOUT_MS = 8000;

/**
 * Where a page may be: `VITE_MUSHAF_PAGES_URL` for it, and, when that names a
 * `.webp`, the same path in `.png` (the install script keeps whichever format
 * its source provides). Empty when the pages are turned off.
 */
export function mushafPageUrls(page: number): string[] {
  const pattern = env.VITE_MUSHAF_PAGES_URL;
  if (!pattern) return [];
  const url = pattern.replace('{page}', String(page).padStart(3, '0'));
  return url.endsWith('.webp') ? [url, `${url.slice(0, -'.webp'.length)}.png`] : [url];
}

/** The URL each page was found at (set by useMushafPages once it has loaded). */
const foundAt = new Map<number, string>();

export function rememberPageUrl(page: number, url: string): void {
  foundAt.set(page, url);
}

export function forgetPageUrls(): void {
  foundAt.clear();
}

/** The page's image: where it was found, else the first place it may be. */
export function mushafPageUrl(page: number): string {
  return foundAt.get(page) ?? mushafPageUrls(page)[0] ?? '';
}

/** The pages each spread needs: its own two, and the leaf that would turn next either way. */
export function pagesAround(rightPage: number): number[] {
  const pages = [
    rightPage - 2,
    rightPage - 1,
    rightPage,
    rightPage + 1,
    rightPage + 2,
    rightPage + 3,
  ];
  return pages.filter((page) => page >= PAGE_WINDOW.first && page <= PAGE_WINDOW.last);
}

export const canTurnForward = (rightPage: number) => rightPage + 3 <= PAGE_WINDOW.last;
export const canTurnBack = (rightPage: number) => rightPage - 2 >= PAGE_WINDOW.first;
