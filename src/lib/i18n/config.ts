export const SUPPORTED_LANGUAGES = ['en', 'ar'] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export type Direction = 'ltr' | 'rtl';

export const FALLBACK_LANGUAGE: Language = 'en';
export const DEFAULT_NAMESPACE = 'common';

export const LANGUAGE_DIRECTIONS: Readonly<Record<Language, Direction>> = {
  en: 'ltr',
  ar: 'rtl',
};

/** Endonyms: each language's name in its own script (not translated on purpose). */
export const LANGUAGE_NATIVE_NAMES: Readonly<Record<Language, string>> = {
  en: 'English',
  ar: 'العربية',
};

export function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/** Maps any i18next language code (e.g. `ar-EG`, `undefined`) to a supported language. */
export function toSupportedLanguage(value: string | undefined): Language {
  const base = value?.split('-')[0];
  return isSupportedLanguage(base) ? base : FALLBACK_LANGUAGE;
}

export function getDirection(language: Language): Direction {
  return LANGUAGE_DIRECTIONS[language];
}
