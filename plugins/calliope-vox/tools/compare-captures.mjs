#!/usr/bin/env node
/* Compare two runs of capture-pages.mjs: pixel difference of each screenshot pair (cropped
   to the shorter page), the page-height change, and whether the visible text is identical.
   Writes a diff image beside each newer screenshot and compare.json in the newer folder.

     node compare-captures.mjs docs/baseline docs/compare/js [key ...]

   Needs pixelmatch and pngjs in the site's own node_modules. Read the result as the
   pilot did: same text and same height on every page, pixel differences under ~0.1 %
   (sub-pixel text positions); anything else is a regression to explain or fix. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const need = (m) => import(pathToFileURL(createRequire(path.join(process.cwd(), 'package.json')).resolve(m)).href);
const png = await need('pngjs');
const PNG = png.PNG ?? png.default.PNG;
const pm = await need('pixelmatch');
const pixelmatch = pm.default?.default ?? pm.default ?? pm;

const [a, b, ...only] = process.argv.slice(2);
if (!a || !b) { console.error('usage: compare-captures.mjs <oldDir> <newDir> [key ...]'); process.exit(2); }
const shots = fs.readdirSync(path.join(b, 'screenshots')).filter((f) => f.endsWith('.png') && !f.includes('.diff'));
const rows = [];
for (const f of shots) {
  const key = f.split('--')[0];
  if (only.length && !only.includes(key)) continue;
  const pa = path.join(a, 'screenshots', f);
  if (!fs.existsSync(pa)) continue;
  const A = PNG.sync.read(fs.readFileSync(pa));
  const B = PNG.sync.read(fs.readFileSync(path.join(b, 'screenshots', f)));
  const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
  const crop = (img) => { const out = new PNG({ width: w, height: h }); PNG.bitblt(img, out, 0, 0, w, h, 0, 0); return out; };
  const ca = crop(A), cb = crop(B), diff = new PNG({ width: w, height: h });
  const n = pixelmatch(ca.data, cb.data, diff.data, w, h, { threshold: 0.1 });
  fs.writeFileSync(path.join(b, 'screenshots', f.replace('.png', '.diff.png')), PNG.sync.write(diff));
  const ta = path.join(a, 'text', `${key}.txt`), tb = path.join(b, 'text', `${key}.txt`);
  const sameText = fs.existsSync(ta) && fs.existsSync(tb) ? fs.readFileSync(ta, 'utf8') === fs.readFileSync(tb, 'utf8') : null;
  rows.push({ shot: f, heightOld: A.height, heightNew: B.height, diffPct: +(100 * n / (w * h)).toFixed(3), sameText });
}
console.table(rows);
fs.writeFileSync(path.join(b, 'compare.json'), JSON.stringify(rows, null, 2));
