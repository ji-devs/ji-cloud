#!/usr/bin/env python3
"""One-time import of the "ji-cloud architecture" whiteboard into the book.

Reads snapshot/*.jsonl and writes:
  - docs/assets/diagrams/<name>.drawio      (plain draw.io XML, intermediate)
  - docs/architecture/**.md                 (the pages)

Exporting the .drawio files to .drawio.svg is done by export.sh (draw.io CLI).
After the import, the .drawio.svg files are the source of truth; this script
is kept only as a record of how they were made.
"""
from __future__ import annotations

import glob
import html
import json
import os
import re
import sys
from xml.sax.saxutils import quoteattr

HERE = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.normpath(os.path.join(HERE, "..", "..", "docs"))
REPO = os.path.normpath(os.path.join(HERE, "..", "..", ".."))
DIAGRAMS = os.path.join(DOCS, "assets", "diagrams")
SECTION = "architecture"
BOARD_URL = "https://claude.ai/artifact/EAUwN6TjvoB33kfBXH6bWv"
COMMIT = "3f232e6"
STAMP = f"*Checked against the code at commit {COMMIT} (2026-12-17).*"
GITHUB = "https://github.com/ji-devs/ji-cloud"

# -----------------------------------------------------------------------------
# Snapshot
# -----------------------------------------------------------------------------

EL: dict[str, dict] = {}
for f in sorted(glob.glob(os.path.join(HERE, "snapshot", "*.jsonl"))):
    for line in open(f, encoding="utf-8"):
        if line.strip():
            d = json.loads(line)
            d.setdefault("page", "p1")
            EL[d["id"]] = d


def num(eid: str) -> int:
    return int(eid[1:])


def ids(page: str, *specs: str) -> list[str]:
    """Expand 'e45-e59' / 'e60' specs to the ids that exist on `page`."""
    out = []
    for spec in specs:
        if "-" in spec:
            a, b = spec.split("-")
            lo, hi = num(a), num(b)
            out += [k for k, v in EL.items() if v["page"] == page and lo <= num(k) <= hi]
        else:
            assert spec in EL and EL[spec]["page"] == page, spec
            out.append(spec)
    return sorted(set(out), key=num)


# -----------------------------------------------------------------------------
# Colours and text
# -----------------------------------------------------------------------------

INK = "#1F1F1F"
FILLS = {
    "#D8F0DE": "Rust code in this repo",
    "#DCE9FB": "TypeScript / Node code in this repo",
    "#ECECEC": "Managed or third-party service",
    "#FCEFC7": "Dev tooling and CI",
    "orange": None,  # label depends on the page
    "#FFFFFF": "Step or note",
}
ORANGE = "#FAD9A1"
ORANGE_LABEL = {"p7": "The draft/live pattern", "p8": "The live copy"}
SIZES = {"small": 14, "body": 16, "large": 28, "title": 48}


def darker(hex_: str, f: float = 0.78) -> str:
    h = hex_.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return "#%02X%02X%02X" % (int(r * f), int(g * f), int(b * f))


def fill_stroke(el: dict) -> tuple[str, str]:
    c = el.get("color", "#FFFFFF")
    if c == "orange":
        return ORANGE, darker(ORANGE, 0.72)
    if el.get("stroke") == "ink":
        return c, INK
    return c, darker(c)


def label_html(text: str) -> str:
    """Board inline marks -> draw.io HTML label (before attribute escaping)."""
    s = html.escape(text, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"(?<![\w*])\*(?=\S)(.+?)(?<=\S)\*(?![\w*])", r"<i>\1</i>", s)
    s = re.sub(r"`([^`]+)`", r'<font face="Courier New">\1</font>', s)
    lines = []
    for line in s.split("\n"):
        lines.append("• " + line[2:] if line.startswith("- ") else line)
    return "<br>".join(lines)


# -----------------------------------------------------------------------------
# Diagrams
# -----------------------------------------------------------------------------

DIAGRAM_SPECS = {
    # name: (page, [id specs])
    "architecture": ("p1", ["e1-e4", "e6", "e8-e15", "e18-e27", "e388", "e389", "e28", "e31", "e33", "e390-e393"]),
    "signed-iframe": ("p2", ["e45-e59"]),
    "auth-signing-in": ("p3", ["e69-e82"]),
    "auth-request-checks": ("p3", ["e84-e94"]),
    "environments-local-env": ("p4", ["e109-e117"]),
    "module-development-steps": ("p5", ["e123-e133"]),
    "module-development-runtime": ("p5", ["e135-e144"]),
    "crate-dependencies": ("p6", ["e156-e175"]),
    "database-model": ("p7", ["e184-e198", "e201-e207", "e470", "e471"]),
    "draft-and-live-lifecycle": ("p8", ["e212-e219"]),
    "api-contract-flow": ("p9", ["e232-e236"]),
    "module-framework-generics": ("p10", ["e264-e268"]),
    "module-framework-editor-phases": ("p10", ["e270-e274"]),
    "background-jobs": ("p11", ["e302-e339", "e520-e539"]),
    "route-map-request-flow": ("p12", ["e354-e360"]),
    "media-uploads-api": ("p15", ["e606-e614"]),
    "media-stock": ("p15", ["e616-e622"]),
    "media-web-images": ("p15", ["e624-e628"]),
    "billing-subscribe-flow": ("p16", ["e655-e663"]),
    "jig-codes-flow": ("p17", ["e704-e714"]),
    "build-and-deploy-flow": ("p18", ["e755-e759"]),
    "search-indexing": ("p19", ["e806-e814"]),
    "search-query": ("p19", ["e816-e824"]),
}

SIDE = {"left": (0, 0.5), "right": (1, 0.5), "top": (0.5, 0), "bottom": (0.5, 1)}
LEGEND_Y = 20
LEGEND_H = 30
CONTENT_TOP = LEGEND_Y + LEGEND_H + 30  # where the diagram's own content starts
CONTAINER_TITLE_DY = 28

# Boxes grown to fit their text: id -> extra height (px). Filled in after
# looking at the rendered PNGs (see the import report).
GROW: dict[str, int] = {}


def text_width(text: str, size: int) -> int:
    longest = max((len(l) for l in text.replace("**", "").split("\n")), default=0)
    return int(longest * size * 0.58) + 8


