# Starter examples

Optional pieces, off by default. Each folder mirrors `src/`: copy it over the starter's `src/`
to switch the piece on. The repository's own CI does exactly that and builds the result
(`tests/starter-features.sh`), so they stay working.

| Folder | What it adds | What changes in the build |
|---|---|---|
| `journal/` | a `journal` content collection with two posts, a journal index and post pages with `BlogPosting` JSON-LD | `/feed.xml` appears (RSS 2.0) and every page's head gets `<link rel="alternate" type="application/rss+xml">`; the sitemap gets `<lastmod>` from each post's `updated` / `date` |
| `team/` | a team page with `<Person>` JSON-LD for each person, tied to the Organization | two `Person` items on `/team/` |

```bash
cp -R examples/journal/src/. src/      # the journal
cp -R examples/team/src/. src/         # the team page
```

Then replace the example text. Neither is in the nav: add a registry entry in `src/lib/routes.ts`
and use `<Base page="journal">` if you want that.

`/llms-full.txt` needs no example: set `llmsFull: true` in `src/site.config.ts` to build it from the
collection's posts. It is off by default and never required.
