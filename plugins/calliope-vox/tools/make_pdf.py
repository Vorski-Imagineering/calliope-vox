#!/usr/bin/env python3
"""Turn a Markdown report into a branded A4 PDF, in any brand that follows the contract.

    python make_pdf.py report.md                       # finds brand/tokens.json above the report
    python make_pdf.py report.md --tokens path/to/tokens.json
    python make_pdf.py report.md -o out.pdf
    python make_pdf.py report.md --html                # also keep report.html, to preview in a browser
    python make_pdf.py report.md --tokens t.json --base path/to/brand   # resolve the token file's paths from another folder
    python make_pdf.py --lint-css brand/report.css          # check a brand's layout-only stylesheet

One source: every colour, font, logo and art piece comes from the brand's tokens.json. A brand
may add an optional report.css beside its tokens.json for layout devices the token format cannot
express (a hexagon cut, a column rule). It is checked before every render and refused if it holds
a colour value, a font name, an @font-face, an @import or an image url(): those belong in tokens.json.

Needs only Python 3 and Google Chrome (headless). The look is report.css (beside this file);
every colour, font and image comes from the brand's tokens.json (see docs/brand-contract.md),
read through tokens.py. Nothing here names a brand.

The Markdown is ordinary Markdown plus a front matter block and a few devices
(chapter, wash, aside, stats, note, agent, photo, pagebreak); see skills/report-pdf/SKILL.md.
"""
import argparse, hashlib, html, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from tokens import Brand, find_tokens  # noqa: E402

CSS = HERE / "report.css"
BRAND_CSS = None  # a brand's optional layout-only report.css, beside its tokens.json
CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "google-chrome", "chromium", "chromium-browser", "chrome",
]
BRAND = None      # set in main()
ROOT = None       # the brand's repository root: markdown asset paths fall back to it
ART = {}
LOGO = ""


def load_brand(tokens, base=None):
    """Point the module at one brand. Everything brand-specific starts here."""
    global BRAND, ROOT, ART, LOGO
    BRAND = Brand.load(tokens, base)
    errs, _ = BRAND.check(files=False)
    if errs:
        sys.exit("tokens.json does not follow the brand contract:\n  " + "\n  ".join(errs[:10]))
    ROOT = BRAND.base.parent
    ART = {k: v.as_uri() for k, v in BRAND.art().items()}
    LOGO = BRAND.logo("onLight").as_uri()


# Chrome decodes WebP and stores it losslessly in the PDF (a 100 KB wash becomes
# 1.6 MB), but it embeds a JPEG as it is. So opaque art goes in as a JPEG copy,
# made with macOS `sips` into a cache. Without sips the WebP is used as is.
JPEG_CACHE = Path(tempfile.gettempdir()) / "calliope-vox-pdf-jpeg"
SIPS = shutil.which("sips")


def as_jpeg(uri):
    if not SIPS or not uri.startswith("file://") or not uri.endswith(".webp"):
        return uri
    from urllib.parse import unquote, urlparse
    src = Path(unquote(urlparse(uri).path))
    JPEG_CACHE.mkdir(exist_ok=True)
    out = JPEG_CACHE / (hashlib.sha1(str(src).encode()).hexdigest()[:12] + f"-{int(src.stat().st_mtime)}.jpg")
    if not out.exists():
        r = subprocess.run([SIPS, "-s", "format", "jpeg", "-s", "formatOptions", "82", str(src), "--out", str(out)],
                           capture_output=True)
        if r.returncode != 0:
            return uri
    return out.as_uri()


def default_art(kind):
    """The brand's art for a device (cover, chapter, wash, aside), else its first piece."""
    d = (BRAND.ext.get("art") or {}).get("defaults", {})
    return d.get(kind) or next(iter(ART), "")


def art(key, fallback=None):
    if key in ART:
        return as_jpeg(ART[key])
    sys.exit(f"Unknown art '{key}'. Use one of: {', '.join(sorted(ART))}")