def bbox(el: dict) -> tuple[float, float, float, float]:
    t = el["type"]
    if t in ("shape", "container"):
        y0 = el["y"] - (CONTAINER_TITLE_DY if t == "container" else 0)
        return el["x"], y0, el["x"] + el["w"], el["y"] + el["h"] + GROW.get(el["id"], 0)
    if t == "text":
        size = SIZES[el.get("size", "body")]
        w = el.get("wrap") or text_width(el["text"], size)
        return el["x"], el["y"], el["x"] + w, el["y"] + size * 1.4
    if t == "arrow":
        pts = [p for p in (el["from"], el["to"]) if isinstance(p, list)]
        if not pts:
            return None
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        return min(xs), min(ys), max(xs), max(ys)
    raise ValueError(t)


def build_drawio(name: str) -> tuple[str, dict]:
    page, specs = DIAGRAM_SPECS[name]
    members = ids(page, *specs)
    els = [EL[i] for i in members]

    # Shift every box below a grown box down by the same amount (same column band).
    shift: dict[str, int] = {i: 0 for i in members}
    for gid, extra in GROW.items():
        if gid not in shift:
            continue
        g = EL[gid]
        for e in els:
            if e["type"] in ("shape", "container", "text") and e["id"] != gid and e["y"] >= g["y"] + g["h"]:
                if e["x"] < g["x"] + g["w"] and e["x"] + e.get("w", 0) > g["x"]:
                    shift[e["id"]] += extra

    boxes = [bbox(e) for e in els]
    boxes = [b for b in boxes if b]
    min_x = min(b[0] for b in boxes)
    min_y = min(b[1] for b in boxes)
    dx, dy = 20 - min_x, CONTENT_TOP - min_y

    def X(v): return round(v + dx)
    def Y(v, eid=None): return round(v + dy + (shift.get(eid, 0) if eid else 0))

    cells: list[str] = []
    counts = {"boxes": 0, "arrows": 0}

    # Legend: one chip per colour this diagram uses.
    used = []
    for e in els:
        if e["type"] == "shape":
            key = e.get("color", "#FFFFFF")
            if key not in used:
                used.append(key)
    order = ["#D8F0DE", "#DCE9FB", "#ECECEC", "#FCEFC7", "orange", "#FFFFFF"]
    lx = 20
    for i, key in enumerate(k for k in order if k in used):
        label = ORANGE_LABEL.get(page) if key == "orange" else FILLS[key]
        fake = {"color": key, "stroke": "ink" if key == "#FFFFFF" else None}
        fill, stroke = fill_stroke(fake)
        w = int(len(label) * 14 * 0.56) + 28
        style = (f"rounded=1;arcSize=8;absoluteArcSize=1;whiteSpace=wrap;html=1;fillColor={fill};"
                 f"strokeColor={stroke};fontSize=14;fontColor={INK};fontFamily=Helvetica;align=center;verticalAlign=middle;")
        cells.append(f'<mxCell id="legend-{i + 1}" value={quoteattr(html.escape(label, quote=False))} '
                     f'style="{style}" vertex="1" parent="1"><mxGeometry x="{lx}" y="{LEGEND_Y}" '
                     f'width="{w}" height="{LEGEND_H}" as="geometry"/></mxCell>')
        lx += w + 12

    # Board z-order: the board's `order` list (back to front) is ascending id order,
    # so draw containers first, then everything else by id.
    def sort_key(e):
        return (0 if e["type"] == "container" else 1, num(e["id"]))

    for e in sorted(els, key=sort_key):
        eid, t = e["id"], e["type"]
        if t == "container":
            counts["boxes"] += 1
            style = ("rounded=1;arcSize=14;absoluteArcSize=1;whiteSpace=wrap;html=1;fillColor=none;"
                     "strokeColor=#BDBDBD;strokeWidth=1.5;")
            cells.append(f'<mxCell id="{eid}" value="" style="{style}" vertex="1" parent="1">'
                         f'<mxGeometry x="{X(e["x"])}" y="{Y(e["y"], eid)}" width="{e["w"]}" '
                         f'height="{e["h"] + GROW.get(eid, 0)}" as="geometry"/></mxCell>')
            tstyle = (f"text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=top;"
                      f"fontSize=16;fontStyle=1;fontColor=#555555;fontFamily=Helvetica;whiteSpace=nowrap;")
            cells.append(f'<mxCell id="{eid}-title" value={quoteattr(label_html(e["text"]))} style="{tstyle}" '
                         f'vertex="1" parent="1"><mxGeometry x="{X(e["x"])}" y="{Y(e["y"] - CONTAINER_TITLE_DY, eid)}" '
                         f'width="{text_width(e["text"], 16)}" height="24" as="geometry"/></mxCell>')
        elif t == "shape":
            counts["boxes"] += 1
            size = SIZES[e.get("size", "body")]
            fill, stroke = fill_stroke(e)
            kind = e.get("kind", "rounded")
            if kind == "database":
                base = "shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=14;"
            elif kind == "rect":
                base = "rounded=0;"
            else:
                base = "rounded=1;arcSize=12;absoluteArcSize=1;"
            align = "left" if e.get("textAlign") == "left" else "center"
            style = (f"{base}whiteSpace=wrap;html=1;fillColor={fill};strokeColor={stroke};fontSize={size};"
                     f"fontColor={INK};fontFamily=Helvetica;align={align};verticalAlign=middle;"
                     f"spacingLeft=12;spacingRight=12;spacingTop=6;spacingBottom=6;")
            cells.append(f'<mxCell id="{eid}" value={quoteattr(label_html(e.get("text", "")))} style="{style}" '
                         f'vertex="1" parent="1"><mxGeometry x="{X(e["x"])}" y="{Y(e["y"], eid)}" '
                         f'width="{e["w"]}" height="{e["h"] + GROW.get(eid, 0)}" as="geometry"/></mxCell>')
        elif t == "text":
            counts["boxes"] += 1
            size = SIZES[e.get("size", "body")]
            bold = "fontStyle=1;" if size >= 28 else ""
            wrap = e.get("wrap")
            ws = "whiteSpace=wrap;" if wrap else "whiteSpace=nowrap;"
            w = wrap or text_width(e["text"], size)
            style = (f"text;html=1;strokeColor=none;fillColor=none;align=left;verticalAlign=top;"
                     f"fontSize={size};{bold}fontColor={INK};fontFamily=Helvetica;{ws}")
            cells.append(f'<mxCell id="{eid}" value={quoteattr(label_html(e["text"]))} style="{style}" '
                         f'vertex="1" parent="1"><mxGeometry x="{X(e["x"])}" y="{Y(e["y"], eid)}" '
                         f'width="{w}" height="{int(size * 1.4)}" as="geometry"/></mxCell>')
        elif t == "arrow":
            counts["arrows"] += 1
            style = [f"html=1;rounded=0;labelBackgroundColor=#FFFFFF;strokeColor={INK};fontSize=14;"
                     f"fontColor={INK};fontFamily=Helvetica;endFill=1;"]
            if e.get("dash"):
                style.append("dashed=1;")
            head = e.get("head")
            if head == "none":
                style.append("endArrow=none;")
            else:
                style.append("endArrow=classic;")
                if head == "both":
                    style.append("startArrow=classic;startFill=1;")
            src, dst = e["from"], e["to"]
            attrs, geo_inner = "", ""
            points_mode = isinstance(src, list) or isinstance(dst, list)
            if points_mode:
                style.insert(0, "edgeStyle=none;")
            else:
                style.insert(0, "edgeStyle=orthogonalEdgeStyle;")
            if isinstance(src, list):
                geo_inner += f'<mxPoint x="{X(src[0])}" y="{Y(src[1])}" as="sourcePoint"/>'
            else:
                attrs += f' source="{src}"'
            if isinstance(dst, list):
                geo_inner += f'<mxPoint x="{X(dst[0])}" y="{Y(dst[1])}" as="targetPoint"/>'
            else:
                attrs += f' target="{dst}"'
            fs, ts = e.get("fromSide"), e.get("toSide")
            if "bends" in e:
                mode, off = e["bends"]
                assert mode == "v"
                a, b = EL[src], EL[dst]
                acx, acy = a["x"] + a["w"] / 2, a["y"] + a["h"] / 2
                bcx = b["x"] + b["w"] / 2
                yy = acy + off
                fs = "bottom"
                ts = "top" if b["y"] > yy else "bottom"
                geo_inner += (f'<Array as="points"><mxPoint x="{X(acx)}" y="{Y(yy)}"/>'
                              f'<mxPoint x="{X(bcx)}" y="{Y(yy)}"/></Array>')
            if fs:
                ex, ey = SIDE[fs]
                style.append(f"exitX={ex};exitY={ey};exitDx=0;exitDy=0;")
            if ts:
                nx, ny = SIDE[ts]
                style.append(f"entryX={nx};entryY={ny};entryDx=0;entryDy=0;")
            value = quoteattr(label_html(e.get("label", "")))
            cells.append(f'<mxCell id="{eid}" value={value} style="{"".join(style)}" edge="1" parent="1"{attrs}>'
                         f'<mxGeometry relative="1" as="geometry">{geo_inner}</mxGeometry></mxCell>')

    xml = ('<mxfile host="ji-cloud board import" type="device">'
           f'<diagram id="{name}" name="{name}">'
           '<mxGraphModel dx="1600" dy="1200" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" '
           'arrows="1" fold="1" page="0" pageScale="1" pageWidth="1600" pageHeight="1200" math="0" '
           'shadow="0" background="#FFFFFF"><root><mxCell id="0"/><mxCell id="1" parent="0"/>'
           + "".join(cells) +
           "</root></mxGraphModel></diagram></mxfile>\n")
    counts["members"] = len(members)
    return xml, counts


