# QSMS brand identity

QSMS (Quran Schools Management System) serves Quran schools and the organizations that run them.
The identity has to carry two things at once: the dignity of the Quran and its teaching tradition,
and the precision of a modern system. It does that with one idea, drawn from both.

## 1. The idea: the halqa and the nuqta

- **The halqa (حلقة)** is the study circle: students seated around their teacher and the Mushaf.
  It is the basic unit of every Quran school, and the basic unit of QSMS (a "group" in the API).
- **The nuqta (نقطة)** is the rhombic dot the calligrapher's reed pen makes. Since Ibn Muqla's
  proportioned script, letters are measured in nuqtas: it is the unit of order in Arabic writing.
- **The qalam (قلم)** stroke, cut at an angle like a reed pen, passes through an opening in the ring.

Together they draw a **Q**: a circle of learners around a single point of measure, opened by the pen.
The same structure runs through the product, which is circles within circles: organization → school
→ halqa → student → ayah. The landing page opens the mark out into exactly that diagram.

What the mark deliberately avoids: mosques, domes, crescents and stars, open-book clip art, and
decorative geometry without a meaning.

## 2. Logo system

All files are SVG and live in `public/brand/`. The geometry is defined once in
`src/components/shared/brand-geometry.ts` (64-unit grid) and used by the React components
`QsmsMark` and `QsmsWordmark` (`src/components/shared/QsmsLogo.tsx`).

| Asset                   | File                                                           | Use                                         |
| ----------------------- | -------------------------------------------------------------- | ------------------------------------------- |
| Primary logo (wordmark) | `qsms-logo.svg`                                                | Default, on light backgrounds               |
| Dark-background version | `qsms-logo-reverse.svg`                                        | On binding green or any dark surface        |
| Monochrome              | `qsms-logo-mono.svg`, `qsms-logo-mono-white.svg`               | One-colour printing, stamps, embossing, fax |
| Icon (the mark)         | `qsms-mark.svg`, `qsms-mark-reverse.svg`, `qsms-mark-mono.svg` | Avatars, small spaces, social               |
| Horizontal lockup       | `qsms-lockup-horizontal.svg`                                   | Letterheads, documents, partner pages       |
| App icon                | `qsms-app-icon.svg`, `public/apple-touch-icon.png`             | Home screens, app stores                    |
| Favicon                 | `public/favicon.svg`                                           | Browser tabs                                |

**The wordmark.** S, M and S are monoline strokes of the ring's weight, drawn on the same grid; the mark
itself is the Q. The wordmark is always set in Latin letters (it is the product's name in every
language). In Arabic contexts it is accompanied by the descriptor **نظام إدارة مدارس القرآن**, set in
IBM Plex Sans Arabic, never redrawn.

**Two cuts of the mark.** `MARK` for 32 px and up; `MARK_SMALL` (heavier ring, larger nuqta) for 24 px
and below, including the favicon and app icon.

**Clear space.** Keep free space around the logo equal to the ring's stroke × 2 (on the 64-unit grid:
14 units). **Minimum size:** the wordmark 72 px wide; the mark 16 px (small cut).

**Do not** recolour the nuqta in the two-colour versions, outline the strokes, add effects (shadows,
gradients, glows), rotate or stretch the logo, set the wordmark in a typeface, or place the full-colour
logo on busy imagery (use the mono version on a solid band instead).

The horizontal lockup's descriptor is SVG text: it renders in IBM Plex Sans (Arabic) when installed and
falls back to the system's sans-serif otherwise. For print, export it from a machine with the fonts or
convert its text to outlines.

## 3. Colour

The brand palette extends the app's existing tokens (`src/styles/theme.css`) rather than replacing them:
the app's interface keeps its semantic tokens; brand surfaces use the constants below, the same in light
and dark themes (they are materials, like the binding of a book).

| Name         | Token                        | Hex       | Role                                                  |
| ------------ | ---------------------------- | --------- | ----------------------------------------------------- |
| Binding      | `--binding`                  | `#0A3B33` | The logo's ink; the Mushaf's leather                  |
| Binding deep | `--binding-deep`             | `#072823` | Deep brand scenes (hero, closing call, footer)        |
| Mihrab green | `--primary`                  | `#0F6B5C` | The app's actions and focus (unchanged)               |
| Gilt         | `--gilt`                     | `#D4AB58` | The nuqta on dark; primary action on deep surfaces    |
| Gilt deep    | `--gilt-deep` / `--ornament` | `#B5852A` | The nuqta on light; line work, frames                 |
| Vellum       | `--vellum`                   | `#F6F0E1` | Pages; text on binding (`--binding-foreground`)       |
| Lapis        | `--lapis`                    | `#2D4F7F` | Illumination only (rosettes, hairlines); never for UI |

Gold is for line work and the single most important action on a deep surface; it is not a text colour
on light backgrounds. Lapis appears only in illumination.

## 4. Typography

- **IBM Plex Sans Arabic** and **IBM Plex Sans** (already self-hosted through Fontsource): one family
  across both scripts for everything the product says. Arabic is set with more line height (1.8–2.0 for
  body text) and no letter-spacing.
- **The Quran** is set only in the Quran stack (`--font-family-quran`: KFGQPC Uthmanic Hafs, then Amiri
  Quran, Amiri, Scheherazade New, Noto Naskh Arabic). Brand and interface text never use it, and Quranic
  text never uses the interface fonts.

## 5. Brand elements

- **The nuqta lattice**: a grid of small rhombi in gilt at very low opacity, faded toward the edges.
  The background treatment for deep brand surfaces (`NuqtaLattice`).
- **The halqa rings**: concentric rings around a nuqta, the product's structure; used as a diagram,
  not as decoration.
- **The gold arc**: the edge between a deep brand surface and the page, a segment of a halqa.
- **The nuqta bullet**: a small gilt rhombus marks list items and steps.
- The eight-point-star lattice (`GeometricPattern`) remains the auth screens' panel pattern.

## 6. Quran assets

- **Mushaf pages.** The Madinah Mushaf (Hafs ʿan ʿĀṣim, 1441 AH) of the King Fahd Glorious Quran
  Printing Complex, from its free digital copy, which may be used in websites and software
  (https://dm.qurancomplex.gov.sa/rights/). Shown exactly as printed: never redrawn, recoloured over the
  text, cropped into the text block or rebuilt from text. Credit the Complex wherever the pages appear.
- **Quranic text** set by us (captions, accessible text) uses the Quran font stack only, `lang="ar"`
  `dir="rtl"`, exactly as given.
- **Recitation.** Sheikh Abdul Basit Abdus Samad, the ayah's own recording (EveryAyah). EveryAyah
  publishes no licence: before a commercial launch, obtain permission from the rights holder (the
  publisher of the recording or the reciter's estate), or use a recording of the same reciter you hold a
  licence for. Never substitute another reciter silently, never cut a surah recording by guesswork, and
  never use synthetic recitation.

## 7. Voice

Plain, exact and calm. Say what the system does in the words of the people who use it (halqa, tasmee',
revision, Parent), never a capability the API does not have, and never a number that was not recorded.
Arabic copy is written first, not translated.
