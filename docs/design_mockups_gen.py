"""Song screen v2: waveform track on top, chords, settings, video player at the bottom."""
import json, math, os, random

ROOT = os.path.join(os.path.dirname(__file__), "project")

BG, S1, S2, LINE = "#0B0B0F", "#15151C", "#1D1D27", "#2A2A36"
TEXT, MUTE, ACC, ACC_INK = "#F4F4F7", "#9898AB", "#FFB547", "#1C1300"
FAM = "Inter"
FONTS = "family=Inter:wght@400;500;600;700&amp;family=Space+Grotesk:wght@500;600;700"
H = "font-family:'Space Grotesk',sans-serif"
I = "font-family:Inter,sans-serif"

ICONS = {
    "back": '<path d="M15 18l-6-6 6-6"/>',
    "heart": '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
    "more": '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    "down": '<path d="M7 10l5 5 5-5"/>',
    "play": '<path d="M8 5l11 7-11 7z"/>',
    "pause": '<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"/>',
    "rw": '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    "ff": '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    "vol": '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    "loop": '<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    "lane": '<path d="M3 12h3M9 6v12M14 9v6M19 4v16"/>',
    "grid": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 12h18M9 4v16M15 4v16"/>',
    "tune": '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    "right": '<path d="M9 6l6 6-6 6"/>',
}


def icon(name, size=22, color="currentColor", sw=2, fill="none", label=None):
    aria = f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'
    return (f'<svg {aria} width="{size}" height="{size}" viewBox="0 0 24 24" fill="{fill}" stroke="{color}" '
            f'stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg>')


# frets low E..high e (None = muted), fingers, base fret, barre (fret, from string, to string)
CHORDS = {
    "Em": ([0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0], 1, None),
    "G": ([3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3], 1, None),
    "D": ([None, None, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2], 1, None),
    "A": ([None, 0, 2, 2, 2, 0], [0, 0, 1, 2, 3, 0], 1, None),
    "C": ([None, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0], 1, None),
    "Em·2": ([None, None, 2, 4, 5, 3], [0, 0, 1, 3, 4, 2], 2, None),
    "Em·7": ([None, 7, 9, 9, 8, 7], [0, 1, 3, 4, 2, 1], 7, (7, 1, 5)),
    "Em·12": ([12, 14, 14, 12, 12, 12], [1, 3, 4, 1, 1, 1], 12, (12, 0, 5)),
}


def diagram(key, w=78, active=False, frets_shown=4):
    frets, fingers, base, barre = CHORDS[key]
    ink = ACC if active else TEXT
    padl, padr, top = w * 0.17, w * 0.07, w * 0.24
    gw = w - padl - padr
    sx = gw / 5
    gh = w * 1.0
    fy = gh / frets_shown
    Ht = top + gh + w * 0.06
    yf = lambda f: top + (f - base + 0.5) * fy
    o = [f'<svg role="img" aria-label="{key.split("·")[0]} chord diagram" width="{w:.0f}" height="{Ht:.0f}" viewBox="0 0 {w:.1f} {Ht:.1f}">']
    o.append(f'<rect x="{padl:.1f}" y="{top:.1f}" width="{gw:.1f}" height="{gh:.1f}" rx="3" fill="#ffffff" fill-opacity=".035"/>')
    for i in range(1, frets_shown + 1):
        y = top + i * fy
        o.append(f'<line x1="{padl:.1f}" x2="{padl+gw:.1f}" y1="{y:.1f}" y2="{y:.1f}" stroke="{LINE}" stroke-width="1.2"/>')
    if base == 1:
        o.append(f'<rect x="{padl-1:.1f}" y="{top-3.5:.1f}" width="{gw+2:.1f}" height="4" rx="2" fill="{TEXT}"/>')
    else:
        o.append(f'<line x1="{padl:.1f}" x2="{padl+gw:.1f}" y1="{top:.1f}" y2="{top:.1f}" stroke="{LINE}" stroke-width="1.2"/>')
        o.append(f'<text x="{padl-5:.1f}" y="{top+fy*0.62:.1f}" font-size="{w*0.12:.1f}" font-family="{FAM}" font-weight="600" fill="{MUTE}" text-anchor="end">{base}fr</text>')
    for s in range(6):
        x = padl + s * sx
        o.append(f'<line x1="{x:.1f}" x2="{x:.1f}" y1="{top:.1f}" y2="{top+gh:.1f}" stroke="#8a8a9c" stroke-opacity=".75" stroke-width="{1.9 - s*0.18:.2f}"/>')
    r = sx * 0.4
    if barre:
        bf, a, b = barre
        o.append(f'<rect x="{padl+a*sx-r:.1f}" y="{yf(bf)-r:.1f}" width="{(b-a)*sx+2*r:.1f}" height="{2*r:.1f}" rx="{r:.1f}" fill="{ink}"/>')
        o.append(f'<text x="{padl+a*sx:.1f}" y="{yf(bf)+r*0.42:.1f}" font-size="{r*1.15:.1f}" font-family="{FAM}" font-weight="700" fill="{BG}" text-anchor="middle">1</text>')
    for s, (f, fg) in enumerate(zip(frets, fingers)):
        x = padl + s * sx
        if f is None:
            o.append(f'<text x="{x:.1f}" y="{top-6:.1f}" font-size="{w*0.13:.1f}" font-family="{FAM}" fill="{MUTE}" text-anchor="middle">×</text>')
        elif f == 0:
            o.append(f'<circle cx="{x:.1f}" cy="{top-9:.1f}" r="{w*0.035:.1f}" fill="none" stroke="{MUTE}" stroke-width="1.3"/>')
        elif barre and f == barre[0]:
            continue
        else:
            o.append(f'<circle cx="{x:.1f}" cy="{yf(f):.1f}" r="{r:.1f}" fill="{ink}"/>')
            o.append(f'<text x="{x:.1f}" y="{yf(f)+r*0.42:.1f}" font-size="{r*1.15:.1f}" font-family="{FAM}" font-weight="700" fill="{BG}" text-anchor="middle">{fg}</text>')
    o.append("</svg>")
    return "".join(o)


