import { Languages, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { ToggleGroup } from 'radix-ui';
import { useTranslation } from 'react-i18next';

import { useLanguage } from '@/hooks/useLanguage';
import { useTheme } from '@/hooks/useTheme';
import { LANGUAGE_NATIVE_NAMES } from '@/lib/i18n';
import { isThemePreference, type ThemePreference } from '@/lib/theme';
import { cn } from '@/lib/utils/cn';

const THEME_ICONS: Record<ThemePreference, LucideIcon> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

/** Language switch + three-way theme control, used in every public screen header. */
export function PreferenceControls({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();
  const { preference, setPreference } = useTheme();
  const nextLanguage = language === 'ar' ? 'en' : 'ar';

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <button
        type="button"
        onClick={() => void setLanguage(nextLanguage)}
        lang={nextLanguage}
        aria-label={t('language.switchTo', { language: LANGUAGE_NATIVE_NAMES[nextLanguage] })}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Languages aria-hidden className="size-4 text-muted-foreground" />
        {LANGUAGE_NATIVE_NAMES[nextLanguage]}
      </button>

      <ToggleGroup.Root
        type="single"
        value={preference}
        onValueChange={(value) => isThemePreference(value) && setPreference(value)}
        aria-label={t('theme.label')}
        className="flex h-9 items-center rounded-lg border border-border bg-surface p-0.5"
      >
        {(['light', 'dark', 'system'] as const).map((option) => {
          const Icon = THEME_ICONS[option];
          return (
            <ToggleGroup.Item
              key={option}
              value={option}
              aria-label={t(`theme.${option}` as const)}
              title={t(`theme.${option}` as const)}
              className="flex size-7.5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-[state=on]:bg-primary-soft data-[state=on]:text-primary"
            >
              <Icon aria-hidden className="size-4" />
            </ToggleGroup.Item>
          );
        })}
      </ToggleGroup.Root>
    </div>
  );
}
