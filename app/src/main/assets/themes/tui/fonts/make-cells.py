# /// script
# requires-python = ">=3.12"
# dependencies = ["fonttools", "brotli"]
# ///
"""Makes cells.woff2, the glyphs a terminal draws with: uv run make-cells.py JuliaMono-Bold.ttf cells.woff2

Lines, blocks, shades and braille are drawn here, to the exact edges of a cell twice as tall as it is wide, so
that they join up with no gap. The symbols are JuliaMono's, narrowed to the same cell.
"""
import sys

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

W, H, TOP, BOTTOM = 512, 1024, 800, -224  # a cell, and how much of it is above and below the baseline
LINE, HEAVY = 86, 150
SYMBOLS = "❯⏺⎿✻✽✶✳✢✔✓✗⏵⏸⏭⏮⏹◆◇⌂⚡⚠⌕◌◐◑●○◦▲▼►◄↑↓←→↩⏎☰☾☀★☆♥♪♫⌘≡⟳∿◉"

source = TTFont(sys.argv[1])
cmap, glyphs = source.getBestCmap(), source.getGlyphSet()
drawn, codes = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}, {0x20: "space"}


def rect(pen, x0, y0, x1, y1):
    """y runs down from the top of the cell, as it does on a screen."""
    for i, (x, y) in enumerate([(x0, y0), (x1, y0), (x1, y1), (x0, y1)]):
        (pen.lineTo if i else pen.moveTo)((round(x), round(TOP - y)))
    pen.closePath()


def add(code, *rects):
    pen = TTGlyphPen(None)
    for r in rects:
        rect(pen, *r)
    name = f"u{code:04X}"
    drawn[name], codes[code] = pen.glyph(), name


def lines(code, up=0, right=0, down=0, left=0):
    cx, cy = W / 2, H / 2
    v, h = max(up, down), max(left, right)
    out = []
    if up:
        out.append((cx - up / 2, 0, cx + up / 2, cy + h / 2))
    if down:
        out.append((cx - down / 2, cy - h / 2, cx + down / 2, H))
    if left:
        out.append((0, cy - left / 2, cx + v / 2, cy + left / 2))
    if right:
        out.append((cx - v / 2, cy - right / 2, W, cy + right / 2))
    add(code, *out)


T = LINE
for ch, sides in {"─": (0, T, 0, T), "│": (T, 0, T, 0), "┌": (0, T, T, 0), "┐": (0, 0, T, T), "└": (T, T, 0, 0), "┘": (T, 0, 0, T),
                  "├": (T, T, T, 0), "┤": (T, 0, T, T), "┬": (0, T, T, T), "┴": (T, T, 0, T), "┼": (T, T, T, T)}.items():
    lines(ord(ch), *sides)
T = HEAVY
for ch, sides in {"━": (0, T, 0, T), "┃": (T, 0, T, 0)}.items():
    lines(ord(ch), *sides)
add(ord("╌"), (40, H / 2 - LINE / 2, 216, H / 2 + LINE / 2), (296, H / 2 - LINE / 2, 472, H / 2 + LINE / 2))

add(ord("█"), (0, 0, W, H))
add(ord("▀"), (0, 0, W, H / 2))
add(ord("▐"), (W / 2, 0, W, H))
add(ord("▔"), (0, 0, W, H / 8))
for i in range(1, 8):
    add(0x2580 + i, (0, H - H * i / 8, W, H))      # ▁ to ▇
    add(0x2588 + i, (0, 0, W * (8 - i) / 8, H))    # ▉ to ▏
# Shades: dots on a grid that carries on across cells. ▓ is solid with the same dots taken out as slots, so it stays bright.
STEP = 128
for code, size in ((0x2591, 44), (0x2592, 76)):
    add(code, *[(x + (STEP - size) / 2, y + (STEP - size) / 2, x + (STEP + size) / 2, y + (STEP + size) / 2) for x in range(0, W, STEP) for y in range(0, H, STEP)])
add(0x2593, *[(x, y, x + STEP * 0.8, y + STEP * 0.8) for x in range(0, W, STEP) for y in range(0, H, STEP)])

# Braille: two dots by four, each in the middle of its eighth of the cell.
PLACES = [(0, 0), (0, 1), (0, 2), (1, 0), (1, 1), (1, 2), (0, 3), (1, 3)]
DOT = 150
for bits in range(256):
    add(0x2800 + bits, *[(c * W / 2 + (W / 2 - DOT) / 2, r * H / 4 + (H / 4 - DOT) / 2, c * W / 2 + (W / 2 + DOT) / 2, r * H / 4 + (H / 4 + DOT) / 2)
                         for i, (c, r) in enumerate(PLACES) if bits >> i & 1])

# Iosevka's own of these are two cells wide.
for dash in "—―":
    add(ord(dash), (0, TOP - 330, W, TOP - 330 + 80))
add(ord("…"), *[(x - 48, TOP - 104, x + 48, TOP) for x in (86, 256, 426)])

for ch in SYMBOLS:
    name = cmap[ord(ch)]
    box = BoundsPen(glyphs)
    glyphs[name].draw(box)
    x0, y0, x1, y1 = box.bounds
    # As large as the cell allows: a symbol says something, and has to be seen from the driver's seat.
    scale = min(W * 0.94 / (x1 - x0), H * 0.72 / (y1 - y0), W / 1200 * 1.5)
    pen = TTGlyphPen(None)
    middle = TOP - H * 0.485
    glyphs[name].draw(TransformPen(pen, (scale, 0, 0, scale, W / 2 - scale * (x0 + x1) / 2, middle - scale * (y0 + y1) / 2)))
    out = f"s{ord(ch):04X}"
    drawn[out], codes[ord(ch)] = pen.glyph(), out

# ⎿ hangs from the row above and points at what it is the result of, so it has to reach the top of its cell.
add(ord("⎿"), (W / 2 - LINE / 2, 0, W / 2 + LINE / 2, H * 0.5 + LINE / 2), (W / 2 - LINE / 2, H * 0.5 - LINE / 2, W, H * 0.5 + LINE / 2))

font = FontBuilder(1024, isTTF=True)
font.setupGlyphOrder(list(drawn))
font.setupCharacterMap(codes)
font.setupGlyf(drawn)
font.setupHorizontalMetrics({name: (W, getattr(glyph, "xMin", 0) if glyph.numberOfContours else 0) for name, glyph in drawn.items()})
font.setupHorizontalHeader(ascent=TOP, descent=BOTTOM)
font.setupNameTable({"familyName": "Shotgun Cells", "styleName": "Regular", "licenseDescription": "SIL Open Font License 1.1. The symbols are from JuliaMono, (c) 2020-2025 cormullion."})
font.setupOS2(sTypoAscender=TOP, sTypoDescender=BOTTOM, usWinAscent=TOP, usWinDescent=-BOTTOM)
font.setupPost()
font.font.flavor = "woff2"
font.save(sys.argv[2])
print(len(drawn), "glyphs")
