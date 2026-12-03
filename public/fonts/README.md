# Mushaf font

The Mushaf reader draws the official text (King Fahd Complex, Madinah Mushaf,
Hafs from Asim) with the Complex's **Uthmanic Hafs** font. It is not on npm, so
place it here yourself:

1. Download the Uthmanic Hafs font from the King Fahd Glorious Quran Printing
   Complex (https://fonts.qurancomplex.gov.sa), and keep its license with it.
2. Save it in this folder as `uthmanic-hafs.woff2` (preferred) or
   `uthmanic-hafs.ttf`.

`src/styles/globals.css` declares it as `KFGQPC Uthmanic Hafs`. Until the file is
here, the reader falls back to the next fonts of `--font-family-quran`
(`src/styles/theme.css`), and the browser logs a 404 for the missing file.
