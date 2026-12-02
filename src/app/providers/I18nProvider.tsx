import { Direction } from 'radix-ui';
import { useLayoutEffect, type ReactNode } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';

import { applyZodLocale } from '@/lib/forms';
import { applyDocumentLanguage, getDirection, i18n, toSupportedLanguage } from '@/lib/i18n';

interface I18nProviderProps {
  children: ReactNode;
}

/**
 * Re-renders on every language change and keeps everything that depends on
 * the language in sync: `<html lang/dir>`, Radix direction context, Zod messages.
 */
function LanguageSync({ children }: I18nProviderProps) {
  const { i18n: instance } = useTranslation();
  const language = toSupportedLanguage(instance.resolvedLanguage);
  const direction = getDirection(language);

  // Layout effect: apply before paint to avoid a frame in the wrong direction.
  useLayoutEffect(() => {
    applyDocumentLanguage(language);
    applyZodLocale(language);
  }, [language]);

  return <Direction.Provider dir={direction}>{children}</Direction.Provider>;
}

export function I18nProvider({ children }: I18nProviderProps) {
  return (
    <I18nextProvider i18n={i18n}>
      <LanguageSync>{children}</LanguageSync>
    </I18nextProvider>
  );
}
