# calliope-vox

![Calliope, muse of eloquence, in profile against darkness, breathing out a ribbon of green light that unfolds into a page, a browser window, a pressed botanical leaf and a sacred-geometry seal](assets/cover.webp)

<sub>Image based on [Claudia](https://claudia.gallery/) by @anabology.</sub>

*One voice, sung by many houses, heard in every hall.*

---

## The myth

Before there were websites, there were Muses.

They were nine sisters, daughters of Zeus and of Mnemosyne, who is Memory itself. Each kept a different art. The eldest and wisest was **Calliope**, the beautiful voice. Poets called on her when they needed their words to carry: across a hall, across a sea, across the centuries. Kings called on her when they had to speak so that everyone, from the high table to the back of the crowd, heard the same thing. She carried a tablet and a stylus. Her gift was never loudness. It was *coherence*: a voice that stays itself, whoever listens and wherever it travels.

In time the world filled with houses, and every house wanted to be heard. Each one raised its own banner, painted its own colours and spoke in its own way. But a house that speaks a little differently in every room is soon not believed in any of them. Its banners fade into a dozen shades of almost-the-same green. Its heralds forget the words. Its letters arrive in a stranger's hand.

So the old heralds wrote down the **blazon**: a description of each house's arms so exact that any painter, in any country, in any century, could render them true. They did not need the original shield. They needed only the words.

**calliope-vox** is that tablet and that stylus.

It does not speak *for* any house. Each house keeps its own voice, its own colours, its own story. What Calliope keeps is the craft of carrying a voice: the forms, the measures and the tested ways of making a house sound like itself in every hall it enters. That includes the web, the printed page, the square of light on a phone, and the answer an agent gives when someone asks it who you are.

---

## The houses

The first houses to sing through calliope-vox:

| House | Hall |
|---|---|
| **Audax OS** | audax.earth |
| **The Gathering** | the-gathering.earth |
| **The Coherence Company** | coherence.tv |
| **EMET** | emet.audax.earth |

More will come. Each enters the same way: by writing down its blazon.

---

## The blazon: what each house keeps

Every house holds its identity in one shape, in its own repository. Calliope reads only this shape, and so she can sing for any house without learning it from scratch:

```text
brand/
├── README.md     the short rules of the house
├── tokens.json   its colours, type and measures
├── voice.md      who we are, how we sound, the words we use and refuse
├── logos/  icons/  imagery/
└── templates/    the forms only this house uses
```

The blazon belongs to the house. Calliope never copies one house's colours, words or secrets into another's hall.

---

## Calliope's gifts: what lives here

**Skills.** The crafts, written down so any agent can practise them. They ship as a Claude Code plugin.

- `brand-kit`: write or renew a house's blazon
- `brand-voice`: speak and write in the house's voice, channel by channel
- `public-review`: look at everything before it leaves the house, because the world remembers
- `website-migrate` and `website-seo`: raise a hall that people, search engines and agents can all read
- `report-pdf`: the house's voice on paper
- `social-post`, `canva-to-template`, `canva-images`, `remove-background`: the house's voice in small bright squares

**Tools.** The engines the skills turn, such as the scripts that render a branded PDF or an Instagram card from a house's blazon.

**Workflows.** Shared rites of building, checking and publishing. Each house calls them and chooses its own day to publish.

**The starter.** The first stones of a new hall: a site that is readable from its first response, with no script required.

**Later, the shared code.** Pieces proven in three houses become one versioned package, so a fix made once reaches every house that chooses to take it.

---

## The laws

1. **Each house keeps its own voice.** Calliope shares craft, never identity.
2. **Nothing is shared until it has been sung well in a real hall.** We extract what has been proven; we do not legislate in advance.
3. **Every hall is readable from the first word.** A person, a search engine or an agent with only a plain request must find the essential truth of the house in the page itself.
4. **One source for every fact.** A date, a colour or a sentence about who we are lives in one place and is sung from there.
5. **What is public is public forever.** Look before you publish.
6. **Each house decides when to speak.** Shared improvements are offered, never forced.

---

## How a house joins

1. Install the `calliope-vox` plugin in Claude Code from this repository's marketplace.
2. Write the house's blazon with `brand-kit`.
3. Bring its hall across with `website-migrate`, or raise a new one from the starter.
4. Call the shared workflows from the house's own repository.
5. Speak.

---

## How a site uses calliope-vox

A site's repository holds only its own content, brand and two short workflow files. Everything that
builds, checks and publishes it lives here, and reaches it four ways:

| What | How the site gets it | How updates reach it |
|---|---|---|
| **Skills** (`website-migrate`, `website-seo`, `brand-kit`, `report-pdf`) | `/plugin marketplace add Vorski-Imagineering/calliope-vox`, then `/plugin install calliope-vox@calliope-vox`, once per machine | plugin update; nothing changes in the site |
| **Workflows** (build, check, deploy) | two callers in `.github/workflows/` (below) | change the tag in the caller (`@v1` to `@v1.1`); a site pinned to a commit takes updates when it chooses; see [`CHANGELOG.md`](CHANGELOG.md) |
| **Starter** | `npm create astro@latest -- --template Vorski-Imagineering/calliope-vox/starter my-site` | none: a copy, which is why shared code moves into a package after the third site |
| **Brand** | the site's own `brand/tokens.json`, in the [brand contract](docs/brand-contract.md) shape | the brand's own repository |

### A new site

```bash
npm create astro@latest -- --template Vorski-Imagineering/calliope-vox/starter my-site
```

Then follow [`starter/README.md`](starter/README.md): set the URL and name in `src/site.config.ts`,
replace `brand/tokens.json`, add pages to `src/lib/routes.ts`, set `site:` in the two workflow files,
and turn on Pages with source "GitHub Actions". (If `npm create astro` is unavailable:
`npx giget@latest gh:Vorski-Imagineering/calliope-vox/starter my-site`.)

### An existing site

Use the `website-migrate` skill. It keeps the live site serving until the new one matches it, page
by page, and makes the switch one setting you can flip back.

### The workflow callers

```yaml
# .github/workflows/quality.yml: on every pull request
on: { pull_request: {}, workflow_dispatch: {} }
permissions: { contents: read }
jobs:
  quality:
    uses: Vorski-Imagineering/calliope-vox/.github/workflows/astro-quality.yml@v1.1
    with:
      site: https://example.org
```

```yaml
# .github/workflows/deploy.yml: on every push to main
on: { push: { branches: [main] }, workflow_dispatch: {} }
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: false }
jobs:
  deploy:
    uses: Vorski-Imagineering/calliope-vox/.github/workflows/astro-deploy.yml@v1.1
    with:
      site: https://example.org
```

| Input | Default | Meaning |
|---|---|---|
| `site` | required | production origin; the build gets it as `SITE_URL`, the check compares canonicals with it |
| `node-version` | `24` | Node.js version |
| `working-directory` | `.` | folder holding `package.json` |
| `build-command` | `npm run build` | builds into `dist/` |
| `dist` | `dist` | build output, relative to `working-directory` |
| `astro-check` (quality) / `check` (deploy) | `true` | run `astro check` / the built-site check |
| `min-text` | `250` | characters of text an indexable page needs without JavaScript |
| `cname` | `false` | require `CNAME` in the output, matching the host |
| `extra-check` | none | a site-specific command run after the shared check |
| `tools-ref` | `v1.1` | ref of this repository the checker comes from; keep it equal to the ref you call |

**What the check fails on** (`plugins/calliope-vox/tools/check-site.mjs`, also run locally with
`npm run check:site`): per page, anything but one `<h1>`, one title and description, a self
canonical, complete Open Graph and Twitter tags with the share image present, real text without
JavaScript, valid JSON-LD, and internal links and assets that resolve; for the site, a missing or
closed `robots.txt`, a sitemap that differs from the indexable pages, no `404.html`, and broken
`llms.txt` links. It also prints **warnings**, which never fail it: a meta description under about 70 or over
160 characters, a title under about 20, no `<lastmod>` in the sitemap, a blog with no feed, a team page
with no Person markup (a suggestion). `llms.txt` and `llms-full.txt` are never a rule. The deploy runs
the same check, so a broken build never replaces the live copy.

---

## What is here now

| Where | What |
|---|---|
| [`docs/brand-contract.md`](docs/brand-contract.md) | The brand contract: the standard `brand/` folder and the one token schema (DTCG 2025.10), with how audax.earth and the-gathering.earth convert to it |
| [`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json) | The marketplace (plugin `calliope-vox`) |
| [`plugins/calliope-vox/skills/`](plugins/calliope-vox/skills) | `brand-kit` (make or check a brand kit), `report-pdf` (branded A4 PDF from Markdown), `website-migrate` (move a live site to Astro with parity checks and rollback), `website-seo` (raw HTML, head, JSON-LD, sitemap, robots, llms.txt) |
| [`plugins/calliope-vox/tools/`](plugins/calliope-vox/tools) | `tokens.py` (check, fix and read any brand's tokens), `make_pdf.py` (Markdown to PDF), `check-site.mjs` (the built-site check), `capture-pages.mjs` and `compare-captures.mjs` (migration parity) |
| [`.github/workflows/`](.github/workflows) | `astro-quality.yml` and `astro-deploy.yml` (reusable), `starter.yml` (builds the starter through them on every change, and proves the checker fails on broken sites) |
| [`starter/`](starter) | The Astro starter: static, strict TypeScript, brand from `tokens.json`, shared head, JSON-LD helpers (incl. optional Person), sitemap with lastmod, RSS feed (automatic for a blog), robots, llms.txt (llms-full.txt optional), 404, hash-link forwarding; `examples/` for a journal and a team page |
| [`tests/`](tests) | `starter-features.sh`: builds the starter with and without the optional pieces and proves the feed, lastmod, Person markup and every checker warning |
| [`CHANGELOG.md`](CHANGELOG.md) | What each release changed, and how a site moves to it |
| [`examples/audax-earth/`](examples/audax-earth) | audax.earth's brand-kit report rendered by the shared tool, compared with the original |

Proven on audax.earth (December 2026): its CI calls the two reusable workflows.

---

## The order of the first songs

1. **audax.earth**: the first hall rebuilt, and the trial of every form.
2. **The extraction**: what worked there is written down here.
3. **the-gathering.earth**: a second house, in three languages, singing from the shared forms.
4. **coherence.tv**, then **emet.audax.earth**.

---

*Calliope was the mother of Orpheus, whose song moved stones and turned rivers. We ask less of her: that every house we tend be heard clearly, believed, and recognised as itself, by people and by the machines that now read alongside them.*
