#!/usr/bin/env node
/* Capture a site's pages for migration parity: full-page screenshots at desktop (1440) and
   mobile (390), the rendered DOM, the visible text, and the raw HTML exactly as served.
   From the audax.earth Astro pilot (tools/astro/baseline.mjs), made site-independent.

     node capture-pages.mjs --pages pages.json --side old --base https://example.org --out docs/baseline
     node capture-pages.mjs --pages pages.json --side new --base http://localhost:4321 --out docs/compare/js
     node capture-pages.mjs ... --nojs          # JavaScript off: what a non-rendering crawler gets
     node capture-pages.mjs ... --only a,b      # some pages only
     node capture-pages.mjs ... --motion        # leave animations on (default: reduced motion, repeatable)

   pages.json maps a key to the page's address on each side (the URL map of the migration):
     { "camp": { "old": "/#camp", "new": "/camp/" }, "home": { "old": "/", "new": "/" } }

   Needs playwright in the site's own node_modules (npm i -D playwright pixelmatch pngjs);
   uses the installed Google Chrome (channel 'chrome'), so no browser download.
   Then compare two runs with compare-captures.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const need = (m) => import(pathToFileURL(createRequire(path.join(process.cwd(), 'package.json')).resolve(m)).href);
const pw = await need('playwright');
const chromium = pw.chromium ?? pw.default.chromium;

const argv = process.argv.slice(2);
const args = Object.fromEntries(argv.reduce((acc, a, i) => {
  if (a.startsWith('--')) acc.push([a.slice(2), argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true]);
  return acc;
}, []));
if (!args.pages || !args.base || !args.side) {
  console.error('usage: capture-pages.mjs --pages pages.json --side old|new --base <origin> --out <dir> [--nojs] [--only a,b] [--motion]');
  process.exit(2);
}
const PAGES = JSON.parse(fs.readFileSync(String(args.pages), 'utf8'));
const SIDE = String(args.side);
const BASE = String(args.base).replace(/\/$/, '');
const OUT = path.resolve(String(args.out || (SIDE === 'old' ? 'docs/baseline' : 'docs/compare')));
const MOTION = Boolean(args.motion);
const NOJS = Boolean(args.nojs);
const keys = args.only ? String(args.only).split(',') : Object.keys(PAGES);

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};
for (const d of ['screenshots', 'dom', 'text', 'raw']) fs.mkdirSync(path.join(OUT, d), { recursive: true });

// Scroll the whole page in steps so lazy images load and scroll-triggered reveals fire,
// then return to the top before the full-page shot.
async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  if (NOJS) { await page.waitForTimeout(800); return; }
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.waitForTimeout(800);
}

const browser = await chromium.launch({ channel: 'chrome' });
const summary = [];
for (const key of keys) {
  const p = PAGES[key]?.[SIDE];
  if (p == null) { console.log(`${key}: no ${SIDE} address, skipped`); continue; }
  const url = BASE + p;
  // Raw HTML as served: what a crawler or agent that does not run JavaScript receives.
  const res = await fetch(url.split('#')[0]);
  const raw = await res.text();
  fs.writeFileSync(path.join(OUT, 'raw', `${key}.html`), raw);
  const row = { key, url, status: res.status, rawBytes: Buffer.byteLength(raw) };
  for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
    const ctx = await browser.newContext({ ...vp, reducedMotion: MOTION ? 'no-preference' : 'reduce', javaScriptEnabled: !NOJS });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    await settle(page);
    await page.screenshot({ path: path.join(OUT, 'screenshots', `${key}--${vpName}.png`), fullPage: true });
    row[`${vpName}Height`] = await page.evaluate(() => document.documentElement.scrollHeight);
    if (vpName === 'desktop') {
      fs.writeFileSync(path.join(OUT, 'dom', `${key}.html`), await page.content());
      const text = await page.evaluate(() => document.body.innerText);
      fs.writeFileSync(path.join(OUT, 'text', `${key}.txt`), text);
      row.title = await page.title();
      row.textChars = text.length;
      row.h1 = await page.evaluate(() => document.querySelectorAll('h1').length);
    }
    if (errors.length) row[`${vpName}Errors`] = errors;
    await ctx.close();
  }
  summary.push(row);
  console.log(`${key}: ${row.status}, desktop ${row.desktopHeight}px, mobile ${row.mobileHeight}px, ${row.textChars} chars`);
}
await browser.close();
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ base: BASE, side: SIDE, reducedMotion: !MOTION, javaScript: !NOJS,
  capturedAt: new Date().toISOString(), pages: summary }, null, 2));
