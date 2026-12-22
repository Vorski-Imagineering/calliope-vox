---
name: website-migrate
description: Use when moving a live website (a client-rendered React or other SPA, hash-routed pages, a design-tool export, hand-written HTML) to the calliope-vox Astro stack on GitHub Pages, so every page is real HTML at its own address. Covers baseline capture, porting pages, visual and text parity checks, forwarding old URLs, the switch-over and rollback, with every pitfall the audax.earth pilot hit. Not for a brand-new site (start from the starter instead).
---

# website-migrate: move a live site to Astro without anyone noticing

Proven on audax.earth (December 2026): a hash-routed React SPA became 16 static pages, visually
identical (32/32 screenshots same text and height, at most 0.073 % of pixels different), with
Lighthouse mobile on the home page going from 89 to 100. The site stayed live throughout.

The principle: **the old site keeps serving until the new one has been shown to match it**, and
the switch is one setting you can flip back.

Shared pieces you use (all in the calliope-vox plugin and repository):

| What | Where |
|---|---|
| Starter (config, head, routes, JSON-LD, sitemap, robots, llms.txt, 404, forwarding) | `starter/` in Vorski-Imagineering/calliope-vox |
| Built-site check (one h1, canonical, share tags, links, sitemap, robots) | `${CLAUDE_PLUGIN_ROOT}/tools/check-site.mjs` |
| Page capture (screenshots, text, DOM, raw HTML) | `${CLAUDE_PLUGIN_ROOT}/tools/capture-pages.mjs` |
| Parity compare (pixels, height, text) | `${CLAUDE_PLUGIN_ROOT}/tools/compare-captures.mjs` |
| CI | reusable `astro-quality.yml` and `astro-deploy.yml` |
| Head and discovery rules | the **website-seo** skill |

## 0. Scope before you start

- List every page the old site has: its route table, sitemap, nav, and the live site's links.
  Write `pages.json`, the URL map: `{ "camp": { "old": "/#camp", "new": "/camp/" } }`. Every old
  address gets a new one or an explicit decision to retire it.
- Note what is stateful (live fetches, canvases, forms, interactive diagrams). Those are the
  expensive pages; everything else is mechanical.
- Where the old site is published from: Pages "deploy from a branch" (root or `/docs`), Pages via
  Actions, or another host. You need it for the switch and the rollback.
- Brand: if the repository has no `brand/tokens.json`, make one with the **brand-kit** skill. During
  a migration you may keep the old global CSS as is (below); new code reads tokens.

## 1. Baseline (before touching anything)

```bash
npm i -D playwright pixelmatch pngjs        # in the site repo; uses the installed Chrome
node ${CLAUDE_PLUGIN_ROOT}/tools/capture-pages.mjs --pages pages.json --side old \
  --base https://example.org --out docs/baseline
```

Also record a Lighthouse run of the heaviest pages (mobile and desktop) and keep the raw HTML the
capture saved: it is the "before" for what crawlers saw. Commit `docs/baseline/summary.json`;
git-ignore the screenshots.

## 2. Scaffold beside the old site

Astro lives in the same repository, at the root, **beside** the old files, so merging the branch
changes nothing visitors see while Pages still publishes the old site.

1. Copy from `starter/`: `astro.config.mjs`, `tsconfig.json`, `package.json` scripts and
   dependencies, `scripts/`, `src/` (layout, `Head.astro`, `HashForward.astro`, `lib/`), `public/.nojekyll`.
