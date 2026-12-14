# Madinah Mushaf pages (landing page)

The landing page's Mushaf shows pages 15–24 of the **Madinah Mushaf** (Hafs ʿan ʿĀṣim,
1441 AH) of the King Fahd Glorious Quran Printing Complex, exactly as printed. The
Complex offers this digital copy free of charge, including for websites and software:
https://dm.qurancomplex.gov.sa/rights/

Install them with:

```bash
npm run assets:landing
```

This downloads pages 15–24 only, from the first source that answers (they move from time to
time; all ten pages always come from the same one, so a spread never mixes editions):

1. `kfgqpc-1441-official-zip`: the Complex's own 1441 AH file (`1441-mushaf-hafs-ai.zip`) as WebP
2. `kfgqpc-1441-rabee`: the 1441 AH vector pages, unaltered, as WebP
3. `madani-1405-quran-app`: the 1405 AH layout drawn from the Complex's fonts (Quran.com / Quran for
   Android pages), PNG
4. `madani-1405-islam-db`: the same pages from another host, PNG

`npm run assets:landing -- --source <id>` uses one source only. The files are `pages/015.webp`
(or `.png`) … `pages/024.*`, and `manifest.json` records the source, edition and SHA-256 of each.
The page loads `.webp` and, if missing, `.png`. Commit the files. Until they are present the Mushaf
stays closed (the ayah is still shown beneath it).

To serve the pages from elsewhere (a CDN), set `VITE_MUSHAF_PAGES_URL`, with `{page}` for
the three-digit page number, e.g. `https://cdn.example.com/mushaf/{page}.webp`.
