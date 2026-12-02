import type { ReactNode } from 'react';

/**
 * A separate card for an action that ends something (e.g. removing a person
 * from the school): what it does, why it may be refused right now, and the
 * button that opens its confirmation.
 */
export function DangerZone({
  headingId,
  title,
  description,
  warning,
  action,
}: {
  headingId: string;
  title: string;
  description: string;
  /** Shown when the API would refuse the action now (e.g. groups or students here). */
  warning?: string | null;
  action: ReactNode;
}) {
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col rounded-2xl border border-destructive/30 bg-surface p-5 shadow-card"
    >
      <h2 id={headingId} className="font-semibold">
        {title}
      </h2>
      <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{description}</p>
      {warning ? (
        <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-sm text-pretty text-warning">
          {warning}
        </p>
      ) : null}
      <div className="mt-auto pt-4">{action}</div>
    </section>
  );
}
