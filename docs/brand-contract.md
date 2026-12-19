# The brand contract

**Status:** contract version 1, approved by Victor on 19 December 2026 (the six decisions in section 7 were all taken as proposed; the Gathering's source of truth is its live stylesheets). The tools in `plugins/calliope-vox/tools/` read exactly this schema.

Every brand repository stores its brand in one standard shape, and every shared tool reads only that shape. A tool never learns that a brand's forest green is called `forest-700`; it asks for the brand's `role.brand` colour. This page defines the shape, the one token schema, and how audax.earth and the-gathering.earth convert to it.

## 1. What was verified about the token format

The plan said "W3C design-tokens format, to confirm". Checked on 19 December 2026 against the primary sources:

| Claim | Source | Status |
|---|---|---|
| The Design Tokens Format Module **2025.10** is a *Final Community Group Report*, dated 28 October 2025. | <https://www.designtokens.org/TR/2025.10/format/> (read) | **Confirmed** |
| It is *not* a W3C Standard and is not on the W3C Standards Track; it is published under the W3C Community Final Specification Agreement. | Status section of the same page (read) | **Confirmed** |
| The Color and Resolver modules are published as 2025.10 final reports on the same date. | <https://www.w3.org/community/design-tokens/> (read) | **Confirmed** |
| The group's June 2026 post calls 2025.10 "the first stable version" and says Figma, Penpot, Sketch, Tokens Studio, Style Dictionary and Terrazzo support it. | Same W3C group page. The tool support is the group's own statement, not tested here | **Reported** |
| The editors' draft at `/tr/drafts/format/` (dated 8 September 2026) is a preview: "do not implement anything in this document". | <https://www.designtokens.org/tr/drafts/format/> (read) | **Confirmed** |

So: DTCG 2025.10 is a stable, vendor-neutral format with real tool support, but it is a community specification, not a W3C Recommendation. **Decision: adopt 2025.10 and nothing from the drafts.** Say "DTCG 2025.10" in the file, never "W3C standard".

What 2025.10 gives us (all read in the spec): a token is an object with `$value`, optional `$type`, `$description`, `$extensions`; groups nest freely; aliases are `{group.token}`; names cannot start with `$` or contain `{ } .`; file extension `.tokens` or `.tokens.json`, media type `application/design-tokens+json`. Types we use: `color` (an object `{colorSpace, components, alpha?, hex?}`, `hex` optional fallback), `dimension` (`{value, unit}` with unit **only** `px` or `rem`), `fontFamily` (string or array), `fontWeight` (1–1000 or a named weight), `duration` (`ms` or `s`), `cubicBezier` (4 numbers), `number`, and the composites `shadow` (single object or an array; fields `color offsetX offsetY blur spread inset?`), `gradient` (array of `{color, position 0–1}`) and `typography` (`fontFamily fontSize fontWeight letterSpacing lineHeight`).

The format's limits that shape this contract: no `em`, `pt`, `mm` or `%` units; no gradient angle or radial shape; typography `letterSpacing` must be a dimension (px or rem); no place for files, logos or art. Section 4 says how each is handled.

## 2. The folder shape

```text
brand/
├── README.md        the kit's index: where things are, and the short rules (human reading)
├── tokens.json      one DTCG 2025.10 file, the schema in section 3 (machine reading)
├── voice.md         who we are, how we sound, words we use and avoid
├── logos/           logo files, named <name>--on-light.<ext> and <name>--on-dark.<ext>
├── icons/           the icon set
├── imagery/         photos, illustrations, art
└── templates/       brand-specific layouts: Instagram, slides, report covers
```

Rules:

- `tokens.json` is the only file a shared tool must parse, and the one source of the brand's colours, fonts, logo and art. A brand may add `report.css` beside it for report layout devices only (no colour values, no font names); `make_pdf.py` enforces that (report-pdf skill). A website turns `tokens.json` into CSS variables with the same names (`starter/scripts/tokens-css.mjs`). `README.md` and `voice.md` are for people and for the assistant reading the repo.
- **Paths in `tokens.json` are relative to the folder holding `tokens.json`, and may climb out with `../` inside the same repository.** That lets a repository whose assets already live elsewhere (audax.earth keeps them in `assets/`) adopt the contract without moving a file. The folders above are the default home for new material, not a demand to relocate old.
- Logo file names follow the-gathering.earth's existing convention (`--on-light`, `--on-dark`), which audax.earth does not yet use.
- `tokens.json` can be **generated** from a repository's real source (audax.earth generates it from `colors_and_type.css`). If so it says so in `brand.$extensions.calliope-vox.generatedBy`, and nobody edits it by hand.
- `voice.md` is written by the imagineering plugin's `create-voice` and read by a later `brand-voice` skill (the plan's open decision; this contract takes the recommended answer, one `voice.md` per brand). It has no schema in this first piece.

