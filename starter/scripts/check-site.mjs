#!/usr/bin/env node
/* Run calliope-vox's shared built-site check locally, the same one CI runs:
     npm run build && npm run check:site
   It fetches check-site.mjs from calliope-vox at CALLIOPE_REF (default v1.1) into
   node_modules/.cache, then checks dist/ against SITE_URL (default: site.config.ts url). */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const ref = process.env.CALLIOPE_REF || 'v1.1';
const conf = fs.readFileSync(path.join(ROOT, 'src/site.config.ts'), 'utf8');
const site = process.env.SITE_URL || conf.match(/url:\s*'([^']+)'/)?.[1];
const dir = path.join(ROOT, 'node_modules/.cache/calliope-vox');
const file = path.join(dir, `check-site-${ref.replace(/[^\w.-]/g, '_')}.mjs`);
if (!fs.existsSync(file) || process.env.CALLIOPE_REFRESH) {
  const url = `https://raw.githubusercontent.com/Vorski-Imagineering/calliope-vox/${ref}/plugins/calliope-vox/tools/check-site.mjs`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, await res.text());
}
try {
  execFileSync(process.execPath, [file, '--dist', path.join(ROOT, 'dist'), '--site', site, ...process.argv.slice(2)], { stdio: 'inherit' });
} catch (e) {
  process.exit(/** @type {{status?: number}} */ (e).status ?? 1);
}
