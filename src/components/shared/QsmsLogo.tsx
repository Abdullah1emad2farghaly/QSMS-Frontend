import { cn } from '@/lib/utils/cn';

import { MARK, MARK_SMALL, WORDMARK_LETTERS, WORDMARK_WIDTH } from './brand-geometry';

interface LogoProps {
  className?: string;
  /** One colour (the current text colour) for the whole logo, the nuqta included. */
  mono?: boolean;
  /** Heavier cut of the mark, for 24 px and below. */
  small?: boolean;
  /** Accessible name; without it the logo is decorative (`aria-hidden`). */
  title?: string;
}

function a11y(title: string | undefined) {
  return title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true };
}

function MarkPaths({ mono, small }: Pick<LogoProps, 'mono' | 'small'>) {
  const mark = small ? MARK_SMALL : MARK;
  return (
    <>
      <path d={mark.ring} fill="none" stroke="currentColor" strokeWidth={mark.stroke} />
      <path d={mark.tail} fill="currentColor" />
      <path d={mark.nuqta} className={mono ? 'fill-current' : 'fill-ornament'} />
    </>
  );
}

/**
 * The QSMS mark: the halqa (ring), the nuqta (rhombic dot) and the qalam stroke
 * that makes the ring a Q. Ring and stroke take the current text colour; the
 * nuqta is gold unless `mono`.
 */
export function QsmsMark({ className, mono, small, title }: LogoProps) {
  return (
    <svg viewBox="0 0 64 64" className={cn('shrink-0', className)} {...a11y(title)}>
      <MarkPaths mono={mono} small={small} />
    </svg>
  );
}

/** The wordmark: the mark stands for the Q, followed by S M S on the same grid and weight. */
export function QsmsWordmark({ className, mono, title }: Omit<LogoProps, 'small'>) {
  return (
    <svg
      viewBox={`0 0 ${WORDMARK_WIDTH} 64`}
      className={cn('shrink-0', className)}
      {...a11y(title)}
    >
      <MarkPaths mono={mono} />
      <g fill="none" stroke="currentColor" strokeWidth={MARK.stroke} strokeLinejoin="miter">
        {WORDMARK_LETTERS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}
