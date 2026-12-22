#!/usr/bin/env node
/* Check a built static site the way a crawler or an agent without JavaScript reads it.
   Node 20+ only, no dependencies. Exit 1 on any error; warnings are printed
   and never fail the check.

     node check-site.mjs --dist dist --site https://example.org
     node check-site.mjs --dist dist --site https://example.org --cname --min-text 500 --json report.json

   It knows nothing about the site's framework or its route list: the pages are the HTML
   files in dist/, and the sitemap must list exactly the indexable ones.

   Per indexable page (an .html file without <meta name="robots" content="noindex">):
     one non-empty <title>, one meta description, <html lang>, one self canonical (absolute,
     on --site, slashed directory form), og:title, og:description, og:url, og:image (the file
     exists in dist when it is on this site; declared 1200 wide), twitter:card, exactly one
     <h1>, at least --min-text characters of text with scripts removed, valid JSON-LD with an
     @context and @type, every root-relative link and asset resolving to a file in dist.
   Per noindex page: links and assets still resolve; it must not be in the sitemap.
   Site: robots.txt (not "Disallow: /" for every agent unless --allow-closed, names the
   sitemap on --site), sitemap-index.xml or sitemap.xml whose URLs equal the indexable pages,
   404.html, .nojekyll (warning), CNAME (with --cname, and matching --site's host),
   llms.txt (optional; when present, its links to this site resolve).

   Warnings only (never fail the check; each is about search or sharing quality):
     meta description under 70 or over 160 characters; title under 20 characters;
     no <lastmod> in the sitemap, or the same one on every URL (a build date or a shallow
     clone, not a page date); a blog (two or more posts) with no RSS/Atom feed, or a feed no
     page links; a team page with no Person JSON-LD (a suggestion).
   llms-full.txt, like llms.txt, is never required and never a rule. */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i < 0 ? dflt : args[i + 1]; };
const flag = (name) => args.includes(`--${name}`);
if (flag('help') || flag('h')) {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('*/')[0]);
  process.exit(0);
}

const DIST = path.resolve(opt('dist', 'dist'));
const SITE = (opt('site', process.env.SITE_URL || '') || '').replace(/\/+$/, '');
const MIN_TEXT = Number(opt('min-text', '250'));
const WANT_CNAME = flag('cname');
const ALLOW_CLOSED = flag('allow-closed');
const JSON_OUT = opt('json', '');

if (!SITE || !/^https?:\/\/[^/]+$/.test(SITE)) { console.error('ERROR --site must be an origin like https://example.org'); process.exit(2); }
if (!fs.existsSync(DIST)) { console.error(`ERROR ${DIST} does not exist; build first`); process.exit(2); }

const errors = [], warnings = [];
const err = (where, m) => errors.push(`${where}: ${m}`);
const warn = (where, m) => warnings.push(`${where}: ${m}`);
const all = (s, re) => [...s.matchAll(re)];
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };
const tags = (html, name) => all(html, new RegExp(`<${name}\\b[^>]*>`, 'gi')).map((m) => m[0]);
const metaBy = (html, key, val) => tags(html, 'meta').filter((t) => (attr(t, key) || '').toLowerCase() === val);
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const textOf = (html) => html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<template[\s\S]*?<\/template>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

