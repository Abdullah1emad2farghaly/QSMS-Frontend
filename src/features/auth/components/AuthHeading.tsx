import type { ReactNode } from 'react';

/** Title block at the top of every auth screen; the `h1` of the page. */
export function AuthHeading({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="mb-8 space-y-2">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-balance">
        {title}
      </h1>
      {description ? <p className="text-pretty text-muted-foreground">{description}</p> : null}
    </div>
  );
}
