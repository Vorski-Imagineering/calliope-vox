#!/usr/bin/env python3
"""Read, check and use a brand's tokens.json (the calliope-vox brand contract).

    python tokens.py check  brand/tokens.json [--base DIR]   # validate against the contract (--base: resolve file paths from DIR)
    python tokens.py fix    brand/tokens.json          # fill colour `components` from `hex`, rewrite the file
    python tokens.py css    brand/tokens.json          # print the CSS variables tools use
    python tokens.py get    brand/tokens.json role.brand   # print one resolved value
    python tokens.py art    brand/tokens.json          # list the brand's art keys and defaults

Also a module: `from tokens import Brand; b = Brand.load(path); b.hex("role.brand")`.

The format is DTCG 2025.10 plus the contract in docs/brand-contract.md. This file knows
nothing about any one brand: it reads roles (role.ink, role.brand ...), font families,
type styles and the `brand` extension block, and nothing else. Stdlib only.
"""
import json, re, sys
from pathlib import Path

CONTRACT = "1"
EXT = "calliope-vox"
REQUIRED_ROLES = ["ground", "ground-deep", "ink", "ink-body", "ink-muted", "rule", "brand", "cta", "link"]
OPTIONAL_ROLES = ["ground-alt", "surface", "ink-on-deep", "brand-on-deep", "cta-ink", "highlight",
                  "success", "warning", "danger", "info"]
REQUIRED_FAMILIES = ["display", "body", "mono"]
REQUIRED_STYLES = ["display", "h1", "h2", "h3", "body", "small", "overline"]
REQUIRED_BRAND = ["contract", "name", "wordmark", "domain", "lang", "logos"]
HEX = re.compile(r"^#[0-9A-F]{6}$")
ALIAS = re.compile(r"^\{([^{}]+)\}$")


class TokenError(Exception):
    pass


def _is_token(node):
    return isinstance(node, dict) and "$value" in node