# -----------------------------------------------------------------------------
# Markdown helpers
# -----------------------------------------------------------------------------

NOT_CODE = {"TypeScript", "PostgreSQL", "GitHub", "HubSpot", "SendGrid", "JavaScript", "MinIO",
            "WebAssembly", "Rust/WASM", "OAuth", "HttpOnly"}
PHRASES = [
    "cargo fmt --check", "cargo check + fmt", "cargo check", "cargo sqlx prepare",
    "cargo make local-main / local-iframe", "cargo make {env}-api", "cargo make {env}-pages",
    "gcloud run deploy", "gcloud functions deploy", "Authorization: Bearer", "Set-Cookie",
    "X-CSRF", "GET …/draft", "GenericState<RawData, Mode, Step, Base>", "BodyExt<Mode, Step>",
    "db::<asset>::authz()", "Endpoint::api_with_auth(path, req)",
]
TOKEN_RE = re.compile(r"[^\s(),;]+")


def is_code_token(tok: str) -> bool:
    core = tok.rstrip(".:,;")
    if core == "/":
        return True
    if not core or core in NOT_CODE:
        return False
    if re.fullmatch(r"[a-z_]+\.[a-z_]+", core) and not re.search(r"\.(org|com|io|net)$", core):
        return True
    if re.fullmatch(r"[A-Z][a-zA-Z]*/[A-Z][a-zA-Z]*", core):  # Rust/WASM style pairs
        return False
    if core.startswith(("/", "?", ".")) and len(core) > 1:
        return True
    if "/" in core and re.search(r"[a-z_]", core) and not re.fullmatch(r"[a-z]+/[a-z]+", core):
        return True
    if re.fullmatch(r"[a-z]+/[a-z]+", core):  # utils/paywall, backend/util …
        return core.split("/")[0] in {"utils", "backend", "frontend", "shared", "components", "entry",
                                      "module", "dev", "asset", "legacy", "build-utils"}
    if "_" in core and re.search(r"[A-Za-z]", core):
        return True
    if "::" in core or core.endswith("()"):
        return True
    if re.search(r"\.(rs|toml|json|js|mjs|yml|html|sql|png|gif|mp3|pdf|jpg|lock|sample)$", core):
        return True
    if re.search(r"[a-z][A-Z]", core) and not core.endswith("s") or re.fullmatch(r"[A-Z][a-z]+[A-Z]\w*", core):
        return core not in NOT_CODE and not re.fullmatch(r"[A-Z]+s", core)
    if "=" in core and re.search(r"[a-z]", core):
        return True
    return False