# ---------------------------------------------------------------- inline
def inline(text, base):
    """Escape, then apply inline Markdown: code, images, links, bold, italic."""
    codes = []
    def stash(m):
        codes.append(f"<code>{html.escape(m.group(1))}</code>")
        return f"\x00{len(codes) - 1}\x00"
    text = re.sub(r"`([^`]+)`", stash, text)
    text = html.escape(text, quote=False)

    def img(m):
        return f'<img src="{resolve(m.group(2), base)}" alt="{html.escape(m.group(1))}">'
    text = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)\)", img, text)
    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", text)
    text = re.sub(r"(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])", r"<em>\1</em>", text)
    text = text.replace(" -- ", " – ").replace("--", "–")
    return re.sub(r"\x00(\d+)\x00", lambda m: codes[int(m.group(1))], text)


def resolve(path, base):
    if re.match(r"^[a-z]+:", path):
        return path
    if path in ART:
        return as_jpeg(ART[path])
    p = (base / path) if not path.startswith("/") else Path(path)
    if not p.exists() and (ROOT / path).exists():
        p = ROOT / path
    return as_jpeg(p.resolve().as_uri())


# ---------------------------------------------------------------- blocks
def front_matter(lines):
    meta = {}
    if lines and lines[0].strip() == "---":
        for i in range(1, len(lines)):
            if lines[i].strip() == "---":
                for ln in lines[1:i]:
                    if ":" in ln:
                        k, v = ln.split(":", 1)
                        meta[k.strip().lower()] = v.strip().strip('"')
                return meta, lines[i + 1:]
    return meta, lines


def table(rows, base):
    cells = [[c.strip() for c in r.strip().strip("|").split("|")] for r in rows]
    head, body = cells[0], [r for r in cells[2:]]
    aligns = []
    for c in cells[1]:
        aligns.append("right" if c.endswith(":") and not c.startswith(":")
                      else "center" if c.startswith(":") and c.endswith(":") else "")
    def td(tag, c, i):
        a = aligns[i] if i < len(aligns) and aligns[i] else ""
        style = f' style="text-align:{a}"' if a else ""
        return f"<{tag}{style}>{inline(c, base)}</{tag}>"
    out = ["<table><thead><tr>", *(td("th", c, i) for i, c in enumerate(head)), "</tr></thead><tbody>"]
    for r in body:
        out += ["<tr>", *(td("td", c, i) for i, c in enumerate(r)), "</tr>"]
    out.append("</tbody></table>")
    return "".join(out)


