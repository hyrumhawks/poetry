"""Build data/fractal7.js (the Septet of Septets viewer) from Nathan's drawio graphic.
Run from the Website folder:  python3 tools/build_fractal.py

Source graphic: ScriptureStudy/Revelation Structure Research/Chiasm and Revelation/Seven Fold Fractal of Revelation.drawio
  Box text is kept as written in the graphic (Nathan's ruling, Nov 22, 2026); only paste debris is cleaned
  (Word styling, "1** (16:2) —" markdown leftovers, missing spaces). Fixes to the graphic are listed in FIXES.
Scripture text: ScriptureStudy/Reference Library/JSON/Scriptures/
  Revelation: jst-revelation.json (KJV, with the JST where it differs; chapter 12 in JST numbering).
  Genesis: old-testament.json (KJV). D&C: doctrine-and-covenants.json.
The script stops if any box is missing or any reference doesn't resolve."""
import html, json, os, re, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SS = os.path.normpath(os.path.join(root, "..", ".."))
DRAWIO = os.path.join(SS, "Revelation Structure Research", "Chiasm and Revelation", "Seven Fold Fractal of Revelation.drawio")
SCR = os.path.join(SS, "Reference Library", "JSON", "Scriptures")

# ---------- scripture lookup ----------
rev = {c["chapter"]: {v["verse"]: v for v in c["verses"]} for c in json.load(open(os.path.join(SCR, "jst-revelation.json")))["chapters"]}
def book(file, name):
    for b in json.load(open(os.path.join(SCR, file)))["books"]:
        if b["book"] == name:
            return {c["chapter"]: {v["verse"]: v for v in c["verses"]} for c in b["chapters"]}
    sys.exit("no book " + name)
gen = book("old-testament.json", "Genesis")
dc = {s["section"]: {v["verse"]: v for v in s["verses"]} for s in json.load(open(os.path.join(SCR, "doctrine-and-covenants.json")))["sections"]}

def verses(ref):
    """'8:10-11' (Revelation), 'Gen 1:3-5', 'D&C 88:92-94' -> [[verse-ref, text, src]]"""
    m = re.fullmatch(r"(Gen |D&C )?(\d+):(\d+)(?:-(\d+))?", ref)
    if not m: sys.exit("bad ref " + ref)
    pre, ch, a = m.group(1) or "", int(m.group(2)), int(m.group(3)); b = int(m.group(4) or a)
    src = {"": rev, "Gen ": gen, "D&C ": dc}[pre]
    out = []
    for n in range(a, b + 1):
        v = src.get(ch, {}).get(n)
        if not v: sys.exit("missing verse " + ref + " v" + str(n))
        tag = ("JST" if v.get("jst") else "KJV") if pre == "" else ("KJV" if pre == "Gen " else "")
        out.append([f"{ch}:{n}", v["text"], tag])
    return out

def pretty(ref):  # en dash for display
    return ref.replace("-", "–")

# ---------- read the drawio ----------
def clean(v):
    v = html.unescape(v)
    v = re.sub(r"<style.*?</style>|<!--.*?-->", "", v, flags=re.S)
    v = re.sub(r"<br\s*/?>|</?div[^>]*>|</?p[^>]*>", "\n", v)
    v = html.unescape(re.sub(r"<[^>]+>", "", v))
    v = re.sub(r"[ \t\xa0]+", " ", v)
    return re.sub(r"\s*\n\s*", "\n", v).strip()

cells = []
src = open(DRAWIO, encoding="utf-8").read()
for m in re.finditer(r"<mxCell ([^>]*?)(/>|>(.*?)</mxCell>)", src, re.S):
    val = re.search(r'value="([^"]*)"', m.group(1))
    geo = re.search(r"<mxGeometry ([^>]*)", m.group(3) or "")
    if not val or not geo: continue
    g = {k: float((re.search(k + r'="([-\d.]+)"', geo.group(1)) or [0, 0])[1]) for k in ("x", "y", "width")}
    t = clean(val.group(1))
    if t: cells.append((g["y"], g["x"], g["width"], t))

def row(y, n=7, xmin=-10**9):
    """the seven 120-wide boxes whose top is y, left to right"""
    r = sorted([c for c in cells if abs(c[0] - y) <= 30 and 60 <= c[2] <= 400 and c[1] >= xmin], key=lambda c: c[1])
    if len(r) != n: sys.exit(f"row y={y}: found {len(r)} boxes, expected {n}")
    return [c[3] for c in r]

def title(y, x):
    r = [c[3] for c in cells if abs(c[0] - y) <= 15 and abs(c[1] - x) <= 60 and c[2] >= 500]
    if len(r) != 1: sys.exit(f"title y={y} x={x}: {r}")
    return r[0]