## 3. The token schema

One file, DTCG 2025.10, with these top-level groups. **Required** groups and tokens are the ones shared tools may rely on; everything else is optional, and a tool must cope with its absence.

| Group | What it holds | Names | Required |
|---|---|---|---|
| `brand` | identity, logo files, font stylesheet, art map. **Holds no tokens**: only `$extensions` (section 4) | fixed | yes |
| `palette` | the brand's own colours and ramps | **free**, per brand (`palette.forest.700`, `palette.olive.600`) | yes, at least what `role` points to |
| `role` | the brand's colours by *job*: the names tools read | **fixed** (section 3.1) | yes |
| `font` | `font.family.*` (fontFamily), `font.weight.*` (fontWeight) | fixed keys, below | yes |
| `type` | `type.style.*` typography composites | fixed keys, below | yes |
| `space` | spacing scale, named by pixel value (`space.16`) | free | no |
| `radius` | named by pixel value (`radius.8`) plus `radius.pill` | free | no |
| `shadow` | `shadow.xs sm md lg`, optional `shadow.accent`, `shadow.inset` | fixed keys | no |
| `motion` | `motion.duration.*` (duration), `motion.ease.*` (cubicBezier) | free | no |
| `layout` | `layout.container.*` (dimension), `layout.gutter` | free | no |
| `gradient` | gradient stops | free | no |
| *any other group* | brand-specific, e.g. `shape.hexagon`, `edition.*` | free | no |

Why `palette` and `role` are separate: the brand names its colours as it likes (forest, lichen, olive, clay), and a shared tool must never see those names. `role` is a thin layer of aliases `{palette.forest.700}` with names that mean the same in every brand. This is the one idea the whole contract rests on.

### 3.1 Colour roles (fixed names)

Each role is defined by its **job**, not by what any brand already calls it. In particular the existing token files use `accent` and `highlight` for different jobs in the two brands, so those names are avoided.

| Role | Job | Required |
|---|---|---|
| `role.ground` | the page ground (paper, canvas) | yes |
| `role.ground-alt` | inset and alternate sections; absent means "same as ground" | no |
| `role.surface` | cards and panels; absent means white | no |
| `role.ground-deep` | the dark ground (covers, dark sections) | yes |
| `role.ink` | headings and strongest text on `ground` | yes |
| `role.ink-body` | body text on `ground` | yes |
| `role.ink-muted` | captions, footers, small labels | yes |
| `role.ink-on-deep` | text on `ground-deep`; absent means white | no |
| `role.rule` | hairlines and table rules | yes |
| `role.brand` | the colour that *is* the brand: links of emphasis, the italic accent, key shapes | yes |
| `role.brand-on-deep` | the brand colour when it sits on `ground-deep`; absent means `brand` | no |
| `role.cta` | the single loud action colour (sign-up, tickets), used sparingly | yes |
| `role.cta-ink` | text on `cta`; absent means white | no |
| `role.highlight` | the rare secondary highlight; absent means none | no |
| `role.link` | link text on `ground` | yes |
| `role.success` `warning` `danger` `info` | status colours | no |

Every role value is an alias to `palette` (preferred) or a colour literal. A colour literal is always `{"colorSpace": "srgb", "components": [r, g, b], "alpha"?: n, "hex": "#RRGGBB"}`.

**Contract addition to DTCG:** `hex` is optional in the spec but **required here**, uppercase, six digits. It is the value tools read; `components` is derived from it and `alpha` carries any transparency. A `tokens.py check` command will fill or verify `components`, so nobody types decimals by hand.

### 3.2 Fonts and type (fixed keys)

```text
font.family.display   required   titles, big numbers, pull quotes
font.family.body      required   running text
font.family.mono      required   code, eyebrows, metadata
font.family.ui        optional   buttons, labels (the-gathering.earth uses a fourth family); absent means body
font.weight.light | regular | medium | semibold | bold      optional, numeric
type.style.display  h1  h2  h3  body  small  overline       required
type.style.h4  h5  body-lg  caption  intro                  optional
```