class Brand:
    def __init__(self, data, path, base=None):
        self.data = data
        self.path = Path(path)
        self.base = Path(base) if base else self.path.parent   # paths in the file resolve from here
        self.ext = (data.get("brand", {}).get("$extensions", {}) or {}).get(EXT, {})

    @classmethod
    def load(cls, path, base=None):
        p = Path(path)
        return cls(json.loads(p.read_text(encoding="utf-8")), p, base)

    # ---------------------------------------------------------- lookup
    def node(self, dotted):
        cur = self.data
        for part in dotted.split("."):
            if not isinstance(cur, dict) or part not in cur:
                return None
            cur = cur[part]
        return cur

    def token(self, dotted, _seen=()):
        """The token at `dotted`, following aliases to a token with a literal value."""
        if dotted in _seen:
            raise TokenError(f"alias loop at {dotted}")
        n = self.node(dotted)
        if not _is_token(n):
            return None
        v = n["$value"]
        if isinstance(v, str) and ALIAS.match(v):
            t = self.token(ALIAS.match(v).group(1), _seen + (dotted,))
            if t is None:
                raise TokenError(f"{dotted}: alias {v} does not resolve")
            return t
        return n

    def value(self, dotted):
        t = self.token(dotted)
        return None if t is None else self.resolve(t["$value"])

    def resolve(self, v):
        """Resolve aliases inside a value (composites hold aliases per field)."""
        if isinstance(v, str):
            m = ALIAS.match(v)
            if m:
                t = self.token(m.group(1))
                if t is None:
                    raise TokenError(f"alias {v} does not resolve")
                return self.resolve(t["$value"])
            return v
        if isinstance(v, list):
            return [self.resolve(x) for x in v]
        if isinstance(v, dict) and "$ref" not in v:
            return {k: self.resolve(x) for k, x in v.items()}
        return v

    def hex(self, dotted, default=None):
        v = self.value(dotted)
        if v is None:
            return default
        return v["hex"] if isinstance(v, dict) and "hex" in v else default

    def alpha(self, dotted):
        v = self.value(dotted)
        return v.get("alpha", 1) if isinstance(v, dict) else 1

    def family(self, name):
        v = self.value(f"font.family.{name}")
        if v is None:
            return None
        return v if isinstance(v, list) else [v]

    def style(self, name):
        return self.value(f"type.style.{name}")

    def path_of(self, rel):
        return (self.base / rel).resolve()

    # ---------------------------------------------------------- derived
    def role(self, name):
        """Hex for a role, with the contract's fallbacks for optional roles."""
        h = self.hex(f"role.{name}")
        if h:
            return h
        fb = {"ground-alt": "ground", "surface": None, "ink-on-deep": None, "brand-on-deep": "brand",
              "cta-ink": None, "highlight": None}
        if name in fb:
            if fb[name]:
                return self.role(fb[name])
            return {"surface": "#FFFFFF", "ink-on-deep": "#FFFFFF", "cta-ink": "#FFFFFF"}.get(name)
        return None

    def art(self):
        a = self.ext.get("art", {}) or {}
        return {k: self.path_of(p) for k, p in (a.get("items") or {}).items()}

    def logo(self, ground="onLight"):
        p = (self.ext.get("logos", {}).get("primary", {}) or {}).get(ground)
        return self.path_of(p) if p else None

    # ---------------------------------------------------------- check
    def check(self, files=True):
        """Return (errors, warnings) as lists of strings."""
        errs, warns = [], []
        d = self.data

        def walk(node, trail):
            for k, v in node.items():
                if k.startswith("$") or not isinstance(v, dict):
                    continue
                here = trail + [k]
                if any(c in k for c in "{}."):
                    errs.append(f"{'.'.join(here)}: name has a forbidden character")
                if _is_token(v):
                    check_token(".".join(here), v)
                else:
                    walk(v, here)

        def check_token(name, t):
            v = t["$value"]
            if isinstance(v, str) and ALIAS.match(v):
                try:
                    if self.token(name) is None:
                        errs.append(f"{name}: alias {v} does not resolve")
                except TokenError as e:
                    errs.append(str(e))
                return
            if t.get("$type") == "color" and isinstance(v, dict):
                h = v.get("hex")
                if not h or not HEX.match(h):
                    errs.append(f"{name}: colour needs an uppercase six-digit hex (got {h!r})")
                elif v.get("components") and not _components_match(v["components"], h):
                    errs.append(f"{name}: components do not match hex {h} (run `tokens.py fix`)")
                elif not v.get("components"):
                    warns.append(f"{name}: no components (run `tokens.py fix`)")
            if t.get("$type") == "dimension" and isinstance(v, dict) and v.get("unit") not in ("px", "rem"):
                errs.append(f"{name}: dimension unit must be px or rem")

        walk({k: v for k, v in d.items() if k != "brand"}, [])

        b = d.get("brand")
        if not isinstance(b, dict) or not self.ext:
            errs.append(f"brand.$extensions.{EXT} is missing")
        else:
            if self.ext.get("contract") != CONTRACT:
                errs.append(f"contract version {self.ext.get('contract')!r}, this tool knows {CONTRACT!r}")
            for k in REQUIRED_BRAND:
                if k not in self.ext:
                    errs.append(f"brand extension: {k} is required")
            logos = (self.ext.get("logos", {}) or {}).get("primary", {}) or {}
            for g in ("onLight", "onDark"):
                if g not in logos:
                    errs.append(f"brand extension: logos.primary.{g} is required")
            if files:
                paths = [logos.get(g) for g in ("onLight", "onDark")]
                paths.append((self.ext.get("fonts") or {}).get("stylesheet"))
                paths += list(((self.ext.get("art") or {}).get("items") or {}).values())
                for p in filter(None, paths):
                    if not self.path_of(p).exists():
                        warns.append(f"file not found: {p} (looked in {self.base})")

        for r in REQUIRED_ROLES:
            if self.node(f"role.{r}") is None:
                errs.append(f"role.{r} is required")
        for r in (self.node("role") or {}):
            if not r.startswith("$") and r not in REQUIRED_ROLES + OPTIONAL_ROLES:
                warns.append(f"role.{r} is not a contract role (ignored by shared tools)")
        for f in REQUIRED_FAMILIES:
            if self.node(f"font.family.{f}") is None:
                errs.append(f"font.family.{f} is required")
        for s in REQUIRED_STYLES:
            st = self.node(f"type.style.{s}")
            if st is None:
                errs.append(f"type.style.{s} is required")
            elif st.get("$type") != "typography" and not isinstance(st.get("$value"), dict):
                errs.append(f"type.style.{s} must be a typography token")
        return errs, warns

    # ---------------------------------------------------------- fix
    def fill_components(self):
        n = [0]

        def walk(node):
            if isinstance(node, dict):
                if node.get("colorSpace") == "srgb" and "hex" in node and HEX.match(node["hex"]):
                    comps = _hex_components(node["hex"])
                    if node.get("components") != comps:
                        node["components"] = comps
                        n[0] += 1
                for v in node.values():
                    walk(v)
            elif isinstance(node, list):
                for v in node:
                    walk(v)
        walk(self.data)
        return n[0]

    # ---------------------------------------------------------- css
    def css(self):
        """CSS variables for the tools: roles, fonts, a few style values, art lift."""
        lines = [":root {"]
        for r in REQUIRED_ROLES + OPTIONAL_ROLES:
            h = self.role(r)
            if h:
                lines.append(f"  --c-{r}: {h};")
        for f in ("display", "body", "mono", "ui"):
            fam = self.family(f) or (self.family("body") if f == "ui" else None)
            if fam:
                lines.append(f"  --f-{f}: {', '.join(_quote_family(x) for x in fam)};")
        for name in REQUIRED_STYLES:
            st = self.style(name)
            if not st:
                continue
            size = _px(st.get("fontSize"))
            lines.append(f"  --s-{name}-weight: {_weight(st.get('fontWeight'))};")
            if size:
                lines.append(f"  --s-{name}-size: {size:g}px;")
                ls = _px(st.get("letterSpacing"))
                lines.append(f"  --s-{name}-tracking: {round((ls or 0) / size, 4):g}em;")
            if st.get("lineHeight") is not None:
                lines.append(f"  --s-{name}-leading: {st['lineHeight']};")
        ground = (self.ext.get("art") or {}).get("ground")
        lift = 1.0
        if ground and HEX.match(ground.upper()):
            lift = round(255 / min(_hex_components(ground.upper(), 255)), 3)
        lines.append(f"  --art-lift: {lift};")
        lines.append("}")
        return "\n".join(lines)