# ---------- fixes to the graphic (reported to Nathan) ----------
FIXES = [
    "Seven Thousand Years, boxes 5-7: labeled \"Day 5/6/7\" in the graphic; shown as Seal 5, 6, 7.",
    "Trumpet 5: reference 8:12 in the graphic (a copy of Trumpet 4's); shown as 9:1-12.",
    "4th Angel: reference \"D&C 88:100-10\" in the graphic; shown as D&C 88:100-101.",
    "Beatitudes: the graphic quotes a modern translation; the site shows the KJV/JST text.",
]
REF_FIX = {("trumpets", 5): "9:1-12", ("angels", 4): "D&C 88:100-101"}
LABEL_FIX = {("years", 5): "Seal 5", ("years", 6): "Seal 6", ("years", 7): "Seal 7"}

LEAD = re.compile(r"^(Day|Seal|Trumpet|Sign|Vial|Babylon|Vision|\d(?:st|nd|rd|th) Angel)\s*(\d?)\s*\**\s*")
REF_AT_END = re.compile(r"\s*((?:D&C )?\d+:\d+(?:-\d+)?)\s*$")
REF_IN_PARENS = re.compile(r"^\((\d+:\d+(?:-\d+)?)\)\s*—\s*")
CHURCHES = ["Ephesus", "Smyrna", "Pergamos", "Thyatira", "Sardis", "Philadelphia", "Laodicea"]

def parse(rid, i, t):
    """-> (label, text, ref) from one box"""
    ref = None
    if rid == "churches":
        label = CHURCHES[i - 1]; t = t[len(label):].strip()
    else:
        m = LEAD.match(t)
        if not m: sys.exit(f"{rid} {i}: no label in {t!r}")
        word, num = m.group(1), m.group(2) or str(i)
        label = word if "Angel" in word else f"{word} {num}"
        t = t[m.end():]
        mm = REF_IN_PARENS.match(t)
        if mm: ref, t = mm.group(1), t[mm.end():]
    if not ref:
        mm = REF_AT_END.search(t)
        if mm: ref, t = mm.group(1), t[:mm.start()]
    t = re.sub(r"\s*\n\s*", " ", t).strip()
    t = re.sub(r"\.(?=[A-Z])", ". ", t)          # "dimmed.8:12" style joins
    label = LABEL_FIX.get((rid, i), label)
    ref = REF_FIX.get((rid, i), ref)
    return label, t, ref

def box(rid, i, t, need_ref=True):
    label, text, ref = parse(rid, i, t)
    b = {"label": label, "text": text}
    if ref:
        b["ref"] = pretty(ref); b["verses"] = verses(ref)
    elif need_ref:
        sys.exit(f"{rid} {i}: no reference in {t!r}")
    return b

GEN_REFS = ["Gen 1:3-5", "Gen 1:6-8", "Gen 1:9-13", "Gen 1:14-19", "Gen 1:20-23", "Gen 1:24-31", "Gen 2:1-3"]

levels = []
# Seven Days (Genesis references added for the detail panel; the graphic has none)
days = []
for i, t in enumerate(row(80), 1):
    label, text, _ = parse("days", i, t)
    days.append({"label": label, "text": text, "ref": "Genesis " + pretty(GEN_REFS[i-1][4:]), "verses": verses(GEN_REFS[i-1])})
levels.append({"id": "days", "title": title(40, 0), "color": "--fx-ink", "boxes": days})

years = [box("years", i, t, need_ref=False) for i, t in enumerate(row(400), 1)]
levels.append({"id": "years", "title": title(360, 0), "color": "--fx-gold", "boxes": years,
               "source": {"ref": "D&C 77:6–7", "verses": verses("D&C 77:6-7")}})

SEPT = [("churches", 940, -720, 900), ("seals", 1260, -600, 1220), ("trumpets", 1580, -480, 1540), ("signs", 1900, -360, 1860),
        ("vials", 2220, -240, 2180), ("babylon", 2540, -120, 2500), ("visions", 2860, 0, 2820)]
COLORS = {"churches": "--fx-gold", "seals": "--fx-seal", "trumpets": "--fx-brass", "signs": "--fx-sapphire",
          "vials": "--fx-amethyst", "babylon": "--fx-sardius", "visions": "--fx-jasper"}
sept_names = row(720)
levels.append({"id": "septets", "title": title(680, 0), "color": "--fx-hi",
                "boxes": [{"label": n, "opens": SEPT[i][0]} for i, n in enumerate(sept_names)]})
for rid, y, x, ty in SEPT:
    bx = [box(rid, i, t) for i, t in enumerate(row(y, xmin=x - 10), 1)]
    levels.append({"id": rid, "title": title(ty, x), "color": COLORS[rid], "boxes": bx})
