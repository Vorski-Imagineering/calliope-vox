#!/usr/bin/env python3
"""Convert audax.earth's brand/tokens.json to the calliope-vox brand contract.

    python convert.py path/to/audax.earth/brand/tokens.json > tokens.json
    python ../../plugins/calliope-vox/tools/tokens.py fix tokens.json

Read-only on audax.earth. The mapping is the one in docs/brand-contract.md section 5.1.
The role layer and the type styles are authored here, from audax.earth's
colors_and_type.css (element rules) and brand/README.md ("The short version"),
because its token file has no roles and no style pairings. Colours get their
`components` from the `fix` step.
"""
import json, re, sys
from pathlib import Path

old = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))


def col(hexv, alpha=None):
    v = {"colorSpace": "srgb", "components": [0, 0, 0], "hex": hexv.upper()}
    if alpha is not None:
        v["alpha"] = alpha
    return {"$type": "color", "$value": v}


def alias(path):
    return {"$type": "color", "$value": "{" + path + "}"}


def dim(px):
    px = float(px.replace("px", "")) if isinstance(px, str) else px
    return {"value": int(px) if px == int(px) else px, "unit": "px"}


def split_top(s):
    out, depth, cur = [], 0, ""
    for ch in s:
        depth += ch == "("
        depth -= ch == ")"
        if ch == "," and depth == 0:
            out.append(cur.strip()); cur = ""
        else:
            cur += ch
    out.append(cur.strip())
    return out


def rgba(s):
    r, g, b, a = re.match(r"rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)", s).groups()
    return col("#%02X%02X%02X" % (int(r), int(g), int(b)), float(a))["$value"]


def shadow_layers(s):
    layers = []
    for part in split_top(s):
        inset = part.startswith("inset ")
        m = re.match(r"(?:inset\s+)?(-?\d+)(?:px)?\s+(-?\d+)(?:px)?\s+(-?\d+)(?:px)?\s*(?:(-?\d+)(?:px)?\s+)?(rgba\(.*\))$", part)
        x, y, blur, spread, c = m.groups()
        o = {"color": rgba(c), "offsetX": dim(int(x)), "offsetY": dim(int(y)), "blur": dim(int(blur)), "spread": dim(int(spread or 0))}
        if inset:
            o["inset"] = True
        layers.append(o)
    return layers


def family_list(stack):
    return [x.strip().strip('"') for x in split_top(stack)]


def ref(name):  # var(--forest-700) -> {palette.forest.700}
    m = re.match(r"var\(--(\w+)-(\d+|white|parchment|paper|card)\)", name)
    return "{palette.%s.%s}" % (m.group(1), m.group(2))


out = {"$description": "audax.earth brand tokens in the calliope-vox contract. Converted by convert.py from audax.earth's brand/tokens.json; roles and type styles authored from its CSS."}

# palette
pal = {}
for group in ("forest", "lichen", "ember", "ink", "surface"):
    pal[group] = {}
    for k, v in old["color"][group].items():
        pal[group][k.split("-", 1)[1]] = col(v)
out["palette"] = pal

# roles (authored; see docs/brand-contract.md 5.1)
A = {
    "ground": "surface.parchment", "ground-alt": "surface.paper", "surface": "surface.card",
    "ground-deep": "forest.900", "ink": "ink.900", "ink-body": "ink.700", "ink-muted": "ink.500",
    "rule": "ink.200", "brand": "forest.700", "brand-on-deep": "forest.300", "cta": "ember.500",
    "cta-ink": "surface.white", "highlight": "lichen.500", "link": "forest.700",
    "ink-on-deep": "surface.parchment",
}
role = {k: alias("palette." + v) for k, v in A.items()}
for k in ("success", "warning", "danger"):
    role[k] = col(old["color"]["semantic"][k])
role["info"] = alias("palette.forest.500")
out["role"] = role

# fonts
fam = old["font"]["stack"]
out["font"] = {
    "family": {
        "display": {"$type": "fontFamily", "$value": family_list(fam["font-display"])},
        "body": {"$type": "fontFamily", "$value": family_list(fam["font-sans"])},
        "mono": {"$type": "fontFamily", "$value": family_list(fam["font-mono"])},
    },
    "weight": {k.split("-", 1)[1]: {"$type": "fontWeight", "$value": int(v)} for k, v in old["font"]["weight"].items()},
}


