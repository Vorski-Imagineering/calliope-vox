---
name: brand-kit
description: Use when asked to create, update, check or convert a brand kit, brand tokens or brand folder in a repository: "set up the brand", "add brand/tokens.json", "convert our tokens to the contract", "does our brand follow the contract". Produces brand/ in the calliope-vox brand contract shape (README, tokens.json, voice.md, logos, icons, imagery, templates) so every shared tool can read it.
---

# brand-kit: a brand in the standard shape

Every brand repository holds its brand the same way, and shared tools read only that. The full definition is `docs/brand-contract.md` in the calliope-vox repository; read it first (it is short on rules and long on mappings). This skill is the procedure.

## The shape

```text
brand/
├── README.md    index and the short rules (for people)
├── tokens.json  DTCG 2025.10 file in the contract schema (for tools)
├── voice.md     who we are, how we sound, words we use and avoid
├── logos/  icons/  imagery/  templates/
```

Paths inside `tokens.json` are relative to its own folder, and `../` is allowed within the repo, so existing assets can stay where they are.

## Procedure

1. **Look first.** Is there a `brand/` already? A tokens file in another shape (a CSS file of custom properties, a JSON export, a Figma export)? Read it and the brand guide; ask nothing the files answer. Never invent a colour, a font or a logo: every value comes from a source you can name.
2. **Pick the source of truth** when there are two (for example a hand-kept kit file and the live stylesheet). The live stylesheet, what visitors see, wins. Note every disagreement you find and tell the owner; do not silently pick.
3. **Write `tokens.json`** in the contract schema. The pieces, in order:
   - `palette`: the brand's own colours and ramps, free names (`palette.forest.700`).
   - `role`: aliases to the palette under the fixed role names. Required: `ground`, `ground-deep`, `ink`, `ink-body`, `ink-muted`, `rule`, `brand`, `cta`, `link`. Optional: `ground-alt`, `surface`, `ink-on-deep`, `brand-on-deep`, `cta-ink`, `highlight`, status colours. Define each by its job (see the contract, section 3.1), not by what the brand calls it.
   - `font.family.display|body|mono` (and optional `ui`) as arrays with the full fallback stack; `font.weight.*`.
   - `type.style.display|h1|h2|h3|body|small|overline` as typography tokens. The brand's pairings (which face, weight, leading and tracking go together) come from its element rules and guide. Tracking in `em` becomes a pixel value for that style.
   - optional scales named by value: `space.16`, `radius.8`, `shadow.sm`, `motion.*`, `layout.*`.
   - the `brand` group: `$extensions["calliope-vox"]` with `contract: "1"`, `name`, `wordmark`, `domain`, `lang`, `logos.primary.onLight|onDark`, `fonts.stylesheet`, `art`.
   - every colour is `{"colorSpace":"srgb","components":[0,0,0],"hex":"#RRGGBB"}` with an uppercase hex; leave `components` as zeros.
4. **Fill and check:**
   ```bash
   python3 ${CLAUDE_PLUGIN_ROOT}/tools/tokens.py fix brand/tokens.json      # derives components from hex
   python3 ${CLAUDE_PLUGIN_ROOT}/tools/tokens.py check brand/tokens.json    # must say OK with no file warnings
   ```
   If the brand generates its tokens from source (a CSS file and a script), change the generator, not the output, and record it in `brand.$extensions.calliope-vox.generatedBy`.
5. **Prove it renders.** Make a one-page Markdown file and run the **report-pdf** skill. Look at the PDF: cover, a heading, a table, the footer, the right fonts. A token file that checks but does not render is not done.
6. **Write `brand/README.md`** (the index and the short rules) and **`brand/voice.md`**. Voice comes from the brand's own writing and guide; if the imagineering plugin's `create-voice` is available, use it and have it write `brand/voice.md`.
7. **Report** what you wrote, what you could not source (gaps), and any disagreement between sources.

## Updating

Change a value in the source of truth first (or in `tokens.json` if it is the source), rerun `fix` and `check`, rebuild the example PDF if the repo keeps one. A role rename is a contract change: do not do it in one brand.

## Not in scope

Voice schema, templates schema and social specs are not defined yet; do not invent them in a brand's tokens.
