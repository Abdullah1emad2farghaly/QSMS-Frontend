import { useCallback, useSyncExternalStore } from 'react';

/**
 * Whether a CSS media query matches, kept in sync as the viewport changes.
 * Use only when the markup must differ (not just the styling) between sizes;
 * for styling alone, prefer Tailwind's responsive variants.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Below Tailwind's `lg` (phones and tablets): wide tables switch to stacked cards. */
export const COMPACT_LAYOUT_QUERY = '(max-width: 1023.98px)';
