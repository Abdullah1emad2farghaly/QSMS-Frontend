import { z } from 'zod';

import type { Language } from '@/lib/i18n';

const ZOD_LOCALES: Readonly<Record<Language, typeof z.locales.en>> = {
  en: z.locales.en,
  ar: z.locales.ar,
};

/**
 * Localizes Zod's built-in validation messages (e.g. "Too small") to the UI language.
 * Called by I18nProvider whenever the language changes. Custom messages in
 * feature schemas should still be translation keys resolved in the UI.
 */
export function applyZodLocale(language: Language): void {
  z.config(ZOD_LOCALES[language]());
}
