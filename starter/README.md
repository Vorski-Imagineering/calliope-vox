# calliope-vox Astro starter

A static site that every reader can read from its first response: people, search engines,
and agents that do not run JavaScript. Part of [calliope-vox](https://github.com/Vorski-Imagineering/calliope-vox).

- Astro, static output, strict TypeScript, `trailingSlash: 'always'`, one folder per page
  (`/about/` is `about/index.html`). No Tailwind, no UI framework.
- **Brand from one file.** `brand/tokens.json` follows the
  [brand contract](https://github.com/Vorski-Imagineering/calliope-vox/blob/main/docs/brand-contract.md)
  (DTCG 2025.10). `npm run tokens` (run by `dev` and `build`) turns it into CSS custom properties
  in `src/styles/tokens.css`: `--c-<role>`, `--f-<family>`, `--s-<style>-size|weight|tracking|leading|family`,
  `--space-*`, `--radius-*`, `--container-*`. The same names the calliope-vox PDF reports use.
  `src/styles/global.css` uses only these variables.
- **One head.** `src/components/Head.astro`: title, description, self canonical, Open Graph and
  Twitter tags with a 1200×630 card, JSON-LD. Pages never write head tags.
- **JSON-LD helpers** in `src/lib/structured-data.ts`: `organization()`, `website()` (on the home
  page by default), `event()`, `article()`.
- **Routes** in `src/lib/routes.ts`: one entry per page; nav, footer, head and `llms.txt` derive
  from it, and `href('about')` is type-checked.
- `sitemap-index.xml` (`@astrojs/sitemap`), `robots.txt` (allow all by default, from
  `site.config.ts`), optional `llms.txt` (delete `src/pages/llms.txt.ts` to drop it), branded
  `404.html`, `.nojekyll`.
- **Moved pages**: `redirects` in `astro.config.mjs` (noindex meta-refresh pages, kept out of the
  sitemap). **Old hash links** (`/#key`): `hashForward` in `site.config.ts`.
- **CI**: `.github/workflows/quality.yml` (pull requests) and `deploy.yml` (push to `main`) call
  the shared workflows in calliope-vox; no pipeline logic lives here.

## Start a site

```bash
npm create astro@latest -- --template Vorski-Imagineering/calliope-vox/starter my-site
cd my-site
npm install
npm run dev
```

If `npm create astro` is unavailable, copy the folder with `npx giget@latest gh:Vorski-Imagineering/calliope-vox/starter my-site`.

Then:

1. `src/site.config.ts`: the site's URL, name, one-sentence description, language, organisation.
2. `brand/tokens.json`: replace with the brand's own (the `brand-kit` skill makes or checks one;
   `python3 tools/tokens.py check brand/tokens.json` from the calliope-vox plugin). Put the logo
   and favicon in `public/` and point `site.config.ts` at them; self-host fonts under
   `public/fonts/` and link their stylesheet in `Base.astro`'s head slot.
3. `src/lib/routes.ts` and `src/pages/`: one entry and one file per page.
4. `public/og/default.png`: a 1200×630 share card for the brand.
5. `.github/workflows/*.yml`: set `site:` to the production origin. For a custom domain, add
   `public/CNAME` and `cname: true`.
6. GitHub: Settings > Pages > Source: GitHub Actions.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | tokens, then the dev server on localhost:4321 |
| `npm run build` | tokens, then the static site in `dist/` |
| `npm run check` | tokens, then `astro check` (types and templates) |
| `npm run check:site` | the shared built-site check CI runs, on `dist/` (after `build`) |
| `npm run preview` | serve `dist/` locally |

`SITE_URL=https://staging.example.org npm run build` builds for another origin; the shared
workflows set `SITE_URL` from their `site` input.

## Rules that keep it readable

- Content is in the HTML. A script may add effects; to hide something until a script reveals it,
  style it under `.js` (set on `<html>` before paint), so it stays visible without scripts.
- Navigation is `<a href>`, never a `<button>` with a click handler.
- One `<h1>` per page.
- No colour values or font names outside `brand/tokens.json`.
- No query strings in CSS `@import`.