`font.family.*` values are arrays (the full fallback stack) so `display` carries the same stack a stylesheet would. A `type.style.*` token is a `typography` composite with `fontFamily`, `fontSize`, `fontWeight`, `letterSpacing` and `lineHeight` as aliases or literals. The stylesheet that loads the font files is named in `brand` (section 4); a tool never guesses file names.

### 3.3 Optional groups, in one rule

Where a brand has a scale, the contract keeps the brand's values and fixes only the **naming**: spacing and radius by pixel value, shadow by size. A tool that needs a space step asks for the nearest one that exists, never for a name.

## 4. What does not fit DTCG: the `brand` group

DTCG has nowhere for files, logos or art. One group, `brand`, holds no tokens and carries one `$extensions` entry keyed `calliope-vox` (the spec requires a vendor-specific key):

```json
"brand": {
  "$description": "Identity and asset manifest. Holds no tokens.",
  "$extensions": { "calliope-vox": {
    "contract": "1",
    "name": "Audax OS",
    "wordmark": "AUDAX OS",
    "domain": "audax.earth",
    "lang": "en",
    "generatedBy": "tools/brand_tokens.py",
    "logos": {
      "primary": { "onLight": "../assets/audax-os-logo-512.png", "onDark": "../assets/audax-os-logo-white-512.png" },
      "minSize": { "screen": "32px", "print": "10mm" }
    },
    "fonts": { "stylesheet": "../assets/fonts/fonts.css", "licence": "SIL Open Font License" },
    "art": {
      "ground": "#ECEEED",
      "blend": "multiply",
      "defaults": { "cover": "crest", "chapter": "crest", "wash": "wave", "aside": "orbHalf" },
      "items": { "crest": "../assets/backgrounds/....webp" }
    }
  } }
}
```

| Field | Required | Meaning |
|---|---|---|
| `contract` | yes | the contract version this file follows (`"1"`). A tool refuses a version it does not know |
| `name`, `wordmark`, `domain`, `lang` | yes | what a footer or cover prints |
| `logos.primary.onLight` / `onDark` | yes | the logo for light and dark grounds |
| `logos.minSize` | no | smallest legal size, screen and print |
| `fonts.stylesheet` | yes if the brand ships its fonts | a CSS file of `@font-face` rules; tools link it as is |
| `art.items` | no | named images for covers and bands; `art.ground` and `art.blend` say how they sit on the page |
| `art.defaults` | no | which art key a report uses when none is named: `cover`, `chapter`, `wash`, `aside` (else the first item) |
| `generatedBy` | no | the command that writes this file; present means "do not edit by hand" |

Other conversions forced by the format:

- **Tracking in em.** DTCG has no `em`. A `typography.letterSpacing` is stored as a pixel dimension computed for that style (`-0.022em` at 52 px is `-1.144px`). The `em` value is recoverable by dividing by the size. This is lossy in spirit but exact for every style in use.
- **Gradients.** DTCG gradients hold colour stops and positions only. Angle and radial shape are not representable, so a `gradient.*` token keeps its stops and carries the CSS string in its own `$extensions.calliope-vox.css`. Gradients are optional; no shared tool needs one yet.
- **Print units.** `mm` and `pt` do not exist in the format. Tools convert from `px` at 96 per inch; `logos.minSize.print` is a string because it is a rule for people, not a number tools compute with.

## 5. How the existing files convert

### 5.1 audax.earth (`brand/tokens.json`, generated from `colors_and_type.css`)

audax.earth's file is a clean, flat map of CSS custom properties. Colours are plain `#hex` strings; its structure is brand-specific (`forest`, `lichen`, `ember`, `ink`, `surface`). It converts almost mechanically.