def style(family, size, weight, em, lh):
    px = old["font"]["size"][size]
    s = float(px[:-2])
    return {"$type": "typography", "$value": {
        "fontFamily": "{font.family.%s}" % family, "fontSize": dim(s), "fontWeight": "{font.weight.%s}" % weight,
        "letterSpacing": dim(round(em * s, 3)), "lineHeight": lh}}


tight, rel, snug = 1.04, 1.65, 1.25
out["type"] = {"style": {
    "display": style("display", "t-display", "regular", -0.025, 1.04),
    "h1": style("display", "t-h1", "regular", -0.025, 1.04),
    "h2": style("display", "t-h2", "regular", -0.025, 1.04),
    "h3": style("body", "t-h3", "regular", -0.022, snug),
    "h4": style("body", "t-h4", "regular", -0.022, snug),
    "h5": style("body", "t-h5", "medium", 0, snug),
    "body-lg": style("body", "t-body-lg", "light", -0.005, rel),
    "body": style("body", "t-body", "light", -0.005, rel),
    "small": style("body", "t-body-sm", "light", -0.005, rel),
    "caption": style("body", "t-caption", "light", -0.005, 1.5),
    "overline": style("body", "t-overline", "medium", 0.22, 1.5),
}}

# scales named by value
out["space"] = {k.split("-", 1)[1] and re.sub(r"px$", "", v): {"$type": "dimension", "$value": dim(v if v != "0" else "0px")} for k, v in old["space"].items()}
out["radius"] = {("pill" if v == "999px" else re.sub(r"px$", "", v)): {"$type": "dimension", "$value": dim(v if v != "0" else "0px")} for k, v in old["radius"].items()}
sh = old["shadow"]
out["shadow"] = {n: {"$type": "shadow", "$value": shadow_layers(sh[o])} for n, o in
                 (("xs", "shadow-1"), ("sm", "shadow-2"), ("md", "shadow-3"), ("lg", "shadow-4"), ("accent", "shadow-forest"), ("inset", "shadow-inset"))}
mo = old["motion"]
out["motion"] = {
    "duration": {k.split("-")[1]: {"$type": "duration", "$value": {"value": int(v[:-2]), "unit": "ms"}} for k, v in mo.items() if k.startswith("dur-")},
    "ease": {k[5:]: {"$type": "cubicBezier", "$value": [float(x) for x in re.findall(r"[\d.]+", v)]} for k, v in mo.items() if k.startswith("ease-")},
}
lay = old["layout"]
out["layout"] = {"container": {k.split("-")[1]: {"$type": "dimension", "$value": dim(v)} for k, v in lay.items() if k.startswith("container-")},
                 "gutter": {"$type": "dimension", "$value": dim(lay["gutter"])}}

# gradients: stops convert, angle/shape stay in the CSS string
grad = {}
for k, css in old["gradient"].items():
    parts = split_top(css[css.index("(") + 1:css.rindex(")")])
    stops = []
    for p in parts[1:]:
        m = re.match(r"(var\(--[\w-]+\)|#[0-9A-Fa-f]{6})\s+(\d+)%", p)
        c = ref(m.group(1)) if m.group(1).startswith("var") else col(m.group(1))["$value"]
        stops.append({"color": c, "position": int(m.group(2)) / 100})
    grad[k.replace("grad-", "")] = {"$type": "gradient", "$value": stops, "$extensions": {"calliope-vox": {"css": css}}}
out["gradient"] = grad

# the brand group
art = {k: "../" + v for k, v in old["art"].items()}
out["brand"] = {"$description": "Identity and asset manifest. Holds no tokens.", "$extensions": {"calliope-vox": {
    "contract": "1", "name": "Audax OS", "wordmark": "AUDAX OS", "domain": "audax.earth", "lang": "en",
    "generatedBy": "examples/audax-earth/convert.py (from audax.earth brand/tokens.json)",
    "logos": {"primary": {"onLight": "../" + old["logo"]["onLight"][2], "onDark": "../" + old["logo"]["onForest"]},
              "minSize": {"screen": "32px", "print": "10mm"}},
    "fonts": {"stylesheet": "../assets/fonts/fonts.css", "licence": "SIL Open Font License"},
    "art": {"ground": "#ECEEED", "blend": "multiply",
            "defaults": {"cover": "crest", "chapter": "crest", "wash": "wave", "aside": "orbHalf"}, "items": art},
}}}

print(json.dumps(out, indent=2, ensure_ascii=False))
