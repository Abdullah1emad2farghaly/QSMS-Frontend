#!/usr/bin/env node
/**
 * Installs the landing page's Quran assets in public/ (run once, then commit them):
 *
 *   npm run assets:landing                 pages 15–24 + the murattal recitation
 *   npm run assets:landing -- --mujawwad   the mujawwad recitation instead
 *   npm run assets:landing -- --force      download again even if present
 *   npm run assets:landing -- --source madani-1405-quran-app   one page source only
 *
 * 1. Madinah Mushaf pages 15–24 of the King Fahd Glorious Quran Printing Complex
 *    (KFGQPC), whose free digital copy may be used in websites and software
 *    (https://dm.qurancomplex.gov.sa/rights/). Mirrors move, so the sources below
 *    are tried in order (page 19 first) and ALL pages come from the first one that
 *    answers, so the spread never mixes editions. `--source <id>` forces one.
 *    Only these ten pages are used by the hero; nothing else is downloaded.
 *
 * 2. Al-Baqarah 2:121 recited by Sheikh Abdul Basit Abdus Samad: the ayah's own
 *    file from EveryAyah (Abdul_Basit_Murattal_192kbps/002121.mp3, or
 *    Abdul_Basit_Mujawwad_128kbps/002121.mp3), so no cut or timestamp is involved.
 *    EveryAyah publishes no licence for its recordings: confirm the right to use
 *    the recording before a commercial launch (see BRAND.md → Quran assets).
 *
 * Every file is checked (size and file signature) and listed with its SHA-256 and
 * source in public/mushaf/manifest.json. No dependency: Node 20+ only.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const args = new Set(process.argv.slice(2));
const force = args.has('--force');
const style = args.has('--mujawwad') ? 'mujawwad' : 'murattal';

const PAGES = { first: 15, last: 24 };
const pad = (page) => String(page).padStart(3, '0');

/** Page sources, most faithful first. Each one: the edition it carries and where a page lives. */
const PAGE_SOURCES = [
  {
    id: 'kfgqpc-1441-official-zip',
    edition: 'Madinah Mushaf, Hafs, 1441 AH (KFGQPC 1441-mushaf-hafs-ai.zip, pages as WebP)',
    via: 'https://github.com/senseix21/mumins-day-packs (madinah-1441/)',
    ext: 'webp',
    url: (page) =>
      `https://raw.githubusercontent.com/senseix21/mumins-day-packs/main/madinah-1441/p${pad(page)}.webp`,
  },
  {
    id: 'kfgqpc-1441-rabee',
    edition: 'Madinah Mushaf, Hafs, 1441 AH (KFGQPC vector pages, unaltered, WebP 1260 px)',
    via: 'https://github.com/anasibnaljannah/rabee-quran-pages (hafs/)',
    ext: 'webp',
    url: (page) =>
      `https://raw.githubusercontent.com/anasibnaljannah/rabee-quran-pages/main/hafs/${pad(page)}.webp`,
  },
  {
    id: 'madani-1405-quran-app',
    edition:
      'Madinah Mushaf, Hafs, 1405 AH layout (KFGQPC fonts; Quran.com / Quran for Android pages, PNG)',
    via: 'https://files.quran.app/hafs/madani/width_1024/',
    ext: 'png',
    url: (page) => `https://files.quran.app/hafs/madani/width_1024/page${pad(page)}.png`,
  },
  {
    id: 'madani-1405-islam-db',
    edition: 'Madinah Mushaf, Hafs, 1405 AH layout (Quran for Android pages, PNG)',
    via: 'https://quran.islam-db.com/data/pages/quranpages_1024/images/',
    ext: 'png',
    url: (page) =>
      `https://quran.islam-db.com/data/pages/quranpages_1024/images/page${pad(page)}.png`,
  },
];
const sourceArg = process.argv.find((arg, index) => process.argv[index - 1] === '--source');

const RECITATION_SOURCE = {
  murattal: 'https://everyayah.com/data/Abdul_Basit_Murattal_192kbps/002121.mp3',
  mujawwad: 'https://everyayah.com/data/Abdul_Basit_Mujawwad_128kbps/002121.mp3',
}[style];

const isPng = (bytes) =>
  bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const isWebp = (bytes) =>
  bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
  bytes.subarray(8, 12).toString('ascii') === 'WEBP';
// An ID3 tag, or an MPEG audio frame sync (11 set bits).
const isMp3 = (bytes) =>
  bytes.subarray(0, 3).toString('ascii') === 'ID3' ||
  (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);