| audax.earth field | Contract field | Notes |
|---|---|---|
| `color.forest.forest-900 … forest-050` | `palette.forest.900 … 050` | the repeated prefix is dropped; 10 steps |
| `color.lichen.*`, `ember.*`, `ink.*` | `palette.lichen.*`, `palette.ember.*`, `palette.ink.*` | 6, 3 and 10 steps |
| `color.surface.surface-white` / `surface-card` | `palette.surface.white` / `card` | |
| `color.surface.surface-parchment` | `palette.surface.parchment` → `role.ground` | |
| `color.surface.surface-paper` | `palette.surface.paper` → `role.ground-alt` | |
| `color.forest.forest-900` | `role.ground-deep` | |
| `ink-900` / `ink-700` / `ink-500` / `ink-200` | `role.ink` / `ink-body` / `ink-muted` / `rule` | |
| `forest-700` (the semantic `accent`) | `role.brand`, `role.link` | the same colour does both jobs |
| `ember-500` | `role.cta` | "the sign-up button and nothing else" |
| `lichen-500` (the semantic `highlight`) | `role.highlight` | |
| `color.semantic.success/warning/danger` | `role.success/warning/danger` | `info` is `var(--forest-500)`: becomes an alias |
| `font.family.display/body/mono` (name only) | `font.family.display/body/mono` | **gap**: the stack is in `font.stack.*`; merge the two into one array each |
| `font.weight.w-thin … w-bold` | `font.weight.*` | numbers; `thin` (200) has no fixed key, kept as a free key |
| `font.size.t-*` (11 px sizes) | `type.style.*` `fontSize` | **gap**: see below |
| `font.lineHeight.lh-*`, `font.tracking.*` | inside `type.style.*` | **gap**: see below |
| `font.files` (a sentence) | `brand…fonts.stylesheet` | points at `assets/fonts/fonts.css`, the file `make_pdf.py` already links |
| `space.space-N` (15 steps, index names) | `space.<px>` | index names collide with the-gathering's (audax `space-5` = 20 px, gathering `--space-5` = 24 px), so the contract names by value |
| `radius.radius-0…5`, `radius-pill` | `radius.4 … 24`, `radius.pill` | |
| `shadow.shadow-1…4` | `shadow.xs sm md lg` | two-layer CSS strings become arrays of shadow objects (the spec allows arrays); `rgba` becomes colour + alpha |
| `shadow.shadow-forest`, `shadow-inset` | `shadow.accent`, `shadow.inset` | `inset` is a field of the shadow object |
| `motion.ease-*`, `dur-1…5` | `motion.ease.*` (cubicBezier), `motion.duration.*` (ms) | |
| `layout.container-*`, `gutter` | `layout.container.*`, `layout.gutter` | |
| `gradient.grad-*` | `gradient.*` | five gradients with `var()` references; stops convert, angle and the radial one go to the `css` extension |
| `logo.master/onLight/onForest/minSize` | `brand…logos` | `onLight` is a list of three sizes; the contract names one primary (512) |
| `art` (18 keys) | `brand…art.items` | keys and paths kept as they are; `art.ground` (`#ECEEED`) and `blend: multiply` come from `report.css` and the brand rules, not from `tokens.json` |
| `_source` | `brand…generatedBy` | |

**Gaps in audax.earth's file:**

1. **No type styles, only sizes.** It lists eleven sizes, five line heights, four trackings and six weights, but not which go together (h1 is Instrument Serif at weight 400 with tight leading and tight tracking). The pairings live in `colors_and_type.css`'s element rules and in prose. Someone has to author `type.style.*` once, from those rules.
2. **No role layer.** Which colour is the ground, the body ink, the rule: `report.css` knows (and hard-codes three of them as hex: `#807D72`, `#1F4D2E`, `#ECEEED`), `tokens.json` does not.
3. **Voice is not a file.** It is a bullet list in `brand/README.md` and prose in the root `README.md` and `SKILL.md`. A `voice.md` has to be written from them.
4. **`brand_tokens.py` writes the old shape.** It needs a second output, or to write the contract shape directly, reading `components.jsx` for the art map as it does now.
5. **No `templates/`, `icons/`, `imagery/` folders.** Assets live in `assets/`; with `../` paths this is not a blocker.
6. **The generated file mixes sources.** The art map comes from `components.jsx`, a site source: fine for audax.earth, but a reminder that "generated" means "from this repository's own source".

### 5.2 the-gathering.earth (`brand/kit/brand-tokens.json`, plus `style/tokens/*.css`)

This is the harder conversion, and the more important finding: **the Gathering has two token sources that disagree.** The short kit file (`brand-tokens.json`, hand-written, from a downloaded zip) and the live stylesheets (`style/tokens/*.css`, from the Figma design system, which also generate the METIS brand page). Convert from the stylesheets, not the kit file.