def codeify(text: str) -> str:
    """Wrap code-like tokens in backticks; words are never changed."""
    if not text:
        return text
    placeholders = []

    def stash(s):
        placeholders.append(s)
        return f"\x00{len(placeholders) - 1}\x00"

    for p in sorted(PHRASES, key=len, reverse=True):
        text = text.replace(p, stash(f"`{p}`"))
    text = re.sub(r"`[^`]+`", lambda m: m.group(0) if m.group(0).startswith("`\x00") else stash(m.group(0)), text)

    def repl(m):
        tok = m.group(0)
        if "\x00" in tok:
            return tok
        core = tok.rstrip(".:,;")
        trail = tok[len(core):]
        if core.endswith("-only") and is_code_token(core[:-5]):
            return stash(f"`{core[:-5]}`") + "-only" + trail
        if is_code_token(tok):
            return stash(f"`{core}`") + trail
        return tok

    text = TOKEN_RE.sub(repl, text)
    # Escape Markdown specials outside code.
    text = text.replace("*", r"\*").replace("<", "&lt;")
    return re.sub(r"\x00(\d+)\x00", lambda m: placeholders[int(m.group(1))], text)


GLOSSARY_TERMS = [  # (regex, anchor), longest first
    (r"JIG codes?", "jig-code"), (r"plan tiers?", "plan-tier"), (r"JIGs?", "jig"), (r"modules?", "module"),
    (r"assets?", "asset"), (r"playlists?", "playlist"), (r"courses?", "course"), (r"resources?", "resource"),
    (r"circles?", "circle"), (r"scopes?", "scope"),
]


class Glossary:
    """Links the first use of each glossary term on a page (outside code and links)."""

    def __init__(self, rel_to_glossary: str | None):
        self.rel = rel_to_glossary
        self.done: set[str] = set()

    def link(self, md: str) -> str:
        if not self.rel:
            return md
        parts = re.split(r"(`[^`]*`|\[[^\]]*\]\([^)]*\))", md)
        for i in range(0, len(parts), 2):
            seg = parts[i]
            for rx, anchor in GLOSSARY_TERMS:
                if anchor in self.done:
                    continue
                m = re.search(rf"(?<![\w/\-]){rx}(?![\w/\-])", seg, flags=re.I if anchor != "jig" else 0)
                if m:
                    if anchor == "jig-code" or anchor not in {"jig"} or True:
                        pass
                    seg = seg[:m.start()] + f"[{m.group(0)}]({self.rel}#{anchor})" + seg[m.end():]
                    self.done.add(anchor)
                    if anchor == "jig-code":
                        self.done.add("jig")  # the JIG in "JIG code" counts as a use
            parts[i] = seg
        return "".join(parts)


def note_parts(text: str, title: str | None) -> tuple[str, str]:
    m = re.match(r"\*\*(.+?)\*\*:\s*(.*)", text, flags=re.S)
    if title:
        return title, text
    if m:
        return m.group(1), m.group(2)
    m = re.match(r"\*\*(.+?)\*\*", text)
    if m:
        return m.group(1), text
    raise ValueError(f"note needs a title: {text[:40]}")


def admonition(kind: str, title: str, body_md: str) -> str:
    body = "\n".join(("    " + l) if l else "" for l in body_md.split("\n"))
    return f'!!! {kind} "{title}"\n{body}\n'


def md_inline(text: str, gl: Glossary | None = None) -> str:
    """Board text -> Markdown: bold kept, lines and bullets kept, code formatted."""
    out_lines = []
    for line in text.split("\n"):
        bullet = line.startswith("- ")
        body = line[2:] if bullet else line
        segs = re.split(r"(\*\*.+?\*\*)", body)
        md = "".join(f"**{codeify(s[2:-2])}**" if s.startswith("**") else codeify(s) for s in segs)
        if gl:
            md = gl.link(md)
        out_lines.append(("- " if bullet else "") + md)
    return out_lines


def lines_to_md(lines: list[str]) -> str:
    out, prev_bullet = [], False
    for l in lines:
        is_b = l.startswith("- ")
        if out and is_b and not prev_bullet:
            out.append("")
        out.append(l if is_b else l + ("  " if not is_b else ""))
        prev_bullet = is_b
    return "\n".join(x.rstrip() if i == len(out) - 1 else x for i, x in enumerate(out)).rstrip()


def table_md(eid: str, link_area: dict | None = None, anchors: bool = False) -> str:
    t = EL[eid]
    cols = sorted(t["cols"], key=lambda c: t["cols"][c]["at"])
    rows = sorted(t["rows"], key=lambda r: t["rows"][r]["at"])
    aligns = t.get("aligns", {})

    def cell(text, r, c):
        if not text:
            return ""
        if anchors and c == "c3":
            parts = re.split(r"( → |, | \+ |; )", text)
            md = "".join(p if re.fullmatch(r"( → |, | \+ |; )", p) else
                         (f"`{p}`" if p and " " not in p else codeify(p)) for p in parts)
        else:
            md = codeify(text)
        md = md.replace("|", r"\|")
        if anchors and c == cols[0] and r != rows[0]:
            md = f'<a id="{slug(text)}"></a>{md}'
        if link_area and c == "c2" and r != rows[0] and text in link_area:
            md = f"[{md}]({link_area[text]})"
        return md

    out = ["| " + " | ".join(cell(t["rows"][rows[0]].get(c, ""), rows[0], c) for c in cols) + " |"]
    out.append("|" + "|".join("---:" if aligns.get(c) == "right" else "---" for c in cols) + "|")
    for r in rows[1:]:
        out.append("| " + " | ".join(cell(t["rows"][r].get(c, ""), r, c) for c in cols) + " |")
    return "\n".join(out)


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def source_link(path: str, desc: str | None, missing: list) -> str | None:
    full = os.path.join(REPO, path.rstrip("/"))
    if not os.path.exists(full):
        missing.append(path)
        return None
    kind = "tree" if os.path.isdir(full) else "blob"
    link = f"[`{path}`]({GITHUB}/{kind}/sandbox/{path.rstrip('/')})"
    return f"- {link}" + (f" ({desc_md(desc)})" if desc else "")


# Identifiers the prompt formats as code in the source descriptions (section 8).
DESC_CODE = ["sign_url", "verify_signed_url", "asset_template", "can_view_unsigned_play_url", "is_iframe",
             "has_same_host_referrer", "check_login_token", "SessionMask", "TokenUserWithScope", "TokenUser",
             "EmailBasicUser", "authz", "UserScope", "impersonate", "sandbox_auth", "read_remote_target",
             "read_sql_proxy", "SettingsManager::new", "db_connect_options", "save", "wasm", "backend",
             "sqlx::migrate!", "live_up_to_date", "publish_draft_to_live", "clone_data", "clone_jig",
             "within_jig_limit", "create", "Create", "update_jigs", "ApiEndpoint", "GenericState", "Phase",
             "BodyExt", "Body", "spawn_cron_jobs", "migrate", "UPLOAD_EXPIRY_TIME", "webhook", "SpaPage",
             "spa_template", "ModuleKind", "media_key", "FileKind", "MediaLibrary", "ImageSize",
             "get_user_account_summary", "FREE_BASIC_JIG_LIMIT", "create_player_session_instance_token",
             "JIG_PLAYER_SESSION_VALID_DURATION_SECS", "jig_user_play", "jig_play", "Manager", "update_*",
             "search_*", "search", "browse"]