def page(title, body, w=390, h=844):
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?{FONTS}&amp;display=swap">
<style>
body{{margin:0}}
a{{color:inherit;text-decoration:none}}
button{{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer}}
</style>
</helmet>
<div style="width:{w}px;height:{h}px;box-sizing:border-box;background:{BG};overflow:hidden;position:relative;display:flex;flex-direction:column;{I}">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
"""


# ---------------------------------------------------------------- shared pieces
def header():
    return f"""<header style="display:flex;align-items:center;gap:4px;padding:14px 8px 6px">
  <button aria-label="Back" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:{TEXT}">{icon('back', 24)}</button>
  <div style="flex:1;min-width:0">
    <div style="color:{TEXT};font-weight:700;font-size:17px">Wonderwall</div>
    <div style="color:{MUTE};font-size:13px;margin-top:1px">Oasis · F♯m · 88 BPM</div>
  </div>
  <button aria-label="Save" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:{TEXT}">{icon('heart', 21)}</button>
  <button aria-label="More" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:{TEXT}">{icon('more', 22, TEXT, 2.4)}</button>
</header>"""


def pill(label, on=False, caret=True, w=None):
    col = ACC if on else TEXT
    ring = f"box-shadow:inset 0 0 0 1.5px {ACC};" if on else ""
    width = f"flex:0 0 {w}px;" if w else "flex:1;"
    car = icon('down', 14, MUTE, 2.2) if caret else ""
    return (f'<button style="{width}height:36px;border-radius:11px;background:{S1};{ring}display:flex;align-items:center;'
            f'justify-content:center;gap:3px;color:{col};font-weight:600;font-size:13px">{label}{car}</button>')


def toolbar(view="lane"):
    seg = (f'<div role="group" aria-label="View" style="flex:0 0 76px;height:36px;border-radius:11px;background:{S1};display:flex;padding:3px;box-sizing:border-box">'
           f'<button aria-label="Track view" style="flex:1;border-radius:8px;display:flex;align-items:center;justify-content:center;{"background:" + S2 + ";" if view == "lane" else ""}color:{TEXT if view == "lane" else MUTE}">{icon("lane", 17)}</button>'
           f'<button aria-label="Grid view" style="flex:1;border-radius:8px;display:flex;align-items:center;justify-content:center;{"background:" + S2 + ";" if view == "grid" else ""}color:{TEXT if view == "grid" else MUTE}">{icon("grid", 16)}</button></div>')
    return (f'<div style="display:flex;gap:6px;padding:0 16px">{pill("Easy")}{pill("Capo 2", on=True)}'
            f'{pill("Key 0")}{pill("4/4")}{seg}</div>')


def player(progress=0.33):
    knob = 358 * progress
    return f"""<section aria-label="Video player" style="margin-top:auto;padding:0 16px 22px">
  <div style="width:296px;height:166px;margin:0 auto;border-radius:16px;background:#000;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden">
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 30% 40%, #2a2420, #000 70%)"></div>
    <span style="position:relative;color:#8c8c8c;font-size:12px;font-weight:600;letter-spacing:.02em">YouTube video</span>
  </div>
  <div style="margin-top:12px;position:relative;height:16px">
    <div style="position:absolute;top:6px;left:0;right:0;height:4px;border-radius:2px;background:{LINE}"></div>
    <div style="position:absolute;top:6px;left:0;width:{knob:.0f}px;height:4px;border-radius:2px;background:{ACC}"></div>
    <div style="position:absolute;top:1px;left:{knob-7:.0f}px;width:14px;height:14px;border-radius:7px;background:#fff"></div>
  </div>
  <div style="display:flex;justify-content:space-between;margin-top:2px;color:{MUTE};font-size:12px;font-weight:500"><span>1:32</span><span>4:18</span></div>
  <div style="margin-top:6px;display:flex;align-items:center;justify-content:space-between">
    <button aria-label="Volume" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:{TEXT}">{icon('vol', 22)}</button>
    <button aria-label="Back 5 seconds" style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:{TEXT};position:relative">{icon('rw', 26, TEXT, 1.8)}<span style="position:absolute;font-size:9px;font-weight:700;top:19px">5</span></button>
    <button aria-label="Pause" style="width:60px;height:60px;border-radius:30px;background:{ACC};display:flex;align-items:center;justify-content:center">{icon('pause', 22, ACC_INK, 0, ACC_INK)}</button>
    <button aria-label="Forward 5 seconds" style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:{TEXT};position:relative">{icon('ff', 26, TEXT, 1.8)}<span style="position:absolute;font-size:9px;font-weight:700;top:19px">5</span></button>
    <button aria-label="Playback speed" style="width:48px;height:34px;border-radius:10px;background:{S1};color:{TEXT};font-weight:700;font-size:13px">1×</button>
  </div>
