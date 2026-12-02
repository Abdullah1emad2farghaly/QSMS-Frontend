import { Phone, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { initialsOf } from '@/lib/utils/initials';

import { GeometricPattern } from './GeometricPattern';

export interface ProfileFact {
  icon: LucideIcon;
  /** Read by screen readers before the value (the icon is decorative). */
  label: string;
  value: ReactNode;
}

interface ProfileHeaderProps {
  /** The person's name: the page's `h1`, and the initials of the avatar. */
  name: string;
  /** What the person is here, e.g. "Teacher". */
  role: string;
  /** Status badges next to the role. */
  badges?: ReactNode;
  /** Short facts under the name (phone, dates…), each with an icon. */
  facts: readonly ProfileFact[];
  actions?: ReactNode;
}

/**
 * The top of a person's page (Teacher, Parent, Student): a band with the
 * brand pattern, the initials, the role and badges, the name as the page's
 * `h1`, a line of facts, and the page's actions. Replaces `PageHeader` there.
 */
export function ProfileHeader({ name, role, badges, facts, actions }: ProfileHeaderProps) {
  return (
    <header className="mb-6 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      <div className="relative h-20 overflow-hidden bg-primary-soft sm:h-24">
        <GeometricPattern className="absolute inset-0 size-full text-primary/15" />
      </div>
      <div className="flex flex-col gap-5 px-5 pb-6 lg:flex-row lg:items-end lg:justify-between sm:px-6">
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end">
          <span
            aria-hidden
            className="-mt-10 flex size-20 shrink-0 items-center justify-center rounded-2xl bg-primary text-2xl font-semibold text-primary-foreground shadow-card ring-4 ring-surface"
          >
            {initialsOf(name)}
          </span>
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-primary">{role}</span>
              {badges}
            </div>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance [overflow-wrap:anywhere] sm:text-[1.75rem]">
              {name}
            </h1>
            {facts.length > 0 ? (
              <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
                {facts.map(({ icon: Icon, label, value }) => (
                  <li key={label} className="inline-flex min-w-0 items-center gap-1.5">
                    <Icon aria-hidden className="size-4 shrink-0" />
                    <span className="sr-only">{label}</span>
                    {value}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap gap-2 lg:shrink-0">{actions}</div> : null}
      </div>
    </header>
  );
}

/** A "Call" action for a profile: a `tel:` link styled as a secondary button. */
export function CallLink({ phone, label }: { phone: string; label: string }) {
  return (
    <a
      href={`tel:${phone}`}
      className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <Phone aria-hidden className="size-4" />
      {label}
    </a>
  );
}