def render(lines, base):
    out, i, para = [], 0, []

    def flush():
        if para:
            out.append(f"<p>{inline(' '.join(para), base)}</p>")
            para.clear()

    while i < len(lines):
        ln = lines[i]
        s = ln.strip()

        if not s:
            flush(); i += 1; continue

        # --- fenced code
        if s.startswith("```"):
            flush(); j = i + 1; buf = []
            while j < len(lines) and not lines[j].strip().startswith("```"):
                buf.append(lines[j]); j += 1
            out.append(f"<pre><code>{html.escape(chr(10).join(buf))}</code></pre>")
            i = j + 1; continue

        # --- brand devices: ::: name args
        m = re.match(r"^:::\s*(\w+)\s*(.*)$", s)
        if m:
            flush()
            name, args = m.group(1).lower(), m.group(2).strip()
            if name == "chapter":
                numeral, _, label = args.partition("|")
                key = default_art("chapter")
                km = re.search(r"\[(\w+)\]\s*$", label)
                if km:
                    key, label = km.group(1), label[:km.start()]
                out.append(
                    f'<section class="chapter-band"><div class="art" style="background-image:url(\'{art(key)}\')"></div>'
                    f'<div class="numeral">{html.escape(numeral.strip())}</div>'
                    f'<div class="label">{html.escape(label.strip())}</div></section>')
                i += 1; continue
            if name == "wash":
                parts = args.split()
                key = parts[0] if parts else default_art("wash")
                flip = " flip" if "flip" in parts else ""
                out.append(f'<div class="wash-rule{flip}"><div class="art" style="background-image:url(\'{art(key)}\')"></div></div>')
                i += 1; continue
            if name == "pagebreak":
                out.append('<div class="pagebreak"></div>'); i += 1; continue

            # block devices that close with a bare :::
            j = i + 1; inner = []
            while j < len(lines) and lines[j].strip() != ":::":
                inner.append(lines[j]); j += 1
            i = j + 1
            if name == "aside":
                parts = args.split()
                key = parts[0] if parts else default_art("aside")
                flip = " flip" if "flip" in parts else ""
                out.append(f'<div class="art-aside{flip}"><div class="prose">{render(inner, base)}</div>'
                           f'<figure><img src="{art(key)}" alt=""></figure></div>')
            elif name == "photo":
                # ::: photo path/to/image.webp  then caption lines
                cap = inline(" ".join(x.strip() for x in inner if x.strip()), base)
                out.append(f'<figure class="photo"><img src="{resolve(args, base)}" alt="">'
                           f'{f"<figcaption>{cap}</figcaption>" if cap else ""}</figure>')
            elif name == "stats":
                items = []
                for row in inner:
                    if "|" in row:
                        n, _, t = row.partition("|")
                        items.append(f'<div class="stat"><div class="n">{inline(n.strip(), base)}</div>'
                                     f'<div class="t">{inline(t.strip(), base)}</div></div>')
                out.append(f'<div class="stats">{"".join(items)}</div>')
            elif name in ("note", "agent"):
                title = f'<div class="note-title">{html.escape(args)}</div>' if args else ""
                out.append(f'<div class="{name}">{title}{render(inner, base)}</div>')
            else:
                sys.exit(f"Unknown device ':::{name}'. Use chapter, wash, aside, photo, stats, note, agent, pagebreak.")
            continue

        # --- headings
        m = re.match(r"^(#{1,4})\s+(.*)$", s)
        if m:
            flush()
            level = len(m.group(1))
            text = m.group(2)
            eyebrow = ""
            em = re.match(r"^(\d+(?:\.\d+)*)[.)]?\s+(.*)$", text)
            if em and level == 2:
                eyebrow, text = em.group(1), em.group(2)
            pre = f'<span class="eyebrow">{eyebrow}</span>' if eyebrow else ""
            out.append(f"<h{level}>{pre}{inline(text, base)}</h{level}>")
            i += 1; continue

        # --- rule
        if re.match(r"^(-{3,}|\*{3,})$", s):
            flush(); out.append("<hr>"); i += 1; continue

        # --- pull quote
        if s.startswith(">"):
            flush(); buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip()[1:].strip()); i += 1
            cite = ""
            if buf and re.match(r"^(—|--|-)\s", buf[-1]):
                cite = re.sub(r"^(—|--|-)\s*", "", buf.pop())
            body = inline(" ".join(b for b in buf if b), base)
            out.append(f'<blockquote><p>{body}</p>{f"<cite>{inline(cite, base)}</cite>" if cite else ""}</blockquote>')
            continue

        # --- table
        if s.startswith("|") and i + 1 < len(lines) and re.match(r"^\|?\s*:?-{2,}", lines[i + 1].strip()):
            flush(); rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(lines[i]); i += 1
            out.append(table(rows, base)); continue

        # --- lists
        if re.match(r"^([-*]|\d+[.)])\s+", s):
            flush()
            ordered = bool(re.match(r"^\d", s))
            items = []
            while i < len(lines) and lines[i].strip():
                t = lines[i].strip()
                lm = re.match(r"^([-*]|\d+[.)])\s+(.*)$", t)
                if lm:
                    items.append(lm.group(2))
                elif items:
                    items[-1] += " " + t
                else:
                    break
                i += 1
            tag = "ol" if ordered else "ul"
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x, base)}</li>" for x in items) + f"</{tag}>")
            continue

        para.append(s); i += 1

    flush()
    return "\n".join(out)