def desc_md(desc: str) -> str:
    if desc.startswith("one file per subject") or desc in ("every URL and bucket per environment",):
        return desc
    alt = "|".join(re.escape(w) for w in sorted(DESC_CODE, key=len, reverse=True))
    return re.sub(rf"(?<![\w`])({alt})(?![\w`])", r"`\1`", desc)


# -----------------------------------------------------------------------------
# Pages
# -----------------------------------------------------------------------------

# (board page, file under docs/architecture/, H1, nav group)
PAGES = [
    ("p1", "index.md", "Architecture", None),
    ("p2", "how-it-runs/signed-iframe.md", "Signed iframe", "How it runs"),
    ("p3", "how-it-runs/auth.md", "Auth", "How it runs"),
    ("p8", "how-it-runs/draft-and-live.md", "Draft and live", "How it runs"),
    ("p15", "how-it-runs/media-and-uploads.md", "Media and uploads", "How it runs"),
    ("p19", "how-it-runs/search.md", "Search", "How it runs"),
    ("p14", "product/glossary.md", "Glossary", "Product rules"),
    ("p16", "product/billing-and-plans.md", "Billing and plans", "Product rules"),
    ("p17", "product/jig-codes.md", "JIG codes and student play", "Product rules"),
    ("p12", "product/route-map.md", "Route map", "Product rules"),
    ("p9", "product/api-contract-map.md", "API contract map", "Product rules"),
    ("p6", "code/crate-dependencies.md", "Crate dependencies", "Code structure"),
    ("p7", "code/database-model.md", "Database model", "Code structure"),
    ("p10", "code/module-framework.md", "Module framework", "Code structure"),
    ("p5", "code/module-development.md", "Developing a module", "Code structure"),
    ("p4", "operations/environments.md", "Local, sandbox and release", "Operations"),
    ("p18", "operations/build-and-deploy.md", "Build and deploy", "Operations"),
    ("p11", "operations/background-jobs.md", "Background jobs", "Operations"),
    ("p13", "operations/risk-map.md", "Risk map", "Operations"),
]
BY_H1 = {h1: f for _, f, h1, _ in PAGES}
BY_PAGE = {p: (f, h1) for p, f, h1, _ in PAGES}

SOURCE_NOTES = {
    "stock": "This flow is described in the old setup notes; nothing in this repository runs it.",
    "cloudrun": "That Fastly fronts only the storage buckets comes from the old setup notes and a comment in `backend/pages/src/server.rs`.",
    "manual": "From the old setup notes.",
}

