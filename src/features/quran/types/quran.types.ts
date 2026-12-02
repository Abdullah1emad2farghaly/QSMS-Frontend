/** An item of `GET /quran/surahs` (Swagger tag "Quran Structure"). */
export interface Surah {
  /** 1–114. */
  number: number;
  /** The surah's Arabic name (the API has no other). */
  nameAr: string;
  ayahCount: number;
  firstGlobalPosition: number;
}