# ---------------------------------------------------------------- page
def css_string(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def page_rules(running):
    """@page rules. Margin boxes cannot read :root variables, so the values are written in."""
    muted, brand, ground = BRAND.role("ink-muted"), BRAND.role("brand"), BRAND.role("ground")
    body = ", ".join(BRAND.css().split("--f-body: ")[1].split(";")[0].split(", "))
    disp = BRAND.css().split("--f-display: ")[1].split(";")[0]
    return f"""@page {{
  size: A4;
  margin: 18mm 0 20mm;
  background: {ground};
  @bottom-left {{
    content: {css_string(running.upper())};
    padding-left: 22mm;
    font-family: {body};
    font-size: 6.5pt; font-weight: 500;
    letter-spacing: 0.22em;
    color: {muted};
    vertical-align: top; padding-top: 6mm;
  }}
  @bottom-right {{
    content: counter(page);
    padding-right: 22mm;
    font-family: {disp};
    font-size: 11pt;
    color: {brand};
    vertical-align: top; padding-top: 4.6mm;
  }}
}}
@page cover {{
  margin: 0;
  @bottom-left  {{ content: none; }}
  @bottom-right {{ content: none; }}
}}"""


def build_html(md_path):
    text = md_path.read_text(encoding="utf-8")
    meta, lines = front_matter(text.splitlines())
    base = md_path.parent.resolve()
    title = meta.get("title", md_path.stem.replace("-", " ").title())
    subtitle = meta.get("subtitle", "")
    name = BRAND.ext["name"]
    overline = meta.get("overline", f"{name} · Report")
    date = meta.get("date", "")
    author = meta.get("author", "")
    cover_art = art(meta.get("cover") or default_art("cover")) if meta.get("cover", "") != "none" else ""
    running = meta.get("footer", f"{name} — {re.sub(r'[*_]', '', title)}")
    plain_title = re.sub(r"[*_]", "", title)

    by = " · ".join(x for x in (author, date) if x)
    cover = "" if meta.get("cover", "") == "none" else f"""
<section class="cover">
  <div class="cover-art" style="background-image:url('{cover_art}')"></div>
  <img class="cover-mark" src="{LOGO}" alt="{html.escape(name)}">
  <div class="cover-text">
    <div class="overline">{html.escape(overline)}</div>
    <h1 class="cover-title">{inline(title, base)}</h1>
    {f'<p class="cover-sub">{inline(subtitle, base)}</p>' if subtitle else ''}
  </div>
  <div class="cover-foot"><span>{html.escape(by)}</span><span>{html.escape(BRAND.ext["domain"])}</span></div>
</section>"""

    fonts = (BRAND.ext.get("fonts") or {}).get("stylesheet")
    font_link = f'<link rel="stylesheet" href="{BRAND.path_of(fonts).as_uri()}">' if fonts else ""

    return f"""<!doctype html>
<html lang="{meta.get('lang', 'en')}">
<head>
<meta charset="utf-8">
<title>{html.escape(plain_title)}</title>
{font_link}
<style>
{BRAND.css()}
{page_rules(running)}
</style>
<link rel="stylesheet" href="{CSS.as_uri()}">
{f'<link rel="stylesheet" href="{BRAND_CSS.as_uri()}">' if BRAND_CSS else ""}
</head>
<body>
{cover}
<main class="doc">
{render(lines, base)}
</main>
</body>
</html>
"""


# ---------------------------------------------------------------- brand report.css: layout only
NAMED_COLOURS = set("""aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue
blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan
darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen
darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey
darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink
indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral
lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta
maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite
navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise
palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown
royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray
slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke
yellow yellowgreen""".split())
COLOUR_FN = re.compile(r"\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(", re.I)
HEX_COLOUR = re.compile(r"#[0-9a-f]{3,8}\b", re.I)
FAMILY_OK = re.compile(r"^(var\(--[\w-]+(\s*,\s*var\(--[\w-]+\))*\)|inherit|initial|unset|revert)$", re.I)


def lint_brand_css(text):
    """Problems that make a brand's report.css more than layout. Empty list means it is fine."""
    problems = []
    css = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    if re.search(r"@font-face", css, re.I):
        problems.append("@font-face: fonts come from tokens.json (brand.fonts.stylesheet)")
    if re.search(r"@import", css, re.I):
        problems.append("@import: a brand report.css cannot pull in other stylesheets")
    for m in re.finditer(r"([\w-]+)\s*:\s*([^;{}]+)", css):
        prop, val = m.group(1).lower(), m.group(2).strip()
        line = css[:m.start()].count("\n") + 1
        where = f"line {line}: {prop}: {val}"
        if re.match(r"(-webkit-)?mask", prop):
            continue  # masks use colour only as alpha (#000 to transparent), not as a brand colour
        if HEX_COLOUR.search(val) or COLOUR_FN.search(val):
            problems.append(f"{where} - colour value; use a role variable such as var(--c-brand)")
            continue
        words = set(re.findall(r"[a-z]+", re.sub(r"var\([^)]*\)", "", val.lower())))
        named = words & NAMED_COLOURS
        if named and prop not in ("content", "grid-template-areas", "grid-area", "counter-reset", "counter-increment"):
            problems.append(f"{where} - colour name {', '.join(sorted(named))}; use a role variable")
            continue
        if prop == "font-family" and not FAMILY_OK.match(val):
            problems.append(f"{where} - font name; use var(--f-display|body|mono|ui)")
        elif prop == "font" and (re.search(r"[\"']", val) or not re.search(r"var\(--", val)):
            problems.append(f"{where} - font shorthand must take its family from var(--f-*)")
        elif re.search(r"url\(\s*['\"]?(?!#)", val, re.I):
            problems.append(f"{where} - image url(); art and logos come from tokens.json")
    return problems


def load_brand_css(path):
    global BRAND_CSS
    problems = lint_brand_css(path.read_text(encoding="utf-8"))
    if problems:
        sys.exit(f"{path} may hold only layout devices, never colour values or font names "
                 f"(tokens.json is the one source):\n  " + "\n  ".join(problems[:20]))
    BRAND_CSS = path


def find_chrome():
    env = os.environ.get("CHROME")
    for c in ([env] if env else []) + CHROME_CANDIDATES:
        if c and (Path(c).exists() or shutil.which(c)):
            return c if Path(c).exists() else shutil.which(c)
    sys.exit("Google Chrome not found. Install it, or set CHROME=/path/to/chrome.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("markdown", type=Path, nargs="?")
    ap.add_argument("-o", "--out", type=Path)
    ap.add_argument("--tokens", type=Path, help="the brand's tokens.json (default: brand/tokens.json found above the report)")
    ap.add_argument("--base", type=Path, help="resolve the token file's relative paths from this folder instead of its own")
    ap.add_argument("--html", action="store_true", help="also keep the HTML beside the PDF")
    ap.add_argument("--css", type=Path, help="the brand's layout-only report.css (default: report.css beside tokens.json, if any)")
    ap.add_argument("--lint-css", type=Path, metavar="CSS", help="only check a brand report.css and exit")
    a = ap.parse_args()

    if a.lint_css:
        problems = lint_brand_css(a.lint_css.read_text(encoding="utf-8"))
        for p in problems:
            print("ERROR", p)
        print(f"{a.lint_css}: {'OK, layout only' if not problems else f'{len(problems)} problems'}")
        sys.exit(1 if problems else 0)
    if not a.markdown:
        ap.error("the markdown file is required")

    md = a.markdown.resolve()
    tokens = a.tokens or find_tokens(md.parent) or find_tokens(Path.cwd())
    if not tokens:
        sys.exit("No brand/tokens.json found above the report. Pass --tokens path/to/tokens.json.")
    load_brand(tokens.resolve(), a.base.resolve() if a.base else None)
    brand_css = a.css or (tokens.resolve().parent / "report.css")
    if a.css or brand_css.is_file():
        load_brand_css(brand_css.resolve())
    out = (a.out or md.with_suffix(".pdf")).resolve()
    page = build_html(md)

    with tempfile.TemporaryDirectory() as tmp:
        html_path = Path(tmp) / "report.html"
        html_path.write_text(page, encoding="utf-8")
        cmd = [find_chrome(), "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
               "--allow-file-access-from-files", "--virtual-time-budget=8000",
               f"--user-data-dir={tmp}/profile", f"--print-to-pdf={out}", html_path.as_uri()]
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if r.returncode != 0 or not out.exists():
            sys.exit(f"Chrome failed:\n{r.stderr[-2000:]}")
    if a.html:
        out.with_suffix(".html").write_text(page, encoding="utf-8")
    print(f"wrote {out} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
