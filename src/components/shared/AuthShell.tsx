import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

import { BrandMark } from './BrandMark';
import { GeometricPattern } from './GeometricPattern';
import { PreferenceControls } from './PreferenceControls';

interface AuthShellProps {
  children: ReactNode;
  /** `narrow`: sign-in style forms. `wide`: multi-step registration forms. */
  width?: 'narrow' | 'wide';
  /** Extra content in the header, e.g. the signed-in account chip. */
  headerExtra?: ReactNode;
}

/**
 * Layout for every screen outside the application shell (sign-in, recovery,
 * account context, registration).
 *
 *   lg+:     [ header / form column  |  brand panel with pattern ]
 *   < lg:    [ pattern band with logo ]
 *            [ form, full width        ]
 *
 * The form column sits on the inline-start side, so it moves right in Arabic.
 */
export function AuthShell({ children, width = 'narrow', headerExtra }: AuthShellProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-dvh bg-background">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile/tablet brand band: a slim strip of the pattern instead of a shrunken panel. */}
        <div className="relative overflow-hidden bg-brand text-accent/50 lg:hidden">
          <GeometricPattern className="absolute inset-0 size-full opacity-60" />
          <div className="relative flex h-16 items-center px-4 sm:px-6">
            <BrandMark inverted />
          </div>
        </div>

        <header className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 lg:px-10 lg:pt-6">
          <BrandMark className="hidden lg:inline-flex" />
          <div className="flex flex-1 items-center justify-end gap-2 lg:flex-none">
            {headerExtra}
            <PreferenceControls />
          </div>
        </header>

        <main
          className={cn(
            'mx-auto flex w-full flex-1 flex-col px-4 pt-8 pb-12 sm:px-6 lg:justify-center lg:py-12',
            width === 'narrow' ? 'max-w-[28rem]' : 'max-w-[42rem]',
          )}
        >
          {children}
        </main>

        <footer className="px-4 pb-6 text-center text-xs text-muted-foreground sm:px-6">
          {t('brand.footer', { year: new Date().getFullYear() })}
        </footer>
      </div>

      <aside
        aria-hidden
        className={cn(
          'relative hidden overflow-hidden bg-brand text-accent/45 lg:flex lg:flex-col lg:justify-end',
          width === 'narrow' ? 'lg:w-[44%]' : 'lg:w-[34%]',
        )}
      >
        <GeometricPattern className="absolute inset-0 size-full" />
        {/* Fade the lattice toward the text so it stays legible. */}
        <div className="absolute inset-0 bg-linear-to-t from-brand via-brand/70 to-transparent" />
        <div className="relative max-w-md p-12 text-brand-foreground">
          <p className="text-[2rem] leading-tight font-semibold text-balance">
            {t('brand.headline')}
          </p>
          <p className="mt-4 text-base text-pretty text-brand-foreground/75">
            {t('brand.description')}
          </p>
        </div>
      </aside>
    </div>
  );
}
