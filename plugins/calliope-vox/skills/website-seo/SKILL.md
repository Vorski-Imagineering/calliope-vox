---
name: website-seo
description: Use when checking or fixing how a website reads to search engines, AI crawlers and agents that do not run JavaScript - raw HTML content, head tags (title, description, canonical, Open Graph, Twitter), JSON-LD (Organization, WebSite, Event, Article, Person), sitemap with lastmod, RSS feed for blogs, robots.txt policy for search and AI crawlers, llms.txt, 404 status. Runs the calliope-vox built-site check on a build or audits a live site with curl. Works on any static site; the Astro starter implements every rule.
---

# website-seo: a site every reader can read

The rule behind everything here: **a person, a search engine or an agent that makes one plain
request for a page must get the page's real content and the facts about it.** Most AI crawlers
do not run JavaScript; Google does, later and less reliably than it reads HTML.

Evidence (audax.earth `research/`, 2026-12-19; confirmed = read on the vendor's page):

- Google: links must be `<a href>`; do not use `#fragments` to load different content (every
  `/#page` is one URL to Google); dynamic rendering is "a workaround", prefer static or server
  rendering. *Confirmed* (developers.google.com JavaScript SEO basics, dynamic rendering).
- AI crawlers (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Meta, CCBot) did not execute
  JavaScript in Vercel's December 2024 measurement; Gemini (Googlebot) and Applebot render.
  *Confirmed but old*; no vendor documents it today. Assume raw HTML is all they see.
- Google needs no special file or markup for AI features: "You don't need to create new machine
  readable files, AI text files, markup, or Markdown". Structured data is optional for AI answers,
  still useful for rich results. *Confirmed* (Google AI optimisation guide).
- `llms.txt`: Google ignores it; Ahrefs' log study (137,210 domains, May 2026) found 97 % of
  llms.txt files got no requests at all, most fetches from SEO tools. *Confirmed* (ahrefs.com/blog/llmstxt-study).
  Cheap, harmless, optional.
- Separate Markdown pages for bots: Google's Mueller and Bing's Canel advise against (cloaking
  risk). *Reported*. Do not build them.
- FAQ rich results reportedly deprecated May 2026. *Reported*. Do not add FAQPage markup for it.

## 1. Check a build (CI does this on every pull request)

```bash
node ${CLAUDE_PLUGIN_ROOT}/tools/check-site.mjs --dist dist --site https://example.org [--cname] [--min-text 500]
```

It reads `dist/` as files, without a browser, and fails on:

| Per indexable page (no `noindex`) | Site |
|---|---|
| exactly one non-empty `<title>` and meta description | `robots.txt` present, not `Disallow: /` for `*`, names the sitemap on this origin |
| `<html lang>` | sitemap lists **exactly** the indexable pages (no forwarders, no 404, nothing missing) |
| one self canonical: absolute, this origin, slashed (`/about/`) | `404.html` present |
| `og:title`, `og:description`, `og:url` (= canonical), `og:image` absolute and present in dist; `twitter:card` | `CNAME` matching the host (with `--cname`) |
| exactly one `<h1>` | `llms.txt` links resolve (when present) |
| at least `--min-text` characters of text with scripts removed (default 250) | `.nojekyll` (warning) |
| JSON-LD parses, has `@context` and `@type` | |
| every root-relative link, script, image and `srcset` resolves to a file | |

Warnings (never fail the check; fix them when the page deserves it):

| Warning | Why |
|---|---|
| meta description under ~70 or over ~160 characters | too short to describe the page; cut off in results |
| title under ~20 characters | says little in search results |
| no `<lastmod>` in the sitemap, or one date on every URL | honest page dates help crawlers choose what to refetch; a single date is a build date or a shallow clone |
| two or more posts but no RSS/Atom feed, or a feed no page links | readers and agents follow blogs through feeds |
| a team page with no `Person` JSON-LD | suggestion only; see section 4 |
| share card not declared 1200 wide, no `og:image:alt` | sharing quality |

`llms.txt` and `llms-full.txt` are never a rule: the checker does not require either. A page with
`<meta name="robots" content="noindex">` or a meta refresh is a forwarder: only its links are checked.
In the starter: `npm run build && npm run check:site`.

## 2. Audit a live site (no build at hand)

```bash
curl -s https://example.org/about/ | grep -Eo '<(title|h1)[^>]*>|rel="canonical"[^>]*|og:(image|title)"[^>]*' 
curl -sI https://example.org/about                 # 301 to /about/ on GitHub Pages
curl -s -o /dev/null -w '%{http_code}\n' https://example.org/no-such-page/   # must be 404, not 200
curl -s https://example.org/robots.txt; curl -s https://example.org/sitemap-index.xml | head
curl -s https://example.org/ | perl -0pe 's/<script.*?<\/script>//gs; s/<[^>]+>/ /g; s/\s+/ /g' | wc -c   # text without scripts
```

An empty `<div id="root">` in the raw HTML means crawlers see nothing: that is a migration
(**website-migrate**), not a tag fix. For the rendered view, the Google Rich Results Test and
Search Console URL Inspection show what Googlebot renders.

## 3. The head (what `Head.astro` writes; write the same by hand elsewhere)

- `<title>`: the page's own subject first, the site name last; unique per page.
- Meta description: one or two sentences, 70–160 characters, true to the page.
- Feed: a blog or journal gets `<link rel="alternate" type="application/rss+xml" href="/feed.xml">` in every page's head (the starter does it when a collection exists).
- Canonical: absolute, self, the form the site serves (slashed directories). Forwarders point at
  their target and carry `noindex`.
- Open Graph: `og:type` (`website`, `article` for posts), `og:site_name`, `og:title`,
  `og:description`, `og:url`, `og:image` absolute, 1200×630 with `og:image:width`/`height` and
  `og:image:alt`, `og:locale`. Twitter: `summary_large_image`, title, description, image, alt.
- `<html lang>` per page (a Japanese page says `ja`); `hreflang` alternates for translated pages.
- Share cards are real 1200×630 JPEG or PNG files in the site, made from the brand (HTML rendered
  in headless Chrome works; it must be loaded from a `file://` page to reach local fonts).

## 4. JSON-LD

From `src/lib/structured-data.ts` in the starter: `organization()` and `website()` on the home page
only; `event()` on a page about one event; `article()` on posts and reports; `person()` (or the
`<Person>` component) on a team or about page, one per person the page names, each with
`worksFor` pointing at the Organization's `@id` so the graph is connected. Person markup is
optional and off by default: add it only for people the page shows, with the role and profile
links the page states. Rules:

- **Only facts the page states.** Dates, venue, organiser, price: from the page or the site config,
  never from elsewhere. Leave out what is undecided (audax.earth's camp offer has no price because
  the page says "TBC").
- One `@id` per entity (`https://site/#organization`) so pages can refer to it.
- `Event` needs ISO dates with offset, `eventStatus`, `eventAttendanceMode`, `location`; update
  `eventStatus` when plans change.
- Check with the Rich Results Test before relying on a rich result; no markup guarantees one.

## 5. Sitemap and robots.txt

- Sitemap: every indexable page, nothing else, absolute URLs on the production origin. Astro:
  `@astrojs/sitemap` (it leaves out `redirects` pages; filter other non-canonical pages).
- `<lastmod>` per URL, **only when true**: the page's frontmatter date (`updated`, else `date`), else the
  date of the last git commit that touched the page's source. The starter does this in
  `scripts/lastmod.mjs`. Needs full git history (`fetch-depth: 0` in CI; the shared workflows set it):
  a shallow clone dates every file with one commit. No date is better than a wrong one. Google
  uses `lastmod` only when it proves accurate; it ignores `priority` and `changefreq`.
- `robots.txt` at the origin root (it governs only that protocol, host and port), with a fully
  qualified `Sitemap:` line.
- **Policy: allow all by default** (decided for the calliope-vox sites: open by design, including
  AI training). The vendors treat each crawler separately, so a site can choose differently:
  - search and indexing: Googlebot, bingbot, OAI-SearchBot, Claude-SearchBot, PerplexityBot,
    Applebot, meta-webindexer;
  - user-triggered fetchers (may ignore robots.txt anyway): ChatGPT-User, Claude-User,
    Perplexity-User, meta-externalfetcher;
  - training opt-out tokens: GPTBot, ClaudeBot, Google-Extended, Applebot-Extended,
    meta-externalagent, CCBot.
  To refuse training only, add a `User-agent: <token>` / `Disallow: /` group per token. Browser
  agents (Atlas, Claude in Chrome, Comet) look like ordinary Chrome; robots.txt cannot reach them.
- `robots.txt` is a request, not access control. Staging copies: `robots: 'closed'` in the
  starter, plus a password or private host if it matters.
- Do not block by IP; verify bots by their published IP lists if you must.

## 6. Feed (blogs)

A site with a blog or journal publishes an RSS feed at `/feed.xml` (Astro: the official
`@astrojs/rss`, RSS 2.0) and links it from every head. The starter turns it on when
`src/content/blog` or `src/content/journal` has posts and leaves it off otherwise
(`site.feed.enabled`: `'auto'`, `true`, `false`). Items carry title, description, date and the
absolute post URL; a draft never appears. The checker warns about a blog with no feed.

## 7. llms.txt and llms-full.txt (optional)

A Markdown map of the site at `/llms.txt` (llmstxt.org): `# Name`, a `> summary`, then `## Group`
sections of `- [Title](absolute URL): description`. Generate it from the route registry so it
never drifts (the starter does); fail the build if a page is missing from it, if you list groups by
hand. Do not expect traffic from it. No per-page Markdown copies.

`/llms-full.txt` (the posts' full text in one file) is an **off-by-default switch** in the starter
(`llmsFull: true` in `site.config.ts`). Google ignores llms.txt-style files and the Ahrefs study above
found almost no reads, so it is a courtesy to agents that ask, never a requirement: the checker has no
rule about either file. Turn it on only when someone has a use for it.

## 8. 404 and status codes

A branded `404.html`. GitHub Pages serves it **with status 404** for unknown paths (confirmed live
on audax.earth); check yours with curl. A soft 404 (200 with "not found") is a defect.

## Report

The check's table (pages, text size, JSON-LD types), every error and how it was fixed, the
robots policy chosen and by whom, and what was checked live versus only in the build.
