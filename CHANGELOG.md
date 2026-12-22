# Changelog

## Tags and how a site moves

| Tag | Meaning |
|---|---|
| `v1.1.0` | one exact release, never moved |
| `v1.1` | the latest `1.1.x`; moved by hand on a fix release (`git tag -fa v1.1 -m ... && git push -f origin v1.1`) |
| `v1`, `v1.0.0` | release 1.0.0, **frozen**: v1.1 did not move it, so sites that have not updated build and check exactly as before |

A site updates by changing the tag in its two caller workflows (and `tools-ref`, if it sets one).
`tools-ref` must equal the tag the workflow is called at: a reusable workflow cannot see its own ref
(`research/reusable-workflow-own-ref--2026-12-19.md`).

```bash
sed -i.bak 's#\(astro-quality\.yml\|astro-deploy\.yml\)@v1\b#\1@v1.1#' .github/workflows/*.yml && rm .github/workflows/*.bak
git diff --stat   # only the two caller lines (and tools-ref, if the site sets it) change
```

## 1.1.0 (2026-12-22)

Added, all in the shared checker, the reusable workflows and the starter. Nothing here is required
of an existing site; a site that bumps to `@v1.1` gets only new **warnings**, never new errors.

- **RSS feed.** `@astrojs/rss`, RSS 2.0 at `/feed.xml`. On automatically for a site with
  `src/content/blog` or `src/content/journal` posts, off otherwise (`site.feed.enabled`: `'auto'`,
  `true`, `false`; `site.feed.collection` for a collection elsewhere). Every head links it with
  `rel="alternate"`.
- **`<lastmod>` in the sitemap.** From each page's frontmatter (`updated`, else `date`), else the last
  git commit touching its source file (`starter/scripts/lastmod.mjs`, wired in `astro.config.mjs`).
  A page with no date gets none. The reusable workflows now check out full git history
  (`fetch-depth: 0`); a shallow clone gives no git dates.
- **`<Person>` component and `person()`**, optional, not used by default: JSON-LD for a team member,
  `worksFor` the site's Organization `@id`.
- **`/llms-full.txt`**, the posts' full text, behind `llmsFull: true` in `site.config.ts`. Off by
  default; never a requirement and never a checker rule.
- **Checker warnings** (never errors): meta description under 70 or over 160 characters; title under 20
  characters; no `<lastmod>` (or one date on every URL); a blog with two or more posts and no feed (or a
  feed no page links); a team page with no Person markup (suggestion).
- `starter/examples/journal` and `starter/examples/team`; `tests/starter-features.sh` builds the
  starter with and without them and plants a fault for each warning (run by the Starter workflow).
- Workflow `tools-ref` default, the starter's callers and `npm run check:site` now point at `v1.1`.

## 1.0.0 (2026-12-19)

Web foundation: reusable `astro-quality` and `astro-deploy` workflows, the built-site checker, the
Astro starter, the `website-migrate` and `website-seo` skills.
