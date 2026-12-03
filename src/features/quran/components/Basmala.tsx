import { cn } from '@/lib/utils/cn';

import { useFatihaFirstAyah } from '../hooks/useMushaf';
import { basmalaFrom } from '../utils/mushaf';

/**
 * The basmala line before a surah, in the official text's own writing (Al-
 * Fatiha's first ayah without its number). Nothing shows until it is loaded.
 */
export function Basmala({ className }: { className?: string }) {
  const first = useFatihaFirstAyah();
  if (!first.data) return null;
  return (
    <p
      lang="ar"
      dir="rtl"
      className={cn('text-center font-quran text-paper-foreground', className)}
    >
      {basmalaFrom(first.data)}
    </p>
  );
}
