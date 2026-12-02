import { ChevronRight, PencilLine } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { LocationValue } from '../schemas/registration.schema';

export interface ReviewSection {
  title: string;
  /** Step to return to for editing. */
  step: number;
  rows: { label: string; value: ReactNode }[];
}

/** Final check before submitting; each section links back to its step. */
export function ReviewList({
  sections,
  onEdit,
}: {
  sections: ReviewSection[];
  onEdit: (step: number) => void;
}) {
  const { t } = useTranslation('registration');

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t('review.intro')}</p>
      {sections.map((section) => (
        <section key={section.title} className="rounded-xl border border-border">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
            <h3 className="text-sm font-semibold">{section.title}</h3>
            <button
              type="button"
              onClick={() => onEdit(section.step)}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <PencilLine aria-hidden className="size-3.5" />
              {t('review.edit')}
              <span className="sr-only">{section.title}</span>
            </button>
          </div>
          <dl className="divide-y divide-border">
            {section.rows.map((row) => (
              <div
                key={row.label}
                className="grid gap-1 px-4 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4"
              >
                <dt className="text-sm text-muted-foreground">{row.label}</dt>
                <dd className="text-sm font-medium break-words">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

/** Country › unit › unit › locality, flipping direction in RTL. */
export function LocationPath({ location }: { location: LocationValue }) {
  const parts = [location.countryName, ...location.units.map((unit) => unit.name)];
  if (location.villageName.trim()) parts.push(location.villageName.trim());

  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
      {parts.map((part, index) => (
        <li key={`${part}-${index}`} className="flex items-center gap-1">
          {index > 0 ? (
            <ChevronRight aria-hidden className="size-3.5 text-muted-foreground rtl:rotate-180" />
          ) : null}
          {part}
        </li>
      ))}
    </ol>
  );
}
