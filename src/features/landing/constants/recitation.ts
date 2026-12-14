import { env } from '@/lib/env';

/**
 * The ayah the landing page opens on: Al-Baqarah 2:121, as given for the brand.
 * The text is used as given (the caption and assistive text); the Mushaf itself
 * shows the printed page. The recording is the ayah's own file in Sheikh Abdul
 * Basit Abdus Samad's murattal (EveryAyah: Abdul_Basit_Murattal_192kbps/002121.mp3),
 * installed by `npm run assets:landing`.
 */
export const RECITED_AYAH = {
  surah: 2,
  ayah: 121,
  text: 'الَّذِينَ آتَيْنَاهُمُ الْكِتَابَ يَتْلُونَهُ حَقَّ تِلَاوَتِهِ أُولَٰئِكَ يُؤْمِنُونَ بِهِ وَمَنْ يَكْفُرْ بِهِ فَأُولَٰئِكَ هُمُ الْخَاسِرُونَ',
  /** The ayah number as printed in the Mushaf (Arabic-Indic digits whatever the UI language). */
  marker: '١٢١',
} as const;

/** `VITE_RECITATION_URL`; empty when the recitation is turned off. */
export const RECITATION_URL = env.VITE_RECITATION_URL;
