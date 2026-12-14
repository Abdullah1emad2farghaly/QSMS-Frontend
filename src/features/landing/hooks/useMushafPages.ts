import { useEffect, useState } from 'react';

import { forgetPageUrls, mushafPageUrls, rememberPageUrl } from '../constants/mushaf';

export type PageStatus = 'loading' | 'ready' | 'error';

/**
 * One request per page for the life of the page load: a page turned back to is
 * already decoded. Only the pages asked for are ever fetched.
 */
const requests = new Map<number, Promise<boolean>>();

function loadImage(url: string, urgent: boolean): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    if (urgent) image.setAttribute('fetchpriority', 'high');
    image.onload = () => {
      // Decode before it is shown, so a turn never waits on the image.
      image.decode().then(
        () => resolve(true),
        () => resolve(true),
      );
    };
    image.onerror = () => resolve(false);
    image.src = url;
  });
}

function requestPage(page: number, urgent: boolean): Promise<boolean> {
  const cached = requests.get(page);
  if (cached) return cached;
  const request = (async () => {
    for (const url of mushafPageUrls(page)) {
      if (await loadImage(url, urgent)) {
        rememberPageUrl(page, url);
        return true;
      }
    }
    return false;
  })();
  requests.set(page, request);
  return request;
}

/** Test hook: forget every request (each test is a fresh page load). */
export function resetMushafPagesForTests(): void {
  requests.clear();
  forgetPageUrls();
}

/**
 * Loads `pages` (and only those) and reports each one's status. `urgent` pages
 * are requested first and at high priority (the spread the book opens on).
 */
export function useMushafPages(pages: readonly number[], urgent: readonly number[] = []) {
  const [status, setStatus] = useState<Record<number, PageStatus>>({});
  const key = pages.join(',');
  const urgentKey = urgent.join(',');

  useEffect(() => {
    let active = true;
    const wanted = key ? key.split(',').map(Number) : [];
    const first = urgentKey ? urgentKey.split(',').map(Number) : [];
    const ordered = [...first, ...wanted.filter((page) => !first.includes(page))];
    for (const page of ordered) {
      void requestPage(page, first.includes(page)).then((ok) => {
        if (active) setStatus((current) => ({ ...current, [page]: ok ? 'ready' : 'error' }));
      });
    }
    return () => {
      active = false;
    };
  }, [key, urgentKey]);

  return status;
}