2. `tsconfig.json`: `include` only `src/`, so the old `.jsx`/`.js` files are not type-checked.
3. **Add `.nojekyll` at the repository root in the same PR as the Astro sources.** If Pages builds
   the branch with Jekyll, the `.astro` files' `---` front matter breaks that build. The live site
   survives (Pages keeps its last good copy) but your rollback route is broken. audax.earth hit
   exactly this (fixed in its PR #20).
4. `public/CNAME` with the custom domain, so it reaches `dist/`.
5. Old global CSS: import it once in the layout's frontmatter (`import '../../site.css'`). Vite
   bundles, minifies and fingerprints it, so `?v=N` cache-busting goes away.
6. **CSS `@import` with a query string** (`@import url('tokens.css?v=326')`): Vite leaves it as a
   runtime import of a file that is not in `dist/`, and every variable goes undefined. Remove the
   query. If the old site must stay byte-identical until the switch, a 10-line Vite `transform`
   plugin in `astro.config.mjs` can drop it at build time (audax.earth did).
7. **Shared assets.** If the old site serves `assets/` from the root, do not move it yet: a small
   `sync-assets` script copies it into `public/assets/` (git-ignored) before `dev` and `build`, and
   skips source files that must not ship (audax.earth skipped Midjourney PNGs beside their WebP
   copies). After the switch, move `assets/` into `public/` and delete the script.
8. Put the port's own CSS in a shim file loaded after the global CSS, so the old CSS stays untouched.

## 3. Port the pages

One page first (the hardest one with a canvas or animation), measured against the baseline, then
the rest, in parallel if large: brief once, one agent per page group in its own git worktree and
branch, disjoint files, the lead merges. Shared files (layout, routes, shims, config) belong to the
lead alone.

Mechanical conversion (JSX to `.astro`): `className` to `class`, `dangerouslySetInnerHTML` to
`set:html`, `.map()` unchanged, `key` props dropped, one component per file
(`src/components/<page>/`). Data-heavy pages: convert the data with a script, never retype.

Rules that held across all 16 pages:

- **Same markup and class names**; global CSS untouched; differences go in the shim.
- **Buttons that navigate become links.** `<button onClick={nav}>` to `<a href>`: crawlable,
  middle-clickable, working without JavaScript. Grep for `<button` with navigation handlers first.
  Three visual differences follow, each to undo per class in the shim:
  1. the base `a` rule (underline, hover colour) now applies;
  2. a button has `line-height: normal`, a link inherits the body's (1.6): audax.earth's nav grew 4 px and shifted every page;
  3. a button keeps the browser's default `1px 6px` padding where the class sets only one side.
  Also: `<button>` does not inherit `font-family`, a link does. Decide whether the old (accidental)
  font was intended.
- `onNav('key')` and `#key` links to `href('key')`; `window.open` to `<a target="_blank" rel="noopener">`.
- **Inline style numbers need units.** React turns `maxWidth: 880` into `880px`; Astro does not.
  Write style strings: `style="max-width:880px"`.
- **One `<h1>` per page.** Extra `<h1>`s become `<h2>` with a class that sets every property where
  h1 and h2 differ, so nothing moves.
- **Effect-only code is a plain `<script>`, not a React island.** A canvas that only draws: move the
  `useEffect` body into `src/scripts/x.ts` and import it from a `<script>` in the component. No
  React runtime shipped.
- **Start animations and canvases on idle**: `requestIdleCallback(start, { timeout: 2500 })`
  (with a `setTimeout` fallback). Starting at once costs Total Blocking Time under Lighthouse's
  CPU throttling (audax.earth home: TBT 280 ms, back to 30 ms with idle start). Respect
  `prefers-reduced-motion` and pause off-screen (IntersectionObserver).
- **React islands only where state changes markup** (a live fetch, a stateful canvas UI):
  `client:load` or `client:visible`. A page built from React components with no state of its own
  can be **rendered by React at build time with no client directive**: zero React in the browser.
- **Hydration safety**: no `window`, `document`, `matchMedia` or `Math.random` in render or
  `useState` initialisers; seeded randomness in `useMemo`; browser-only work in effects.
- Grep for code that stringifies functions (`'' + fn`, worker blobs) before bundling: minifiers rename.
- **No-JS end states.** Content hidden until a script reveals it must show without scripts. Use the
  class switch the starter uses (`.js` on `<html>` set by an inline script before paint; hide only
  under `.js`). One rule set, no `<noscript>` duplication.
- **Icon libraries that swap `<i data-icon>` at runtime** (Lucide UMD, 0.5 MB): inline the SVG at
  build time (`lucide-static` in an `Icon.astro`) with the same classes.
- Hero images: preload the first, fade with CSS from first paint, never wait for hydration
  (audax.earth camp: LCP 17 s on first try, 1.2 s after).
- Reserve heights for typed or animated text so it does not shift layout (CLS).

## 4. Routes, head and discovery

- `src/lib/routes.ts`: the old route table, typed (`satisfies Record<string, Route>`), with
  `href(key)`. Nav, footer, head, sitemap and `llms.txt` derive from it.
- Head, JSON-LD, sitemap, robots, `llms.txt`, 404: as the starter does; rules in **website-seo**.
- **Sitemap dates.** Copy `scripts/lastmod.mjs` and the `serialize` hook from `astro.config.mjs` so every
  page gets a true `<lastmod>`. Port old blog posts as Markdown with a `date` (and `updated`) in their
  frontmatter: that is both the sitemap date and the feed date. A migrated page's git date starts at
  the migration commit, so for old pages that have a known date, put it in the frontmatter or the
  `overrides` argument of `makeLastmod`; never let the migration date stand for an old page.
- **Blog or journal?** Move the posts into `src/content/journal` (or `blog`) as in `starter/examples/journal`:
  the RSS feed at `/feed.xml` and its `rel="alternate"` link then appear on their own. Keep the old feed's
  address if it had one (readers subscribed to it): add it to `redirects`, or build the feed there.
- **Team or about page?** Optional: add `<Person>` JSON-LD for each person the page names
  (`starter/examples/team`). Only people and facts the page shows.
- **`llms-full.txt`** stays off unless someone asks for it (`llmsFull` in `site.config.ts`).
- Expect the checker's **warnings** (short or long descriptions and titles, no lastmod, no feed, no
  Person markup): they do not fail CI. Fix the cheap ones in the migration; list the rest.
