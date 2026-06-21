// Genera variantes WebP lossless (pixel-idénticas) junto a cada PNG de entrada.
// NO modifica ni borra los originales: solo emite un .webp hermano.
// Alcance acotado a home, decks y monedas del coin-flip (ver plan).
//
// Uso: npm run optimize:images
//
// Reversibilidad: como los .png originales se conservan, revertir las
// referencias en el código (git revert) restaura el estado previo por completo.

import { readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = resolve(__dirname, '..', 'public');

// Archivos individuales en alcance.
const FILES = [
  'images/estadio.png',
  'card-back.png',
  'assets/coins/gold-portrait-coin.png',
  'assets/coins/gold-token-tail-coin.png',
];

// Carpetas en alcance: todos los .png directos dentro de ellas.
const DIRS = ['decks'];

async function collectInputs() {
  const inputs = new Set();

  for (const rel of FILES) {
    const abs = join(PUBLIC_DIR, rel);
    if (existsSync(abs)) inputs.add(abs);
    else console.warn(`[skip] no existe: ${rel}`);
  }

  for (const dir of DIRS) {
    const abs = join(PUBLIC_DIR, dir);
    if (!existsSync(abs)) {
      console.warn(`[skip] no existe carpeta: ${dir}`);
      continue;
    }
    for (const name of await readdir(abs)) {
      if (name.toLowerCase().endsWith('.png')) inputs.add(join(abs, name));
    }
  }

  return [...inputs];
}

function fmt(bytes) {
  return `${(bytes / 1024).toFixed(0)} KB`;
}

async function run() {
  const inputs = await collectInputs();
  let totalIn = 0;
  let totalOut = 0;

  for (const input of inputs) {
    const output = input.replace(/\.png$/i, '.webp');
    const inStat = await sharp(input).metadata();
    const info = await sharp(input)
      .webp({ lossless: true, effort: 6 })
      .toFile(output);

    const inBytes = inStat.size ?? 0;
    totalIn += inBytes;
    totalOut += info.size;
    const rel = input.replace(`${PUBLIC_DIR}/`, '');
    const pct = inBytes ? ` (-${(100 - (info.size / inBytes) * 100).toFixed(0)}%)` : '';
    console.log(`✓ ${rel}  ${fmt(inBytes)} → ${fmt(info.size)}${pct}`);
  }

  console.log(
    `\nTotal: ${fmt(totalIn)} → ${fmt(totalOut)} en WebP lossless (${inputs.length} archivos).`
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
