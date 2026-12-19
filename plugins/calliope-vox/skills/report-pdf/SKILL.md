---
name: report-pdf
description: Use when asked to make a PDF, a report, a one-pager or a printable document in a brand's look from Markdown. Reads the repository's brand/tokens.json (the calliope-vox brand contract) and writes a branded A4 PDF with cover, running footer and brand devices. Works in any brand repo that follows the contract; use brand-kit first if the repo has none.
---

# report-pdf: branded A4 PDF from Markdown

One command turns a Markdown file into a PDF in the repository's brand. The look comes from the brand's `brand/tokens.json`; the layout is shared (`tools/report.css`). Nothing in the tool names a brand.

## One source: tokens.json

**`brand/tokens.json` is the one source of a brand's colours, fonts, logo and art.** There is no per-brand theme file. Report-specific choices a brand needs go in its `brand.$extensions.calliope-vox` entry (the contract gains a key when the first brand needs it).

A brand may keep one optional **`brand/report.css`** (beside `tokens.json`) for **layout devices only**: shapes and arrangements the token format cannot express, such as a hexagon-cut photo or a column rule. It may use the role and font variables (`var(--c-brand)`, `var(--f-display)`); it may never hold:

- a colour value (`#hex`, `rgb()`, `hsl()`, `oklch()`, a colour name such as `olive`), except as an alpha mask;
- a font name (`font-family` and the `font` shorthand must take their family from `var(--f-*)`), or an `@font-face`;
- an `@import` or an image `url()` (art and logos come from `tokens.json`).

`make_pdf.py` checks the file before every render and refuses to render if it breaks the rule. Check it on its own with:

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/tools/make_pdf.py --lint-css brand/report.css
```

When the check fails, move the value into `tokens.json` (a palette colour and a role, or a font family) with the **brand-kit** skill, and refer to it by variable. Never loosen the rule for one brand.

## Before you start

1. Find the brand: `brand/tokens.json` in the repo (the tool also finds it by walking up from the report). If there is none, or the check below fails, use the **brand-kit** skill first.
2. Check it: `python3 ${CLAUDE_PLUGIN_ROOT}/tools/tokens.py check brand/tokens.json`. Errors stop you; warnings about missing files mean the logo, fonts or art will not render.
3. Needs Python 3 and Google Chrome (headless). Set `CHROME=/path` if Chrome is somewhere unusual. On macOS the tool also uses `sips` to keep the PDF small.

## Make the PDF

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/tools/make_pdf.py report.md            # writes report.pdf beside it
python3 ${CLAUDE_PLUGIN_ROOT}/tools/make_pdf.py report.md -o out.pdf
python3 ${CLAUDE_PLUGIN_ROOT}/tools/make_pdf.py report.md --html     # also keep report.html to look at in a browser
python3 ${CLAUDE_PLUGIN_ROOT}/tools/make_pdf.py report.md --tokens path/to/tokens.json [--base DIR]
```

`--css FILE` names the brand's layout-only stylesheet when it is not `report.css` beside `tokens.json`. `--base DIR` resolves the token file's relative paths from DIR instead of its own folder (use it when the token file is kept apart from the assets it points at).

Then look at the result: page count, the cover, one page with art, one with a table. Do not report it done from the exit code.

## Writing the Markdown

Ordinary Markdown (headings, lists, tables, code, links, images, quotes) plus a front matter block and a few devices.

```
---
title: The *Brand* report      # an *italic* word turns the brand colour
subtitle: One or two sentences.
overline: Brand · Report       # the tracked line above the title; default "<name> · Report"
author: Who
date: December 2026
cover: crest                   # a key from the brand's art.items, or none for no cover
footer: Brand — Short title    # default "<name> — <title>"
lang: en
---
```

| Write | You get |
|---|---|
| `## 01 Palette` | a heading with `01` as a small brand-coloured eyebrow |
| `> A sentence.` then `> — Who said it` | a pull quote in the display face, brand colour |
| `::: chapter II \| Type [art]` | a chapter band: new page, art across the top, big italic numeral |
| `::: wash art` (add `flip` to mirror) | a slim wordless band between sections |
| `::: aside art` … `:::` (add `flip`) | prose beside an image |
| `::: stats` then `70% \| of any surface` lines … `:::` | a row of big numbers with captions |
| `::: note Title` … `:::` | a soft brand-tinted panel |
| `::: agent name` … `:::` | an agent's words: white card with a brand-tinted edge |
| `::: photo path/to/photo.webp` then a caption line … `:::` | a photo with caption |
| `::: pagebreak` | a new page |

Art names (`crest`, `wave` …) are the keys in the brand's `art.items`; each brand has its own. Leave the name off and the brand's `art.defaults` (cover, chapter, wash, aside) are used. Image paths in the Markdown are relative to the Markdown file, then to the repository root. List a brand's art keys with:

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/tools/tokens.py art brand/tokens.json
```

## Rules that keep it on brand

- Do not hard-code a colour or a font in the Markdown or in `brand/report.css`. If a report needs something the tokens lack, add it to the brand's tokens (brand-kit skill), not to the report.
- Art goes between sections or beside prose, never behind type; no more than about two printed pages of text without imagery. The layout enforces the first; you enforce the second.
- Voice: read the brand's `brand/voice.md` before writing the words.

## Limits

- Print sizes, margins and tracking in the shared `report.css` are fixed (A4, 22 mm side margin); a brand changes colours, faces, logo and art through `tokens.json`, and adds layout devices through its own `report.css`, not the grid.
- The tints (note panel, link colour, code background) are derived from the brand's roles with `color-mix`, so they are close to, not identical with, a brand's own ramp steps.
- Fonts must be self-hosted and listed in `brand…fonts.stylesheet`; a font that is not loaded falls back silently to the stack's next family, so check the PDF's fonts (`pdffonts report.pdf`).