</section>"""


# ---------------------------------------------------------------- the waveform track
def track():
    W, BEAT, BAR = 358, 30, 120
    PLAY = 100
    random.seed(7)
    # waveform: 2px bars, 1px gaps, shaped by beats
    rects = []
    n = W // 3
    for i in range(n):
        x = i * 3
        beat_phase = ((x + 60) % BEAT) / BEAT
        env = 0.35 + 0.65 * math.exp(-beat_phase * 3.2)
        h = max(4, min(56, (14 + 40 * env) * (0.7 + 0.5 * random.random())))
        col = ACC if x < PLAY else "#4A4A5C"
        op = "1" if x < PLAY else ".9"
        rects.append(f'<rect x="{x}" y="{30-h/2:.1f}" width="2" height="{h:.1f}" rx="1" fill="{col}" fill-opacity="{op}"/>')
    wave = f'<svg aria-hidden="true" width="{W}" height="60" viewBox="0 0 {W} 60" style="position:absolute;left:0;top:58px">{"".join(rects)}</svg>'

    # chord changes: (x, name); bars start at -60, 60, 180, 300
    changes = [(0, "A"), (60, "Em"), (120, "G"), (180, "D"), (240, "A"), (300, "Em")]
    labels = []
    for x, name in changes:
        cur = name == "Em" and x == 60
        bgc = ACC if cur else S2
        col = ACC_INK if cur else TEXT
        labels.append(f'<div style="position:absolute;left:{x+2}px;top:24px;height:26px;padding:0 9px;border-radius:8px;background:{bgc};color:{col};{H};font-weight:700;font-size:15px;display:flex;align-items:center">{name}</div>')
        labels.append(f'<div style="position:absolute;left:{x}px;top:24px;bottom:22px;width:1px;background:{ACC if cur else "#3A3A4A"}"></div>')
    bars = []
    for i, x in enumerate([-60, 60, 180, 300]):
        if x >= 0:
            bars.append(f'<div style="position:absolute;left:{x}px;top:0;bottom:0;width:1.5px;background:#4A4A5C"></div>')
            bars.append(f'<div style="position:absolute;left:{x+5}px;top:3px;color:{MUTE};font-size:11px;font-weight:600">{33+i}</div>')
    ticks = []
    for k in range(-2, 12):
        x = k * BEAT
        if 0 <= x < W:
            down = (x - 60) % BAR == 0
            ticks.append(f'<div style="position:absolute;left:{x-(2 if down else 1.5)}px;bottom:7px;width:{4 if down else 3}px;height:{4 if down else 3}px;border-radius:2px;background:{TEXT if down else "#5A5A6C"}"></div>')
    playhead = (f'<div style="position:absolute;left:{PLAY-1}px;top:18px;bottom:0;width:2px;border-radius:1px;background:#fff"></div>'
                f'<div style="position:absolute;left:{PLAY-5}px;top:13px;width:10px;height:10px;border-radius:5px;background:#fff"></div>')
    return (f'<section aria-label="Chord track" style="margin:10px 16px 0;height:142px;border-radius:18px;background:{S1};position:relative;overflow:hidden">'
            f'<div style="position:absolute;inset:0 0 0 0">{"".join(bars)}{"".join(labels)}{wave}{"".join(ticks)}{playhead}</div></section>')


def chord_cards(current="Em"):
    cards = []
    for name in ["Em", "G", "D", "A"]:
        on = name == current
        bg = S2 if on else S1
        ring = f"box-shadow:inset 0 0 0 1.5px {ACC};" if on else ""
        cards.append(f'''<div style="flex:1;display:flex;flex-direction:column;align-items:center;padding:12px 0 10px;border-radius:16px;background:{bg};{ring}">
  <span style="{H};font-weight:700;font-size:21px;color:{ACC if on else TEXT}">{name}</span>
  {diagram(name, 80, on)}
  <span style="margin-top:2px;display:flex;align-items:center;gap:2px;color:{MUTE};font-size:11px;font-weight:600">1/4{icon('right', 11, MUTE, 2.4)}</span>
</div>''')
    return (f'<div style="margin:14px 16px 0;display:flex;align-items:center;justify-content:space-between">'
            f'<span style="color:{TEXT};font-weight:700;font-size:15px">Chords</span>'
            f'<label style="display:flex;align-items:center;gap:8px;color:{MUTE};font-size:13px;font-weight:600">Positions'
            f'<span style="width:36px;height:22px;border-radius:11px;background:{ACC};position:relative;display:inline-block"><span style="position:absolute;right:3px;top:3px;width:16px;height:16px;border-radius:8px;background:{ACC_INK}"></span></span></label></div>'
            f'<div style="margin:8px 16px 0;display:flex;gap:7px">{"".join(cards)}</div>')


def song_lane():
    body = header() + toolbar("lane") + track() + chord_cards() + player()
    return page("Song · Track", body)


# ---------------------------------------------------------------- grid view
def song_grid():
    rows = [
        (33, [("D", "VII"), None, ("A", "IV"), None]),
        (34, [("Em", "i"), None, ("G", "III"), None]),
        (35, [("D", "VII"), None, ("A", "IV"), None]),
        (36, [("Em", "i"), None, ("G", "III"), None]),
        (37, [("C", "VI"), None, ("D", "VII"), None]),
    ]
    out = []
    for bar, cells in rows:
        cs = []
        for i, cell in enumerate(cells):
            cur = bar == 34 and i == 1
            span = bar == 34 and i == 0
            bg = ACC if cur else (S2 if span else S1)
            inner = ""
            if cell:
                inner = (f'<div style="{H};font-weight:700;font-size:18px;color:{ACC if span else TEXT}">{cell[0]}</div>'
                         f'<div style="font-size:11px;font-weight:600;color:{MUTE};margin-top:1px">{cell[1]}</div>')
            cs.append(f'<div style="flex:1;height:46px;border-radius:10px;background:{bg};padding:7px 9px;box-sizing:border-box">{inner}</div>')
        out.append(f'<div style="display:flex;align-items:center;gap:4px"><span style="width:20px;color:{MUTE};font-size:11px;font-weight:600;text-align:right;margin-right:4px">{bar}</span>{"".join(cs)}</div>')
    grid = f'<section aria-label="Bars" style="margin:12px 16px 0;display:flex;flex-direction:column;gap:5px">{"".join(out)}</section>'
    small = []
    for name in ["Em", "G", "D", "A", "C"]:
        on = name == "Em"
        small.append(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;padding:8px 0 4px;border-radius:14px;background:{S2 if on else S1};{"box-shadow:inset 0 0 0 1.5px " + ACC + ";" if on else ""}"><span style="{H};font-weight:700;font-size:15px;color:{ACC if on else TEXT}">{name}</span>{diagram(name, 56, on)}</div>')
    strip = f'<div style="margin:12px 16px 0;display:flex;gap:6px">{"".join(small)}</div>'
    body = header() + toolbar("grid") + grid + strip + player()
    return page("Song · Grid", body)


# ---------------------------------------------------------------- positions sheet
def positions():
    opts = [("Em", "Open", True), ("Em·2", "2nd fret", False), ("Em·7", "7th fret · barre", False), ("Em·12", "12th fret · barre", False)]
    cells = []
    for key, cap, on in opts:
        cells.append(f'''<button style="display:flex;flex-direction:column;align-items:center;padding:12px 0 10px;border-radius:18px;background:{S2 if on else BG};{"box-shadow:inset 0 0 0 2px " + ACC + ";" if on else "box-shadow:inset 0 0 0 1px " + LINE + ";"}">
  {diagram(key, 110, on)}
  <span style="margin-top:4px;color:{TEXT if on else MUTE};font-size:13px;font-weight:600">{cap}</span>
</button>''')
    sheet = f"""<div style="position:absolute;inset:0;background:rgba(0,0,0,.6)"></div>