# Body items: ("h2", id) ("diagram", name) ("table", id) ("text", id)
# ("notes", [ids], {warn ids}, {id: title}) ("source", key) ("h3boxes", [ids])
# ("containers", [(container, box)]) ("bars",)
CFG = {
    "p1": dict(desc="e35", related=["Route map", "Build and deploy", "Crate dependencies"],
               body=[("diagram", "architecture"), ("source", "cloudrun"), ("next",)],
               sources=[("shared/rust/src/config.rs", "every URL and bucket per environment"),
                        ("backend/api/src/http.rs", "API app and route registration"),
                        ("backend/pages/src/server.rs", "comment explaining there is no load balancer in front of Cloud Run"),
                        ("backend/pages/templates/spa.html", "third-party scripts in the HTML shell"),
                        ("backend/fastly-purge/index.js", None), ("backend/screenshot/index.js", None),
                        ("Makefile.toml", "deploy targets")]),
    "p2": dict(desc="e41", related=["Auth", "JIG codes and student play", "Local, sandbox and release", "Risk map"],
               body=[("diagram", "signed-iframe"),
                     ("notes", ["e60", "e61", "e62", "e420", "e421", "e422"], {"e420", "e422"}, {})],
               sources=[("backend/ji_core/src/url_signature.rs", "sign_url, verify_signed_url"),
                        ("backend/api/src/share_url.rs", None),
                        ("backend/pages/src/templates/spa.rs", "asset_template, can_view_unsigned_play_url, is_iframe, has_same_host_referrer"),
                        ("backend/pages/src/db.rs", None),
                        ("frontend/apps/crates/components/src/player_popup/state.rs", None),
                        ("frontend/apps/crates/components/src/player_popup/dom.rs", None),
                        ("backend/api/migrations/20261014090000_add_asset_requires_signature.sql", None),
                        (".github/workflows/backend-pages.yml", "the stale path filter")]),
    "p3": dict(desc="e64", related=["Signed iframe", "API contract map", "Local, sandbox and release"],
               body=[("h2", "e68"), ("diagram", "auth-signing-in"), ("h2", "e83"), ("diagram", "auth-request-checks"),
                     ("text", "e95"), ("h2", "e96"),
                     ("notes", ["e97", "e98", "e99", "e100", "e430", "e431", "e432", "e433"], {"e99"}, {})],
               sources=[("backend/api/src/token.rs", "token and cookie creation, check_login_token, SessionMask"),
                        ("backend/api/src/extractor.rs", "TokenUser, TokenUserWithScope, EmailBasicUser, the bearer path"),
                        ("backend/api/src/http/endpoints/session.rs", None),
                        ("backend/api/src/http/endpoints/session/oauth.rs", None),
                        ("backend/api/src/jwk.rs", None), ("backend/api/src/db/jig.rs", "authz"),
                        ("shared/rust/src/domain/user.rs", "UserScope"),
                        ("frontend/apps/crates/utils/src/fetch.rs", None),
                        ("frontend/apps/crates/utils/src/storage.rs", None),
                        ("backend/api/src/http/endpoints/admin.rs", "impersonate"),
                        ("backend/api/src/http/endpoints/scheduler.rs", None),
                        ("backend/pages/src/server.rs", "sandbox_auth")]),
    "p4": dict(desc="e102", related=["Build and deploy", "Auth", "Signed iframe"],
               body=[("table", "e107"), ("h2", "e108"), ("diagram", "environments-local-env")],
               sources=[("shared/rust/src/config.rs", None),
                        ("backend/ji_core/src/settings.rs", "read_remote_target, read_sql_proxy, SettingsManager::new, db_connect_options"),
                        (".env.sample", None), ("frontend/apps/Makefile.toml", None),
                        ("frontend/apps/rollup.local.mjs", None), ("frontend/apps/rollup.sandbox.mjs", None),
                        ("frontend/apps/rollup.release.mjs", None), ("frontend/apps/rollup.common.mjs", None),
                        ("frontend/apps/crates/utils/src/init/settings.rs", None),
                        ("frontend/build-utils/dev-index.html", None), ("backend/api/README.md", None),
                        ("build-utils/package.json", "Cloud SQL proxy commands")]),
    "p5": dict(desc="e119", related=["Module framework", "Draft and live", "Background jobs", "Local, sandbox and release"],
               body=[("diagram", "module-development-steps"), ("h2", "e134"), ("diagram", "module-development-runtime"),
                     ("notes", ["e451"], set(), {})],
               sources=[("shared/rust/src/domain/module.rs", None),
                        ("shared/rust/src/domain/module/body/memory.rs", None),
                        ("frontend/elements/src/module/memory/", None),
                        ("frontend/apps/crates/entry/module/memory/edit/", None),
                        ("frontend/apps/crates/entry/module/memory/play/", None),
                        ("frontend/apps/crates/components/src/module/_common/edit/entry/actions.rs", "save"),
                        ("frontend/apps/crates/utils/src/iframe.rs", "all message enums"),
                        ("frontend/apps/crates/entry/asset/edit/src/edit/module_iframe/dom.rs", None),
                        ("frontend/apps/crates/entry/asset/play/src/jig/dom.rs", None),
                        ("frontend/apps/crates/entry/asset/play/src/jig/actions.rs", None),
                        ("frontend/available-app.mjs", None), ("frontend/apps/Cargo.toml", None),
                        (".github/workflows/frontend.yml", None)]),
    "p6": dict(desc="e151", related=["Architecture", "Module framework", "Risk map"],
               body=[("diagram", "crate-dependencies"),
                     ("notes", ["e176", "e177", "e178", "e179"], {"e177", "e178"},
                      {"e176": "Direct dependencies", "e178": "Lock files and toolchain", "e179": "Feature flags"})],
               sources=[("frontend/apps/Cargo.toml", "workspace members"),
                        ("shared/rust/Cargo.toml", "features wasm and backend"),
                        ("backend/api/Cargo.toml", None), ("backend/pages/Cargo.toml", None),
                        ("backend/ji_core/Cargo.toml", None), ("rust-toolchain.toml", None)]),
    "p7": dict(desc="e181", related=["Draft and live", "Glossary", "Billing and plans", "Search"],
               body=[("diagram", "database-model"), ("notes", ["e199", "e200"], {"e199", "e200"}, {})],
               sources=[("backend/api/migrations/", "the schema is what all 209 migrations produce; to see it, run them in order against an empty Postgres"),
                        ("backend/api/src/db.rs", "sqlx::migrate! at startup"),
                        ("backend/api/migrations/20220916183631_add-asset-up-to-date-flag.sql", "the live_up_to_date triggers"),
                        ("backend/api/migrations/20230529201658_rename_course_to_playlist.sql", None),
                        ("backend/api/migrations/20230602140256_rename_pro_dev_to_course.sql", None)]),
    "p8": dict(desc="e209", related=["Database model", "Search", "Billing and plans", "Developing a module"],
               body=[("diagram", "draft-and-live-lifecycle"), ("h2", "e220"), ("h3boxes", ["e221", "e222"]),
                     ("h2", "e223"),
                     ("notes", ["e224", "e225", "e226", "e227"], {"e224", "e225", "e226", "e227"},
                      {"e224": "Live row ids change", "e225": "Stable ids", "e226": "Publish checks",
                       "e227": "Triggers, not Rust"})],
               sources=[("backend/api/src/db/jig.rs", "create, publish_draft_to_live, clone_data, clone_jig, within_jig_limit"),
                        ("shared/rust/src/api/endpoints/jig.rs", "the lifecycle doc comment on Create"),
                        ("backend/api/migrations/20220916183631_add-asset-up-to-date-flag.sql", None),
                        ("backend/api/src/algolia.rs", "update_jigs"), ("backend/api/src/db/playlist.rs", None),
                        ("backend/api/src/db/course.rs", None), ("backend/api/src/db/resource.rs", None)]),
    "p9": dict(desc="e229", related=["Auth", "Route map", "Crate dependencies"],
               body=[("diagram", "api-contract-flow"), ("table", "e237"), ("h2", "e238"), ("bars",),
                     ("notes", ["e254", "e496", "e497"], {"e254", "e497"}, {})],
               sources=[("shared/rust/src/api/endpoints.rs", "ApiEndpoint"), ("shared/rust/src/api/endpoints/", None),
                        ("backend/api/src/http/endpoints/", None), ("backend/api/src/extractor.rs", None)]),
    "p10": dict(desc="e261", related=["Developing a module", "Database model", "Risk map"],
                body=[("diagram", "module-framework-generics"), ("h2", "e269"), ("diagram", "module-framework-editor-phases"),
                      ("h2", "e275"), ("containers", [("e276", "e278"), ("e277", "e279")]),
                      ("h2", "e280"), ("text", "e281"), ("notes", ["e282"], {"e282"}, {})],
                sources=[("frontend/apps/crates/components/src/module/_common/edit/entry/state.rs", "GenericState, Phase"),
                         ("frontend/apps/crates/components/src/module/_common/edit/entry/README.md", None),
                         ("frontend/apps/crates/components/src/module/_common/play/entry/state.rs", None),
                         ("frontend/apps/crates/components/src/module/_groups/cards/", None),
                         ("frontend/apps/crates/components/src/module/_groups/design/", None),
                         ("shared/rust/src/domain/module/body.rs", "Body, BodyExt"),
                         ("frontend/apps/crates/entry/module/memory/edit/src/state.rs", "how one module fills in the generics")]),
    "p11": dict(desc="e301", related=["Search", "Media and uploads", "Billing and plans", "Build and deploy", "Auth"],
                body=[("diagram", "background-jobs"), ("source", "stock"), ("notes", ["e344"], set(), {})],
                sources=[("backend/api/src/http/endpoints/scheduler.rs", None),
                         ("backend/api/src/algolia.rs", "spawn_cron_jobs, migrate"), ("backend/api/src/translate.rs", None),
                         ("backend/api/src/service/upload/cleaner.rs", None),
                         ("backend/ji_core/src/config.rs", "UPLOAD_EXPIRY_TIME"), ("backend/screenshot/index.js", None),
                         ("frontend/apps/crates/utils/src/screenshot.rs", None), ("backend/fastly-purge/index.js", None),
                         ("Makefile.toml", "function triggers"), ("backend/api/src/http/endpoints/billing.rs", "webhook"),
                         ("backend/api/src/trending.rs", None), ("backend/api/src/main.rs", None),
                         ("backend/api/Dockerfile", "the leftover media-watch targets")]),
    "p12": dict(desc="e351", related=["Architecture", "Signed iframe", "Local, sandbox and release"],
                body=[("diagram", "route-map-request-flow"), ("table", "e361"),
                      ("notes", ["e551", "e552", "e553"], set(), {})],
                sources=[("backend/pages/src/server/routes.rs", None),
                         ("backend/pages/src/templates/spa.rs", "SpaPage, spa_template"),
                         ("backend/pages/templates/spa.html", None), ("backend/pages/src/templates/passthrough.rs", None),
                         ("backend/pages/src/server.rs", None), ("frontend/apps/crates/utils/src/routes.rs", None),
                         ("frontend/apps/rollup.local.mjs", None)]),
    "p13": dict(desc="e371", related=["Build and deploy", "Crate dependencies", "API contract map"],
                body=[("table", "e372")],
                sources=[(".github/workflows/", None), ("backend/api/tests/integration/", None),
                         ("backend/api/.sqlx/", None), ("backend/pages/.sqlx/", None), ("rust-toolchain.toml", None),
                         ("frontend/apps/crates/utils/src/paywall/checks.rs", None),
                         ("frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs", None),
                         ("shared/rust/src/domain/module.rs", "ModuleKind")]),
    "p14": dict(desc="e571", related=["Database model", "Billing and plans"],
                body=[("table", "e572")],
                sources=[("shared/rust/src/domain/", "one file per subject: asset, jig, module, playlist, course, resource, circle, user, billing, session")]),
    "p15": dict(desc="e601", related=["Background jobs", "Architecture", "Search"],
                body=[("h2", "e605"), ("diagram", "media-uploads-api"), ("h2", "e615"), ("diagram", "media-stock"),
                      ("source", "stock"), ("h2", "e623"), ("diagram", "media-web-images"),
                      ("notes", ["e629", "e630", "e631", "e632"], set(), {})],
                sources=[("shared/rust/src/media.rs", "media_key, FileKind, MediaLibrary"),
                         ("backend/api/src/service/upload.rs", None), ("backend/api/src/service/s3.rs", None),
                         ("backend/api/src/service/storage.rs", None), ("backend/api/src/image_ops.rs", None),
                         ("shared/rust/src/domain/image.rs", "ImageSize"), ("backend/ji_core/src/config.rs", "size limits"),
                         ("backend/api/src/http/endpoints/image.rs", None), ("backend/api/src/http/endpoints/media.rs", None),
                         ("backend/api/src/http/endpoints/search.rs", None), ("backend/api/src/db/media.rs", None),
                         ("backend/api/src/image_search.rs", None)]),
    "p16": dict(desc="e651", related=["JIG codes and student play", "Draft and live", "Risk map", "Database model"],
                body=[("diagram", "billing-subscribe-flow"), ("h2", "e664"), ("table", "e665"),
                      ("notes", ["e666", "e667", "e668", "e669"], {"e666"}, {})],
                sources=[("shared/rust/src/domain/billing.rs", "plan types, prices, trial lengths, tiers"),
                         ("backend/api/src/http/endpoints/billing.rs", None), ("backend/api/src/http/endpoints/account.rs", None),
                         ("backend/api/src/db/account.rs", "get_user_account_summary, the tier override"),
                         ("backend/api/src/db/jig.rs", "within_jig_limit"), ("shared/rust/src/domain/jig.rs", "FREE_BASIC_JIG_LIMIT"),
                         ("frontend/apps/crates/utils/src/paywall/checks.rs", None),
                         ("frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs", None)]),
    "p17": dict(desc="e701", related=["Signed iframe", "Billing and plans", "Auth"],
                body=[("diagram", "jig-codes-flow"), ("h2", "e715"), ("notes", ["e716", "e717", "e718"], set(), {})],
                sources=[("shared/rust/src/domain/jig/codes.rs", None), ("backend/api/src/http/endpoints/jig/codes.rs", None),
                         ("backend/api/src/db/jig/codes.rs", None),
                         ("backend/api/src/token.rs", "create_player_session_instance_token"),
                         ("shared/rust/src/config.rs", "JIG_PLAYER_SESSION_VALID_DURATION_SECS"),
                         ("frontend/apps/crates/entry/kids/", None), ("frontend/apps/crates/entry/classroom/", None),
                         ("frontend/apps/crates/components/src/share_asset/", None),
                         ("backend/api/src/db/jig.rs", "jig_play, jig_user_play")]),
    "p18": dict(desc="e751", related=["Local, sandbox and release", "Background jobs", "Risk map"],
                body=[("diagram", "build-and-deploy-flow"), ("table", "e760"),
                      ("notes", ["e761"], {"e761"}, {}), ("notes", ["e762"], set(), {}), ("source", "manual"),
                      ("notes", ["e763"], {"e763"}, {})],
                sources=[(".github/workflows/", None), ("Makefile.toml", None), ("backend/api/Dockerfile", None),
                         ("backend/pages/Dockerfile", None), ("frontend/apps/Makefile.toml", None), ("firebase.json", None)]),
    "p19": dict(desc="e801", related=["Background jobs", "Draft and live", "Database model"],
                body=[("h2", "e805"), ("diagram", "search-indexing"), ("h2", "e815"), ("diagram", "search-query"),
                      ("notes", ["e825", "e826", "e827", "e828"], {"e827"}, {})],
                sources=[("backend/api/src/algolia.rs", "Manager, the update_* and search_* functions, migrate"),
                         ("backend/api/src/algolia/migration.rs", None), ("backend/api/src/http/endpoints/search.rs", None),
                         ("backend/api/src/http/endpoints/jig.rs", "search and browse"), ("backend/api/src/trending.rs", None),
                         ("frontend/apps/crates/utils/src/algolia_events.rs", None)]),
}