- Fix facts the old head got wrong while you are there (audax.earth's camp said "six days"; the
  page said four).

## 5. Forward old URLs

GitHub Pages has no server redirects. In order of preference:

1. **Moved path** (`/old/` to `/new/`): Astro `redirects` in `astro.config.mjs`. Static output writes
   a page with meta refresh (delay 0, which Google treats as permanent), `noindex` and a canonical
   to the target; the sitemap leaves it out.
2. **Old hash routes** (`/#key`, `/#key/section`): the fragment never reaches the server. Set
   `hashForward` in `site.config.ts` (`{ camp: '/camp/' }`): an inline script first in the home
   page's head moves `/#camp/dates` to `/camp/#dates` before paint. Only listed keys move, so real
   in-page anchors stay. The 404 page sends `/missing/#camp` home to be forwarded.
3. **The old canonical home under another name** (audax.earth `/why/` is now `/`): a redirect as in 1,
   plus a script that keeps `#section`.
4. **Another host** (Canva, Webflow): list every address from the live sitemap; anything not mapped
   needs a redirect page or, behind Cloudflare, a redirect rule.

Test each forward in a real browser (fragments are invisible to curl).

## 6. Parity checks

```bash
npm run build && npx astro preview                       # Astro 7: a daemon; `npx astro preview stop` after
node ${CLAUDE_PLUGIN_ROOT}/tools/capture-pages.mjs --pages pages.json --side new --base http://localhost:4321 --out docs/compare/js
node ${CLAUDE_PLUGIN_ROOT}/tools/capture-pages.mjs --pages pages.json --side new --base http://localhost:4321 --out docs/compare/nojs --nojs
node ${CLAUDE_PLUGIN_ROOT}/tools/compare-captures.mjs docs/baseline docs/compare/js
node ${CLAUDE_PLUGIN_ROOT}/tools/compare-captures.mjs docs/baseline docs/compare/nojs
node ${CLAUDE_PLUGIN_ROOT}/tools/check-site.mjs --dist dist --site https://example.org --cname
npx astro check
```

Pass: every page **same visible text and same height** with JavaScript on; pixel differences under
about 0.1 % (sub-pixel text positions). With JavaScript off, the same text except what only a
script can produce (canvases, typed effects), each one listed. Lighthouse on the heavy pages no
worse than the baseline; explain any exception. Write the table into `docs/plans/<site>-verification.md`.

## 7. CI

Callers from `starter/.github/workflows/`: `quality.yml` on pull requests and `deploy.yml` on
push to `main`, both calling the calliope-vox reusable workflows with `site:` (and `cname: true`).
Use the current tag (`@v1.1`); the workflows check out the full git history, which `<lastmod>` needs.
Site-specific checks (an exact route list, no source images shipped) go in `extra-check`.

**Hold the deploy until the switch.** Add `if: vars.PAGES_FROM_ACTIONS == 'true'` to the deploy
job, so merging cannot switch the live site by accident.

## 8. Switch

After the owner's visual sign-off (show them the compare table and the new site on preview):

1. Merge. The deploy job skips (variable unset); the old branch build still publishes. Check that
   it **succeeded** (Actions tab: "pages build and deployment"); a failed legacy build means
   step 2.3 was missed.
2. `gh api -X PUT repos/<owner>/<repo>/pages -f build_type=workflow` (Pages source: GitHub Actions).
3. `gh variable set PAGES_FROM_ACTIONS --body true`, then `gh workflow run deploy.yml` and watch it.
4. Live checks: every page 200 with full HTML (`curl -s`), one `<h1>`, self canonical, right share
   card; `robots.txt`, sitemap, `llms.txt` 200; `/page` 301 to `/page/`; an unknown path returns
   the branded 404 **with status 404**; old repository files (`/dev.html`, `/README.html`) now 404;
   every forward in a browser; the capture and compare against the baseline on the live origin;
   Lighthouse mobile on the heavy pages.

## 9. Rollback

Pages source back to "Deploy from a branch", `main`, root (`gh api -X PUT repos/<o>/<r>/pages -f
build_type=legacy -f 'source[branch]=main' -f 'source[path]=/'`). The old files are still on the
branch and build, thanks to `.nojekyll`. If a deploy fails, do nothing: Pages keeps serving the last
good deployment.

## 10. After the switch (separate PR)

Delete the old SPA files, move shared assets into `public/` and drop the sync script, rewrite the
repository's CLAUDE.md for the Astro workflow, record lessons in the plan's notes.

## Report

What was migrated (pages, islands, client JS per page), the parity table, Lighthouse before and
after, every forward tested, what differs on purpose and who agreed, and the rollback command.