<section aria-label="Em positions" style="position:absolute;left:0;right:0;bottom:0;height:620px;border-radius:26px 26px 0 0;background:{S1};padding:10px 20px 24px;box-sizing:border-box;display:flex;flex-direction:column">
  <div style="align-self:center;width:40px;height:5px;border-radius:3px;background:{LINE}"></div>
  <div style="margin-top:16px;display:flex;align-items:baseline;justify-content:space-between">
    <h2 style="margin:0;{H};font-weight:700;font-size:30px;color:{TEXT}">Em <span style="font-size:16px;color:{MUTE};font-weight:500;{I}">E minor</span></h2>
    <span style="color:{MUTE};font-size:13px;font-weight:600">E · G · B</span>
  </div>
  <div role="group" aria-label="Instrument" style="margin-top:14px;height:40px;border-radius:12px;background:{BG};display:flex;padding:4px;box-sizing:border-box">
    <button style="flex:1;border-radius:9px;background:{S2};color:{TEXT};font-weight:600;font-size:14px">Guitar</button>
    <button style="flex:1;color:{MUTE};font-weight:600;font-size:14px">Ukulele</button>
  </div>
  <div style="margin-top:14px;display:grid;grid-template-columns:repeat(2, minmax(0, 1fr));gap:10px">{''.join(cells)}</div>
  <button style="margin-top:auto;height:52px;border-radius:16px;background:{ACC};color:{ACC_INK};font-weight:700;font-size:15px">Use open shape</button>
</section>"""
    body = header() + toolbar("lane") + track() + sheet
    return page("Chord positions", body)


FILES = {"SongTrack.dc.html": song_lane, "SongGrid.dc.html": song_grid, "SongPositions.dc.html": positions}
for name, fn in FILES.items():
    open(os.path.join(ROOT, name), "w").write(fn())
    print(name, os.path.getsize(os.path.join(ROOT, name)))

VARIANTS = [
    ("FontGeist.dc.html", "Geist", "family=Geist:wght@400;500;600;700"),
    ("FontJakarta.dc.html", "Plus Jakarta Sans", "family=Plus+Jakarta+Sans:wght@400;500;600;700;800"),
    ("FontInstrument.dc.html", "Instrument Sans", "family=Instrument+Sans:wght@400;500;600;700"),
    ("FontManrope.dc.html", "Manrope", "family=Manrope:wght@400;500;600;700;800"),
]
for fname, fam, fonts in VARIANTS:
    FAM, FONTS = fam, fonts
    H = I = f"font-family:'{fam}',sans-serif"
    open(os.path.join(ROOT, fname), "w").write(song_lane().replace("<title>Song · Track</title>", f"<title>Font: {fam}</title>"))
    print(fname)