| Gathering field | Contract field | Notes |
|---|---|---|
| `style/tokens/colors.css` ramps `--olive-green-50…950`, `--dark-green-50…950`, `--orange-50…950` | `palette.olive.*`, `palette.dark-green.*`, `palette.orange.*` | 11 steps each. The kit file carries only a few of these |
| kit `colors.turquoise`, `turquoiseSoft`, `clay`, `earthRed`, `beige` | `palette.turquoise`, `palette.turquoise-soft`, `palette.clay`, `palette.earth-red`, `palette.beige` | also in `colors.css` as supporting hues |
| kit `countryAccents` and `--portugal-dark/-accent/-on-dark/-light` … (six editions × four shades) | free group `edition.portugal.dark / accent / on-dark / light` … | kit has one shade per country, the stylesheet four; the stylesheet wins |
| `--surface-canvas` (`olive-green-50`) | `role.ground` | |
| `--surface-inverse` (`dark-green-900`) | `role.ground-deep` | |
| `--surface-card` | `role.surface` | white. `--surface-page` is also white, but the brand guide says "no pure-white page backgrounds" |
| `--text-primary` | `role.ink` **and** `role.ink-body` | the stylesheet has no separate body ink |
| `--text-muted` (`rgba(25,47,43,0.62)`) | `role.ink-muted` | a colour with alpha: `hex` `#192F2B`, `alpha` 0.62 |
| `--border-subtle` (`rgba(25,47,43,0.12)`) | `role.rule` | likewise |
| `--text-on-dark` | `role.ink-on-deep` | |
| `--accent` (`olive-green-600`) | `role.brand` | note the name clash: in the Gathering `--brand` is the dark green and `--accent` is the olive |
| `--olive-green-400` (`--rule-accent`, "olive on dark") | `role.brand-on-deep` | |
| `--highlight` (`orange-500`) | `role.cta` | the Gathering calls the orange `highlight`: the same job as audax's `ember`, a different name, which is exactly why the contract uses `cta` |
| `--text-link` (`turquoise`) | `role.link` | |
| `--status-*` | `role.success/warning/danger/info` | |
| (none) | `role.ground-alt`, `role.highlight` | no equivalents; left out |
| `--font-serif`, `--font-display`, `--font-text`, `--font-mono` | `font.family.display` (Newsreader), `font.family.ui` (Red Hat Display), `font.family.body` (Red Hat Text), `font.family.mono` (Red Hat Mono) | the Gathering's "display" is its sans; the contract's `display` is the title face, so the serif maps to `display` |
| `--fs-block-title` (80) | `type.style.display` | `--ls-block-title` −0.03em becomes a px value |
| `--fs-intro` (28) | `type.style.intro` | optional style |
| `--fs-body-lg/body/body-sm` (20/18/16) | `type.style.body-lg / body / small` | |
| `--fs-lockup`, `--fs-list-caps`, `--fs-nav` | extra free styles, or dropped | brand-specific |
| `--ls-eyebrow` 0.08em, mono | `type.style.overline` | |
| `--space-0…11` (index names) | `space.<px>` | values 0, 4 … 160 identical to the kit's `spacing` array |
| `--radius-sm/md/lg/pill` | `radius.4 / 8 / 12 / pill` | the kit also lists 16 px; the stylesheet does not |
| `--shadow-xs…lg`, `--shadow-focus` | `shadow.xs … lg`, free `shadow.focus` | colours are green-tinted `rgba(25,47,43,…)`; one layer each |
| kit `hexagon.heightToWidth` 1.1255, `rowOverlap` 0.189 | free group `shape.hexagon.height-to-width`, `row-overlap` (type `number`) | brand-specific, kept for the `hexagons` skill |
| `brand/logos/*.svg` (`--on-light`, `--on-dark`) | `brand…logos.primary` | already follows the naming this contract adopts. Minimum 180 px / 50 mm |
| `style/tokens/fonts.css` | `brand…fonts.stylesheet` | |

**For the Gathering team: where the kit file disagrees with the live stylesheet.** The stylesheet is the source of truth, so these are corrections to make in `brand/kit/` (`brand-tokens.json`, `BRAND_GUIDE.md`):

| Item | Kit says | Live stylesheet says |
|---|---|---|
| Olive on dark (`olive-green-400`) | `#B8BB78` (JSON and guide) | `#b9bb72` (`style/tokens/colors.css`; `style/README.md` also says `#B9BB72`) |
| Body text size | 16 (guide: "Body: 16pt") | `--fs-body: 18px`; 16 px is `--fs-body-sm` |
| Small text | 12 (guide: "Body small: 12pt") | no 12 px token; the smallest body size is 16 px |
| Radii | 4, 8, 12, 16 | `--radius-sm/md/lg` 4, 8, 12 and pill; no 16 |
| Units | `pt` in the guide's type hierarchy | `px` in the stylesheet |
| Heading sizes | Heading 32, Subheading 24 | no heading size tokens (only block title 80, intro 28) |
| Country accents | one hex per country | four shades per country (`-dark`, `-accent`, `-on-dark`, `-light`) |
| Orange role name | "Orange accent" | `--highlight`; `--accent` is the olive |