# y=3040 also holds the Rev 12 chiasm boxes (x<0); the angels are x>=0
ang_cells = sorted([c for c in cells if abs(c[0] - 3040) <= 30 and 60 <= c[2] <= 400 and c[1] >= 0], key=lambda c: c[1])
if len(ang_cells) != 7: sys.exit("angels")
angels = [box("angels", i, c[3]) for i, c in enumerate(ang_cells, 1)]
levels.append({"id": "angels", "title": title(3140, 0), "color": "--fx-ink", "boxes": angels,
               "source": {"ref": "D&C 88:108–110", "verses": verses("D&C 88:108-110")}})

# openers: which box fans into which row (as drawn in the graphic)
openers = {"days": [7, "years"], "years": [7, "septets"], "churches": [7, "seals"], "seals": [7, "trumpets"],
           "trumpets": [7, "signs"], "signs": [7, "vials"], "vials": [7, "babylon"], "babylon": [7, "visions"], "visions": [7, "angels"]}
for L in levels:
    if L["id"] in openers:
        n, to = openers[L["id"]]; L["boxes"][n-1]["opens"] = to

# ---------- External Sevens ----------
BEAT = ["1:3", "14:13", "16:15", "19:9", "20:6", "22:7", "22:14"]
beat_cells = sorted([c for c in cells if abs(c[0] - 2840) <= 30 and 60 <= c[2] <= 400 and c[1] < 0], key=lambda c: c[1])
if len(beat_cells) != 7: sys.exit("beatitudes")
beat = [{"label": f"Beatitude {i}", "ref": r, "verses": verses(r), "text": verses(r)[0][1]} for i, r in enumerate(BEAT, 1)]

ch_cells = sorted([c for c in cells if abs(c[0] - 3040) <= 30 and 60 <= c[2] <= 400 and c[1] < 0], key=lambda c: c[1])
if len(ch_cells) != 7: sys.exit("chiasm 12")
chi = []
for c in ch_cells:
    t = c[3]
    m = re.match(r"([A-G])\s*-\s*(\d+:\d+(?:-\d+)?)\s*(.*?)(?:\n?\1'\s*-\s*(\d+:\d+(?:-\d+)?)\s*\n?(.*))?$", t, re.S)
    if not m: sys.exit("chiasm parse " + repr(t))
    k, r1, t1, r2, t2 = m.groups()
    one = lambda s: re.sub(r"\s*\n\s*", " ", s or "").replace(" ,", ",").strip()
    item = {"label": k, "ref": pretty(r1), "text": one(t1), "verses": verses(r1)}
    if r2: item.update({"label2": k + "′", "ref2": pretty(r2), "text2": one(t2), "verses2": verses(r2)})
    chi.append(item)

external = {
    "title": title(2720, -850),
    "seventy": {"title": "Seventy Fold Chiastic Structure of Revelation", "note": "See its own page", "route": "chiasm"},
    "beatitudes": {"title": title(2800, -850), "boxes": beat},
    "chiasm12": {"title": title(3000, -850), "boxes": chi},
    "other": {"title": title(3200, -850), "items": [
        {"text": "Chapter 10 internal chiasm"},
        {"text": "12:7–11 vs 20:1–6: parallelism", "route": "poem/lamb-overcomes-dragon", "link": "The Lamb Overcomes the Dragon"},
        {"text": "The massive seven-part poem of 21:1–22:5", "route": "poem/new-jerusalem-wendland", "link": "Seven Revelations Concerning the New Jerusalem"}]},
}
if title(3240, -850) != "Chapter 10 Internal Chiasm; 12:7-11 vs 20:1-6 - Parallelism; Massive 7 Part Poem of 21:1-22:5;":
    sys.exit("other-poetry line changed in the graphic; update the build script")

data = {"title": title(0, 0), "source": "Seven Fold Fractal of Revelation (drawio), Hyrum W. Hawks", "fixes": FIXES,
        "levels": levels, "external": external}
n = sum(len(L["boxes"]) for L in levels)
assert n == 7 * 11, n
out = os.path.join(root, "data", "fractal7.js")
with open(out, "w", encoding="utf-8") as f:
    f.write("/* Built by tools/build_fractal.py from Nathan's drawio graphic. Don't edit by hand; edit the graphic or the script. */\n")
    f.write("window.SITE_DATA=window.SITE_DATA||{};SITE_DATA.fractal7=")
    json.dump(data, f, ensure_ascii=False, indent=1)
    f.write(";\n")
print(out, os.path.getsize(out) // 1024, "KB;", n, "boxes in", len(levels), "rows")
