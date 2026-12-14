/**
 * Link styles of the landing page's calls to action. They are links (they
 * navigate), so they do not use the Button primitive; on the deep brand
 * surfaces the primary action is gilt, not the app's green.
 */
const BASE =
  'inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-gilt focus-visible:ring-offset-2 focus-visible:ring-offset-binding-deep focus-visible:outline-none';

export const CTA_PRIMARY = `${BASE} bg-gilt text-binding-deep hover:bg-[#e3c077]`;

export const CTA_SECONDARY = `${BASE} border border-binding-foreground/30 text-binding-foreground hover:border-binding-foreground/60 hover:bg-binding-foreground/8`;

/** Quiet text link on deep surfaces. */
export const LINK_ON_DEEP =
  'rounded-sm text-binding-foreground/80 underline decoration-gilt/60 underline-offset-[0.3em] transition-colors hover:text-binding-foreground hover:decoration-gilt focus-visible:ring-2 focus-visible:ring-gilt focus-visible:outline-none';