const walk = (d) => fs.readdirSync(d, { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(DIST);
const rel = (f) => path.relative(DIST, f).split(path.sep).join('/');

/** The URL path a file is served at: a/index.html -> /a/, a.html -> /a.html */
const urlOf = (f) => { const r = rel(f); return '/' + (r === 'index.html' ? '' : r.endsWith('/index.html') ? r.slice(0, -10) : r); };

/** Does a root-relative path resolve to a file in dist, as a static host would serve it? */
const resolves = (p) => {
  let clean;
  try { clean = decodeURI(p.split(/[?#]/)[0]); } catch { clean = p.split(/[?#]/)[0]; }
  const local = path.join(DIST, clean);
  if (clean.endsWith('/')) return fs.existsSync(path.join(local, 'index.html'));
  if (fs.existsSync(local) && fs.statSync(local).isFile()) return true;
  // A static host serves /a as a redirect to /a/ when a/index.html exists, and /a as a.html.
  return fs.existsSync(path.join(local, 'index.html')) || fs.existsSync(local + '.html');
};

const pages = files.filter((f) => f.endsWith('.html') && rel(f) !== '404.html');
const indexable = [];
const rows = [];
const info = [];
const feedLinks = [];

for (const f of pages) {
  const where = urlOf(f);
  const html = fs.readFileSync(f, 'utf8');
  const robots = metaBy(html, 'name', 'robots').map((t) => (attr(t, 'content') || '').toLowerCase()).join(',');
  const noindex = /noindex/.test(robots);
  const refresh = metaBy(html, 'http-equiv', 'refresh').length > 0;

  // Links and assets, on every page.
  for (const t of [...tags(html, 'a'), ...tags(html, 'link')]) {
    const h = attr(t, 'href');
    if (h && h.startsWith('/') && !h.startsWith('//') && !resolves(decode(h))) err(where, `broken internal link ${h}`);
  }
  for (const t of [...tags(html, 'img'), ...tags(html, 'script'), ...tags(html, 'source'), ...tags(html, 'video'), ...tags(html, 'audio')]) {
    const s = attr(t, 'src');
    if (s && s.startsWith('/') && !s.startsWith('//') && !resolves(decode(s))) err(where, `missing asset ${s}`);
    const set = attr(t, 'srcset');
    if (set) for (const part of decode(set).split(',')) {
      const u = part.trim().split(/\s+/)[0];
      if (u && u.startsWith('/') && !u.startsWith('//') && !resolves(u)) err(where, `missing srcset asset ${u}`);
    }
  }
  for (const m of all(html, /url\((['"]?)(\/[^)'"]+)\1\)/g)) {
    if (!m[2].startsWith('//') && !resolves(decode(m[2]))) err(where, `missing asset in inline style ${m[2]}`);
  }

  for (const t of tags(html, 'link')) {
    if ((attr(t, 'rel') || '').toLowerCase() === 'alternate' && /^application\/(rss|atom)\+xml$|^application\/feed\+json$/i.test(attr(t, 'type') || '')) feedLinks.push(attr(t, 'href'));
  }

  const ld = all(html, /<script\b[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi);
  const ldTypes = [];
  for (const s of ld) {
    try {
      const data = JSON.parse(s[1]);
      for (const d of Array.isArray(data) ? data : [data]) {
        if (!d['@context']) err(where, 'JSON-LD without @context');
        const graph = d['@graph'] || [d];
        for (const g of graph) { if (!g['@type']) err(where, 'JSON-LD item without @type'); else ldTypes.push([].concat(g['@type']).join('+')); }
      }
    } catch { err(where, 'invalid JSON-LD'); }
  }

  if (noindex || refresh) {
    if (!noindex && refresh) warn(where, 'meta refresh forwarder without noindex');
    rows.push({ page: where, indexable: false, kb: +(Buffer.byteLength(html) / 1024).toFixed(1) });
    continue;
  }
  indexable.push(where);

  const titles = all(html, /<title[^>]*>([\s\S]*?)<\/title>/gi);
  if (titles.length !== 1 || !titles[0][1].trim()) err(where, `expected one non-empty <title>, found ${titles.length}`);
  else if (decode(titles[0][1]).trim().length < 20) warn(where, `title is ${decode(titles[0][1]).trim().length} characters (under 20 says little in search results)`);
  const desc = metaBy(html, 'name', 'description');
  if (desc.length !== 1 || !(attr(desc[0], 'content') || '').trim()) err(where, `expected one non-empty meta description, found ${desc.length}`);
  else {
    const n = decode(attr(desc[0], 'content') || '').trim().length;
    if (n && n < 70) warn(where, `meta description is ${n} characters (under 70 is too short to describe the page)`);
    if (n > 160) warn(where, `meta description is ${n} characters (over 160 is cut off in search results)`);
  }
  const htmlTag = tags(html, 'html')[0] || '';
  if (!attr(htmlTag, 'lang')) err(where, '<html> has no lang');

  const canon = tags(html, 'link').filter((t) => (attr(t, 'rel') || '').toLowerCase() === 'canonical').map((t) => attr(t, 'href'));
  const want = SITE + where;
  if (canon.length !== 1 || canon[0] !== want) err(where, `canonical should be ${want}, found ${canon.join(', ') || 'none'}`);

  for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) {
    if (metaBy(html, 'property', p).length !== 1) err(where, `expected one ${p}`);
  }
  const ogUrl = metaBy(html, 'property', 'og:url')[0];
  if (ogUrl && attr(ogUrl, 'content') !== want) err(where, `og:url should be ${want}`);
  const og = metaBy(html, 'property', 'og:image')[0];
  if (og) {
    const u = attr(og, 'content') || '';
    if (!/^https?:\/\//.test(u)) err(where, `og:image must be an absolute URL, found ${u}`);
    else if (u.startsWith(SITE + '/') && !resolves(new URL(u).pathname)) err(where, `og:image ${u} is not in dist`);
    const w = metaBy(html, 'property', 'og:image:width')[0];
    if (!w || attr(w, 'content') !== '1200') warn(where, 'og:image is not declared 1200 wide (1200x630 is the safe card)');
    if (!metaBy(html, 'property', 'og:image:alt').length) warn(where, 'no og:image:alt');
  }
  if (metaBy(html, 'name', 'twitter:card').length !== 1) err(where, 'expected one twitter:card');

  const h1 = all(html, /<h1[\s>]/gi).length;
  if (h1 !== 1) err(where, `expected one <h1>, found ${h1}`);
  const text = textOf(html);
  if (text.length < MIN_TEXT) err(where, `only ${text.length} characters of text without JavaScript (minimum ${MIN_TEXT})`);

  const h1Text = textOf((html.match(/<h1[\s>][\s\S]*?<\/h1>/i) || [''])[0]);
  const ogType = attr(metaBy(html, 'property', 'og:type')[0] || '', 'content') || '';
  info.push({ where, ldTypes, h1Text, ogType });

  rows.push({ page: where, indexable: true, kb: +(Buffer.byteLength(html) / 1024).toFixed(1), text: text.length, h1, jsonLd: ldTypes.join(' ') || '-' });
}

// ---------------------------------------------------------------- site-wide
const has = (n) => fs.existsSync(path.join(DIST, n));
if (!has('404.html')) err('site', 'no 404.html (a branded not-found page)');
if (!has('.nojekyll')) warn('site', 'no .nojekyll (harmless with an Actions deploy; needed if the branch is ever published by Pages\' Jekyll build)');
if (WANT_CNAME) {
  if (!has('CNAME')) err('site', 'no CNAME in dist (custom domain)');
  else if (fs.readFileSync(path.join(DIST, 'CNAME'), 'utf8').trim() !== new URL(SITE).host) err('site', `CNAME does not match ${new URL(SITE).host}`);
}

let sitemapFile = has('sitemap-index.xml') ? 'sitemap-index.xml' : has('sitemap.xml') ? 'sitemap.xml' : null;
if (!has('robots.txt')) err('robots', 'no robots.txt');
else {
  const r = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
  const groups = r.split(/\n(?=\s*user-agent:)/i);
  const star = groups.find((g) => /user-agent:\s*\*/i.test(g)) || '';
  if (/^\s*disallow:\s*\/\s*$/im.test(star) && !ALLOW_CLOSED) err('robots', 'robots.txt disallows the whole site for every crawler (pass --allow-closed if that is intended)');
  const sm = [...r.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  if (!sm.length) err('robots', 'robots.txt names no Sitemap');
  for (const u of sm) {
    if (!u.startsWith(SITE + '/')) err('robots', `Sitemap ${u} is not on ${SITE}`);
    else if (!resolves(new URL(u).pathname)) err('robots', `Sitemap ${u} is not in dist`);
  }
}

if (!sitemapFile) err('sitemap', 'no sitemap-index.xml or sitemap.xml');
else {
  const read = (n) => fs.readFileSync(path.join(DIST, n), 'utf8');
  const locsIn = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decode(m[1]));
  let locs = [];
  const lastmods = [];
  const urlEntries = (xml) => [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1].match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1]);
  const top = read(sitemapFile);
  if (/<sitemapindex/.test(top)) {
    for (const u of locsIn(top)) {
      if (!u.startsWith(SITE + '/')) { err('sitemap', `child sitemap ${u} is not on ${SITE}`); continue; }
      const p = new URL(u).pathname.replace(/^\//, '');
      if (!has(p)) err('sitemap', `child sitemap ${u} is not in dist`);
      else { locs.push(...locsIn(read(p))); lastmods.push(...urlEntries(read(p))); }
    }
  } else { locs = locsIn(top); lastmods.push(...urlEntries(top)); }
  const want = new Set(indexable.map((p) => SITE + p));
  for (const l of locs) if (!want.has(l)) err('sitemap', `lists ${l}, which is not an indexable page in dist`);
  for (const w of want) if (!locs.includes(w)) err('sitemap', `misses ${w}`);

  // <lastmod> (warnings): honest page dates help crawlers decide what to fetch again.
  const dated = lastmods.filter(Boolean);
  if (locs.length && !dated.length) warn('sitemap', 'no <lastmod> on any URL (add each page\'s last-changed date, from frontmatter or git)');
  else if (dated.length < locs.length) warn('sitemap', `${locs.length - dated.length} of ${locs.length} URLs have no <lastmod>`);
  for (const d of dated) if (Number.isNaN(Date.parse(d))) { warn('sitemap', `<lastmod> ${d} is not a W3C date`); break; }
  if (dated.length > 2 && new Set(dated.map((d) => d.slice(0, 10))).size === 1) warn('sitemap', `every URL has the same <lastmod> (${dated[0].slice(0, 10)}): a build date or a shallow git clone, not page dates`);
}

// ---------------------------------------------------------------- feed and people (warnings)
const POST_URL = /^\/(blog|journal|news|posts|articles|notes|stories|updates)\/[^/]+\/$/;
const posts = info.filter((i) => POST_URL.test(i.where) || i.ldTypes.some((t) => /Article|BlogPosting|NewsArticle/.test(t)) || i.ogType === 'article');
const feedFiles = ['feed.xml', 'rss.xml', 'atom.xml', 'index.xml', 'feed.json', 'feed/index.xml'].filter(has);
if (posts.length >= 2 && !feedLinks.length && !feedFiles.length) warn('feed', `${posts.length} posts but no RSS or Atom feed (readers and agents follow blogs through one)`);
else if (feedFiles.length && !feedLinks.length) warn('feed', `${feedFiles.join(', ')} exists but no page links it with <link rel="alternate" type="application/rss+xml">`);
const TEAM_URL = /^\/(team|our-team|the-team|people|our-people|staff|founders|leadership|authors|contributors|about-us\/team)\/$/;
for (const i of info) {
  const teamish = TEAM_URL.test(i.where) || /\b(our team|the team|meet the team|our people|founders)\b/i.test(i.h1Text) || /^team$/i.test(i.h1Text);
  if (teamish && !i.ldTypes.some((t) => /\bPerson\b/.test(t))) warn(i.where, 'suggestion: a team page, but no Person JSON-LD (optional; see the website-seo skill)');
}

if (has('llms.txt')) {
  const t = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8');
  if (!/^# \S/m.test(t)) warn('llms.txt', 'does not start with a "# Title" line (llmstxt.org format)');
  for (const m of t.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
    if (m[1].startsWith(SITE + '/') && !resolves(new URL(m[1]).pathname)) err('llms.txt', `link ${m[1]} is not in dist`);
  }
}

console.table(rows);
for (const w of warnings) console.log('warning ' + w);
for (const e of errors) console.log('ERROR   ' + e);
console.log(`${indexable.length} indexable and ${pages.length - indexable.length} other pages checked against ${SITE}: ${errors.length} errors, ${warnings.length} warnings`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ site: SITE, rows, errors, warnings }, null, 2));
if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [`### Built site check: ${errors.length} errors, ${warnings.length} warnings`, '',
    `${indexable.length} indexable pages, ${pages.length - indexable.length} others, checked against ${SITE}.`, '',
    ...errors.map((e) => `- ❌ ${e}`), ...warnings.map((w) => `- ⚠️ ${w}`)].join('\n');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
}
process.exit(errors.length ? 1 : 0);