**Gaps in the-gathering.earth:**

1. **Two sources, with disagreements.** Kit `olive400` is `#B8BB78`, the stylesheet's `--olive-green-400` is `#b9bb72`. Body text is 16 px in the kit's guide and 18 px (`--fs-body`) in the stylesheet. Kit `radii` has 16 px; the stylesheet does not. The kit's hierarchy is in `pt`, the stylesheet's in `px`. One of them must be declared the source before conversion; the live stylesheet is the natural choice.
2. **No heading styles.** The stylesheet has block title, intro and body sizes, but no `h1`–`h3`. `BRAND_GUIDE.md` gives "Heading 32, Subheading 24" in prose. Someone must decide the `type.style.h1…h3` values.
3. **No role names.** Its semantic aliases (`--text-primary`, `--surface-canvas` …) are close to roles but fewer and named differently; the table above is the translation.
4. **Not generated.** Both token files are hand-maintained or come from a zip; the METIS site generates the brand page from the live CSS. There is no script to rerun, so the converted `tokens.json` would be hand-maintained unless a `tokens.py` import from CSS is written.
5. **Voice** is a short section in `BRAND_GUIDE.md` and a longer one in the guidelines text. A `voice.md` has to be assembled from them.
6. **`templates/`** holds Instagram HTML templates today under `brand/instagram/`; the contract's `templates/` is where they would move or be pointed at.

## 6. What each repository would need to adopt the contract

Nothing below has been done. Neither repository was changed.

**audax.earth** (the easy one):

1. Extend `tools/brand_tokens.py` to write the contract shape to `brand/tokens.json`, including the `role` layer and the `brand` extension (about 30 lines of mapping, plus a `ROLES` table kept next to the CSS).
2. Author `type.style.*` once from the element rules in `colors_and_type.css` (the one real piece of design work).
3. Write `brand/voice.md` from the existing voice prose.
4. Leave assets where they are; `../` paths cover them.
5. Point `brand/report/` at the shared `make_pdf.py` and keep only its `report.css` overrides, if any survive.
6. Check that `brand/README.md` and `SKILL.md` name the contract.

**the-gathering.earth:**

1. Decide the source of truth (live stylesheet recommended) and reconcile the disagreements in §5.2.
2. Convert `style/tokens/*.css` to the contract (a `tokens.py import-css` command in the shared tool is the repeatable way; hand conversion once is the cheap way).
3. Author `type.style.h1…h3` and the `role` layer; supply `role.ground-alt` or accept "same as ground".
4. Move or point `brand/kit/` files and `brand/instagram/` at the contract's folders; keep the long guide where it is.
5. Write `brand/voice.md`; the `hexagons` skill reads `shape.hexagon`.

Both repositories keep their own `brand/`; the shared plugin only reads it.

## 7. Decisions (all approved, 19 December 2026)

1. **Role names (section 3.1).** `brand`, `cta`, `highlight`, `link`, `ground`, `ground-deep`, `ink`, `ink-body`, `ink-muted`, `rule` are my proposal. They are cheap to rename now and expensive after three brands use them.
2. **`hex` required, uppercase, alongside DTCG's `components`.** The alternative is a pure-DTCG file where tools compute hex from components. Required hex makes every file diff-readable and every tool simple, and costs one derived field.
3. **Paths relative to `tokens.json`, `../` allowed within the repository.** The alternative (everything under `brand/`) means copying audax.earth's assets and risks the drift its README says it avoids.
4. **Four fixed font roles (display, body, mono, optional ui)** and **seven required type styles.** The Gathering needs the `ui` role; audax.earth needs the style pairings authored.
5. **Em tracking stored as pixels per style.** The format cannot hold `em`.
6. **Gathering source of truth:** the live stylesheets (what visitors see), not the kit file.

Not decided here and not needed yet: voice schema, templates schema, per-channel social specs, dark-mode token sets (the Resolver Module 2025.10 exists for theming; no brand needs it today).