# ---------------------------------------------------------------- helpers
def _hex_components(h, scale=1):
    vals = [int(h[i:i + 2], 16) for i in (1, 3, 5)]
    return vals if scale == 255 else [round(v / 255, 4) for v in vals]


def _components_match(comps, h):
    try:
        return all(abs(a - b) < 0.002 for a, b in zip(comps, _hex_components(h)))
    except TypeError:
        return False


def _px(dim):
    if not isinstance(dim, dict):
        return None
    v, u = dim.get("value", 0), dim.get("unit")
    return v if u == "px" else v * 16 if u == "rem" else None


_WEIGHTS = {"thin": 100, "hairline": 100, "extra-light": 200, "ultra-light": 200, "light": 300, "normal": 400,
            "regular": 400, "book": 400, "medium": 500, "semi-bold": 600, "demi-bold": 600, "bold": 700,
            "extra-bold": 800, "ultra-bold": 800, "black": 900, "heavy": 900}


def _weight(w):
    return _WEIGHTS.get(w, w) if isinstance(w, str) else (w if w is not None else 400)


def _quote_family(name):
    generic = {"serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-monospace",
               "ui-sans-serif", "ui-serif", "-apple-system", "BlinkMacSystemFont"}
    return name if name in generic or name.startswith("-") else f'"{name}"'


def find_tokens(start):
    """Walk up from `start` looking for brand/tokens.json."""
    p = Path(start).resolve()
    for d in [p] + list(p.parents):
        for c in (d / "brand" / "tokens.json", d / "tokens.json"):
            if c.is_file():
                return c
    return None


# ---------------------------------------------------------------- cli
def main(argv):
    if len(argv) < 3 or argv[1] not in ("check", "fix", "css", "get", "art"):
        print(__doc__)
        return 2
    argv = list(argv)
    base = None
    if "--base" in argv:
        i = argv.index("--base"); base = argv[i + 1]; del argv[i:i + 2]
    cmd, path = argv[1], argv[2]
    b = Brand.load(path, base)
    if cmd == "check":
        errs, warns = b.check()
        for w in warns:
            print("warn ", w)
        for e in errs:
            print("ERROR", e)
        print(f"{'OK' if not errs else 'FAILED'}: {len(errs)} errors, {len(warns)} warnings")
        return 1 if errs else 0
    if cmd == "fix":
        n = b.fill_components()
        b.path.write_text(json.dumps(b.data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"filled {n} colour components in {b.path}")
        return 0
    if cmd == "css":
        print(b.css())
        return 0
    if cmd == "art":
        d = (b.ext.get("art") or {}).get("defaults", {})
        print("defaults:", ", ".join(f"{k}={v}" for k, v in d.items()) or "none")
        print("keys:", ", ".join(b.art()))
        return 0
    if cmd == "get":
        print(json.dumps(b.value(argv[3]), indent=2, ensure_ascii=False))
        return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
