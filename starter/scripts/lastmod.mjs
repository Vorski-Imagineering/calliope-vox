/* <lastmod> for the sitemap: each page's last-changed date, from the page's own source.
   Used by astro.config.mjs (sitemap `serialize`). Order of trust:

     1. frontmatter of the page's Markdown/MDX file: `updated`, `lastmod`, `modified`,
        then `date` / `pubDate` / `published`
     2. the date of the last git commit that touched the page's source file
     3. nothing: a page without a date gets no <lastmod> (a wrong date is worse than none)

   Which file is "the page's source" is worked out from its URL:
     /            src/pages/index.astro
     /about/      src/pages/about/index.astro, src/pages/about.astro, src/pages/about.md(x)
     /journal/x/  src/content/<collection>/x.md(x) (or x/index.md), else the dynamic page
                  src/pages/journal/[slug].astro and friends

   Git needs history: a shallow clone (actions/checkout's default depth of 1) dates every
   file with the same commit, so shallow clones give no git dates at all and the build says
   so. The shared workflows check out the full history for this reason. A page whose text
   lives in a shared component or data file is dated by its own file only; give such pages
   a frontmatter `updated` or a `lastmod` override. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const FM_KEYS = ['updated', 'lastmod', 'modified', 'date', 'pubDate', 'published'];

const git = (root, args) => {
  try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return ''; }
};

const toIso = (v) => {
  const d = new Date(String(v).trim().replace(/^['"]|['"]$/g, ''));
  return Number.isNaN(+d) ? undefined : d.toISOString();
};

/** Date from the YAML frontmatter of a Markdown/MDX file (scalar keys only, no YAML library). */
export function frontmatterDate(file) {
  const m = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return undefined;
  for (const k of FM_KEYS) {
    const line = m[1].match(new RegExp(`^${k}\\s*:\\s*(.+?)\\s*$`, 'm'));
    const iso = line && toIso(line[1]);
    if (iso) return iso;
  }
  return undefined;
}

const walk = (d) => !fs.existsSync(d) ? [] : fs.readdirSync(d, { withFileTypes: true })
  .flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

/** @param {string} root project root (the folder holding src/) */
export function makeLastmod(root, { overrides = {} } = {}) {
  const shallow = git(root, ['rev-parse', '--is-shallow-repository']) === 'true';
  const inRepo = git(root, ['rev-parse', '--is-inside-work-tree']) === 'true';
  if (shallow) console.warn('[lastmod] shallow git clone: git dates are skipped (use fetch-depth: 0); only frontmatter dates are used');
  else if (!inRepo) console.warn('[lastmod] not a git repository: only frontmatter dates are used');
  const gitDate = (file) => (inRepo && !shallow ? git(root, ['log', '-1', '--format=%cI', '--', file]) : '') || undefined;
  const content = walk(path.join(root, 'src/content')).filter((f) => /\.mdx?$/.test(f));

  /** The source file of a page URL path, or undefined. */
  const sourceOf = (p) => {
    const clean = p.replace(/^\/+|\/+$/g, '');
    const pages = path.join(root, 'src/pages');
    const tries = clean === ''
      ? ['index.astro', 'index.md', 'index.mdx']
      : [`${clean}/index.astro`, `${clean}.astro`, `${clean}/index.md`, `${clean}.md`, `${clean}.mdx`];
    for (const t of tries) if (fs.existsSync(path.join(pages, t))) return path.join(pages, t);
    const slug = clean.split('/').pop();
    const post = content.find((f) => {
      const r = path.relative(path.join(root, 'src/content'), f).replace(/\.mdx?$/, '').split(path.sep);
      return (r.slice(1).join('/') === slug) || (r.length > 2 && r.at(-1) === 'index' && r.at(-2) === slug);
    });
    if (post) return post;
    // A dynamic page ([slug].astro, [...slug].astro) under the URL's folder.
    const dir = path.join(pages, ...clean.split('/').slice(0, -1));
    const dyn = fs.existsSync(dir) && fs.readdirSync(dir).find((n) => /^\[.+\]\.astro$/.test(n));
    return dyn ? path.join(dir, dyn) : undefined;
  };

  /** ISO date for a URL path, or undefined. */
  return (p) => {
    if (overrides[p]) return toIso(overrides[p]);
    const file = sourceOf(p);
    if (!file) return undefined;
    return (/\.mdx?$/.test(file) && frontmatterDate(file)) || gitDate(file);
  };
}