async function download(url, target, check, label) {
  if (existsSync(target) && !force) {
    const bytes = await readFile(target);
    if (check(bytes)) {
      console.log(`  ✓ ${label} (already there)`);
      return bytes;
    }
  }
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok)
    throw new Error(`${label}: ${response.status} ${response.statusText} from ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 1024 || !check(bytes))
    throw new Error(`${label}: ${url} did not return the expected file`);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes);
  console.log(`  ↓ ${label} (${Math.round(bytes.length / 1024)} KB)`);
  return bytes;
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function main() {
  const manifest = {
    generatedAt: new Date().toISOString(),
    pages: {
      edition:
        'Madinah Mushaf, Hafs ʿan ʿĀṣim, 1441 AH — King Fahd Glorious Quran Printing Complex',
      rights: 'https://dm.qurancomplex.gov.sa/rights/',
      via: 'https://github.com/anasibnaljannah/rabee-quran-pages (unaltered WebP conversion of the official vector pages)',
      files: {},
    },
    recitation: {
      ayah: 'Al-Baqarah 2:121',
      reciter: `Sheikh Abdul Basit Abdus Samad (${style})`,
      source: RECITATION_SOURCE,
      licence: 'Not published by EveryAyah: confirm the right to use before a commercial launch.',
      file: null,
    },
  };

  console.log('Madinah Mushaf pages');
  const candidates = sourceArg
    ? PAGE_SOURCES.filter((source) => source.id === sourceArg)
    : PAGE_SOURCES;
  if (candidates.length === 0) throw new Error(`Unknown --source ${sourceArg}`);
  let chosen = null;
  for (const source of candidates) {
    const check = source.ext === 'webp' ? isWebp : isPng;
    const target = (page) => join(PUBLIC, 'mushaf', 'pages', `${pad(page)}.${source.ext}`);
    try {
      // Page 19 first: if the source cannot give it, the next source is tried.
      await download(source.url(19), target(19), check, `page 19 from ${source.id}`);
      chosen = source;
      break;
    } catch (error) {
      console.log(`  ✗ ${source.id}: ${error.message}`);
    }
  }
  if (chosen) {
    manifest.pages.edition = chosen.edition;
    manifest.pages.via = chosen.via;
    manifest.pages.source = chosen.id;
    const check = chosen.ext === 'webp' ? isWebp : isPng;
    for (let page = PAGES.first; page <= PAGES.last; page += 1) {
      const name = `${pad(page)}.${chosen.ext}`;
      // A page of the other format from an earlier run would shadow this one: remove it.
      const other = join(
        PUBLIC,
        'mushaf',
        'pages',
        `${pad(page)}.${chosen.ext === 'webp' ? 'png' : 'webp'}`,
      );
      if (existsSync(other)) await rm(other);
      const bytes = await download(
        chosen.url(page),
        join(PUBLIC, 'mushaf', 'pages', name),
        check,
        `page ${page}`,
      );
      manifest.pages.files[name] = {
        source: chosen.url(page),
        sha256: sha256(bytes),
        bytes: bytes.length,
      };
    }
  } else {
    console.log(
      '  No page source answered; the Mushaf will stay closed until pages are installed.',
    );
  }

  console.log(`Recitation (${style})`);
  const audioName = `al-baqarah-121-abdul-basit-${style}.mp3`;
  const audioTarget = join(PUBLIC, 'audio', audioName);
  let audioOk = false;
  try {
    const audio = await download(RECITATION_SOURCE, audioTarget, isMp3, 'Al-Baqarah 2:121');
    manifest.recitation.file = {
      path: `/audio/${audioName}`,
      sha256: sha256(audio),
      bytes: audio.length,
    };
    audioOk = true;
  } catch (error) {
    console.log(`  ✗ ${error.message}`);
  }

  const manifestPath = join(PUBLIC, 'mushaf', 'manifest.json');
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`\nWrote ${relative(ROOT, manifestPath)}.`);
  if (style === 'mujawwad') {
    console.log(`Set VITE_RECITATION_URL=/audio/${audioName} to use the mujawwad recording.`);
  }
  if (chosen)
    console.log(
      `Pages: ${chosen.id}. Open page 19 once and check it carries Al-Baqarah 2:121 (2:120–126).`,
    );
  if (!chosen || !audioOk) {
    console.log(
      '\nSome assets could not be installed (see above). The page still works without them.',
    );
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`\n✗ ${error.message}`);
  process.exitCode = 1;
});