RISK_LINKS = {
    "Frontend apps and modules": "Developing a module", "Saved module data": "Module framework",
    "Database triggers": "Database model", "Shipping order": "Build and deploy",
    "Pages deploy trigger": "Build and deploy", "Backend API": "API contract map", "Plan limits": "Billing and plans",
    "Draft / live publish": "Draft and live", "Toolchain": "Crate dependencies", "Naming history": "Database model",
    "Legacy JIGs": "Route map", "Stale docs": "API contract map", "ModuleKind numbers": "Module framework",
    "Dead code": "Crate dependencies",
}
NEXT_GROUPS = ["How it runs", "Product rules", "Code structure", "Operations"]


def rel(from_file: str, to_file: str) -> str:
    return os.path.relpath(to_file, os.path.dirname(from_file) or ".")


def first_sentence(text: str) -> str:
    m = re.match(r"(.+?[.!?])(\s|$)", text, flags=re.S)
    return m.group(1) if m else text


def render_page(page: str, missing: list) -> tuple[str, str, list]:
    f, h1 = BY_PAGE[page]
    cfg = CFG[page]
    gl = Glossary(None if page == "p14" else rel(f, BY_H1["Glossary"]))
    out = []
    has_diagram = any(b[0] == "diagram" for b in cfg["body"])
    if has_diagram:
        out.append("---\nhide:\n  - toc\n---\n")
    out.append(f"# {h1}\n")
    desc = lines_to_md(md_inline(EL[cfg["desc"]]["text"], gl))
    out.append(desc + "\n")
    related = " · ".join(f"[{r}]({rel(f, BY_H1[r])})" for r in cfg["related"])
    out.append(f"Related: {related}\n")
    first_diagram = True
    current_h2 = None
    diagrams_used = []
    for item in cfg["body"]:
        kind = item[0]
        if kind == "h2":
            current_h2 = EL[item[1]]["text"]
            out.append(f"## {current_h2}\n")
        elif kind == "diagram":
            name = item[1]
            diagrams_used.append(name)
            alt = f"{h1}: {current_h2}" if current_h2 else h1
            path = rel(f, f"../assets/diagrams/{name}.drawio.svg")
            out.append(f"[![{alt}]({path})]({path})\n")  # click opens the SVG at full size
            if first_diagram:
                out.append("*Editable: open the .drawio.svg file in draw.io.*\n")
                first_diagram = False
        elif kind == "table":
            if page == "p13":
                links = {k: rel(f, BY_H1[v]) for k, v in RISK_LINKS.items()}
                out.append(table_md(item[1], link_area=links) + "\n")
            elif page == "p14":
                out.append(table_md(item[1], anchors=True) + "\n")
            else:
                out.append(table_md(item[1]) + "\n")
        elif kind == "text":
            out.append(lines_to_md(md_inline(EL[item[1]]["text"])) + "\n")
        elif kind == "notes":
            _, nids, warns, titles = item
            for nid in nids:
                title, body = note_parts(EL[nid]["text"], titles.get(nid))
                body_md = lines_to_md(md_inline(body, gl))
                if nid == "e451":  # checklist: title is the bold first line, the bullets are the body
                    lines = EL[nid]["text"].split("\n")
                    title = lines[0].strip("*")
                    body_md = lines_to_md(md_inline("\n".join(lines[1:]), gl))
                out.append(admonition("warning" if nid in warns else "note", title, body_md))
        elif kind == "source":
            out.append(admonition("note", "Source", SOURCE_NOTES[item[1]]))
        elif kind == "h3boxes":
            for bid in item[1]:
                lines = EL[bid]["text"].split("\n")
                out.append(f"### {lines[0].strip('*')}\n")
                out.append(lines_to_md(md_inline("\n".join(lines[1:]))) + "\n")
        elif kind == "containers":
            for cid, bid in item[1]:
                out.append(f"### {EL[cid]['text']}\n")
                out.append(lines_to_md(md_inline(EL[bid]["text"])) + "\n")
        elif kind == "bars":
            rows = [("e239", "e241"), ("e242", "e244"), ("e245", "e247"), ("e248", "e250"),
                    ("e251", "e253"), ("e490", "e492"), ("e493", "e495")]
            t = ["| Check | Handlers |", "|---|---:|"]
            t += [f"| {codeify(EL[a]['text'])} | {EL[b]['text']} |" for a, b in rows]
            out.append("\n".join(t) + "\n")
        elif kind == "next":
            out.append("## Where to go next\n")
            for g in NEXT_GROUPS:
                out.append(f"**{g}**\n")
                for p2, f2, h2, grp in PAGES:
                    if grp == g:
                        sent = first_sentence(EL[CFG[p2]["desc"]]["text"])
                        out.append(f"- [{h2}]({rel(f, f2)}): {lines_to_md(md_inline(sent))}")
                out.append("")
    out.append("## Where this lives in the code\n")
    for path, desc in cfg["sources"]:
        line = source_link(path, desc, missing)
        if line:
            out.append(line)
    out.append("")
    out.append(STAMP + "\n")
    if page == "p1":
        out.append("## About\n")
        out.append(f"This section was ported from an [architecture whiteboard]({BOARD_URL}). "
                   "The `.drawio.svg` files in `documentation/docs/assets/diagrams/` are now the source of truth for "
                   "the diagrams: edit them in draw.io.\n")
    return f, "\n".join(out).rstrip() + "\n", diagrams_used


def main() -> None:
    os.makedirs(DIAGRAMS, exist_ok=True)
    report = {"diagrams": {}, "missing_sources": {}}
    for name in DIAGRAM_SPECS:
        xml, counts = build_drawio(name)
        open(os.path.join(DIAGRAMS, f"{name}.drawio"), "w", encoding="utf-8").write(xml)
        report["diagrams"][name] = counts
    for page, f, h1, _ in PAGES:
        missing: list = []
        fname, md, _ = render_page(page, missing)
        dest = os.path.join(DOCS, SECTION, fname)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        open(dest, "w", encoding="utf-8").write(md)
        if missing:
            report["missing_sources"][page] = missing
    json.dump(report, sys.stdout, indent=1)
    print()


if __name__ == "__main__":
    main()
