import { getDirection, type Language } from './config';

/**
 * Keeps `<html lang>` and `<html dir>` in sync with the active language.
 * `dir` drives Tailwind's `rtl:`/`ltr:` variants and logical utilities;
 * `lang` drives `:lang()` font selection, screen readers and `Accept-Language`.
 */
export function applyDocumentLanguage(
  language: Language,
  root: HTMLElement = document.documentElement,
): void {
  root.lang = language;
  root.dir = getDirection(language);
}
