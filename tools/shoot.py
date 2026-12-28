# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright==1.56.0", "pillow"]
# ///
"""Pictures of a theme in every scene: uv run tools/shoot.py tui [--scenes idle,listening] [--sizes car,beside,phone] [--day] [--wait 1.5]

They go to shots/<theme>/<size>-<scene>.png, with a contact sheet beside them (sheet-<size>.png). What the page
logs as an error, anything that moves in the car, more buttons than a glance can take in, and any text or button that breaks a rule of docs/THEMES.md that
can be measured, is printed.
"""
import argparse
import asyncio
import fcntl
import io
import sys
import threading
import time
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
import preview  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
AT_ONCE = 6
BROWSERS = 6

# A page in the car has this long to show another scene. After that it may not change. The rest of the check takes 3 s.
SETTLED = 300
# As the owner's Pioneer has them: its 800 x 480 pixels are wider than high, so the page is made 912 wide and squeezed. A black edge of 12 is round it.
SIZES = {"car": (888, 456, 1), "beside": (352, 456, 1), "wide": (1280, 720, 1), "phone": (393, 851, 2)}

# Text smaller than the car can show, buttons too small to hit, and anything sticking out.
CHECK = """() => {
  const seen = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && el.checkVisibility({opacityProperty: true}) && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && el.className.baseVal === undefined ? '.' + [...el.classList].join('.') : '') + ' "' + el.textContent.trim().slice(0, 30) + '"';
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!seen(el)) continue;
    const r = el.getBoundingClientRect(), own = [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    if (own && document.documentElement.dataset.surface === 'car' && !el.closest('[aria-hidden=true]')) { const px = parseFloat(getComputedStyle(el).fontSize); if (px < 18) out.push(`text ${px}px: ${name(el)}`); }
    if (el.matches('button,[data-do],a,[role=button]') && (r.width < 64 || r.height < 64)) out.push(`button ${Math.round(r.width)}x${Math.round(r.height)}: ${name(el)}`);
    if (own && (r.right > innerWidth + 2 || r.left < -2 || r.bottom > innerHeight + 2 || r.top < -2) && !el.closest('[aria-hidden=true]')) out.push(`text off the screen (${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}): ${name(el)}`);
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page scrolls sideways');
  return [...new Set(out)];
}"""


# How many buttons there are to choose from, and how many there may be: see "How little to show" in docs/THEMES.md.
BUTTONS = """() => {
  const all = [...document.querySelectorAll('button,[data-do],a,[role=button]')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && el.checkVisibility({opacityProperty: true}) && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; });
  const found = all.filter(el => !all.some(other => other !== el && other.contains(el))), { voice, message, surface, media, nav } = car.state;
  // In the car the song has all three of its buttons. Where to turn may take their place.
  const hasSong = surface === 'car' && voice.phase === 'idle' && media;
  // A new message lies over the rest and is one itself. The phone has the way to the settings too.
  const most = (voice.phase === 'idle' ? (hasSong ? 5 : 3) : voice.options.length + 2) + (message ? 1 : 0) + (surface === 'phone' ? 1 : 0);
  if (hasSong && !nav && !car.state.alarm && !message && found.length < 5) return `${found.length} buttons with a song in the car, where there are five: back and next are missing`;
  return found.length > most ? `${found.length} buttons, and ${most} is the most: ${found.map(el => (el.textContent.trim() || el.getAttribute('aria-label') || el.id || el.className || '?').slice(0, 14)).join(' | ')}` : '';
}"""

METERS = "() => [...document.querySelectorAll('[data-meter]')].map(e => e.getBoundingClientRect()).map(r => [r.left, r.top, r.right, r.bottom])"


async def moves(page, scale: int) -> str:
    """What still moves on a page that has had its scene for a moment: nothing may in the car, but for what is marked data-meter."""
    looks, meters = [], []
    for wait in (0, 1100, 1700):
        await page.wait_for_timeout(wait)
        meters += await page.evaluate(METERS)
        looks.append(Image.open(io.BytesIO(await page.screenshot())).convert("RGB"))
    for look in looks:
        for left, top, right, bottom in meters:
            look.paste("black", [int(left * scale) - 4, int(top * scale) - 4, int(right * scale) + 4, int(bottom * scale) + 4])
    boxes = [ImageChops.difference(a, b).point(lambda v: 255 if v > 12 else 0).getbbox() for a, b in zip(looks, looks[1:])]
    return ", then ".join("nothing" if box is None else f"{box[2] - box[0]}x{box[3] - box[1]} at {box[0]},{box[1]}" for box in boxes) if any(boxes) else ""


def turn():
    """A few browsers at a time: several agents share this machine."""
    while True:
        for i in range(BROWSERS):
            lock = open(f"/var/tmp/shotgun-shoot-{i}.lock", "w")
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return lock
            except BlockingIOError:
                lock.close()
        time.sleep(0.2)


def sheet(files: list[Path], to: Path) -> None:
    pictures = [Image.open(f).convert("RGB") for f in files]
    w, h = pictures[0].size
    scale = min(1, 520 / w)
    w, h = int(w * scale), int(h * scale)
    across = max(1, 1600 // (w + 8))
    out = Image.new("RGB", (across * (w + 8), -(-len(files) // across) * (h + 26)), "#444")
    draw = ImageDraw.Draw(out)
    for i, (f, picture) in enumerate(zip(files, pictures)):
        x, y = i % across * (w + 8), i // across * (h + 26)
        out.paste(picture.resize((w, h), Image.LANCZOS), (x + 4, y + 22))
        draw.text((x + 6, y + 5), f.stem, fill="white")
    out.save(to)


async def main() -> None:
    ask = argparse.ArgumentParser()
    ask.add_argument("theme")
    ask.add_argument("--scenes", default="")
    ask.add_argument("--sizes", default="car,beside,phone")
    ask.add_argument("--day", action="store_true")
    ask.add_argument("--wait", type=float, default=1.5, help="seconds in a scene before its picture, on the phone")
    ask.add_argument("--tap", default="", help="a CSS selector to tap first, such as the button for More; its pictures are named …-tapped")
    ask.add_argument("--knob", action="append", default=[], help="id=value")
    a = ask.parse_args()
    started = time.time()
    place = turn()  # noqa: F841  held until this ends
    server = preview.serve(0)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    out = ROOT / "shots" / a.theme
    out.mkdir(parents=True, exist_ok=True)
    said: set[str] = set()
    day = "-day" if a.day else ""

    def say(line: str) -> None:
        if line not in said:
            said.add(line)
            print(line, flush=True)

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path="/usr/bin/chromium", args=["--autoplay-policy=no-user-gesture-required"])

        async def opened(size: str):
            w, h, dpr = SIZES[size]
            page = await (await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dpr)).new_page()
            page.on("console", lambda m: say(f"CONSOLE {m.type}: {m.text}") if m.type in ("error", "warning") else None)
            page.on("pageerror", lambda e: say(f"PAGE ERROR: {e}"))
            surface = "phone" if size == "phone" else "car"
            await page.goto(f"http://127.0.0.1:{server.server_address[1]}/t/{a.theme}/index.html?surface={surface}&night={'off' if a.day else 'on'}")
            await page.wait_for_selector("html[data-mock-ready=on]", state="attached", timeout=15_000)
            for pair in a.knob:
                k, v = pair.split("=", 1)
                await page.evaluate("([k, v]) => mockCar.knob(k, v)", [k, {"true": True, "false": False}.get(v, v)])
            return page

        for size in a.sizes.split(","):
            pages = [await opened(size)]
            scenes = a.scenes.split(",") if a.scenes else await pages[0].evaluate("mockCar.scenes")
            pages += await asyncio.gather(*(opened(size) for _ in range(min(AT_ONCE, len(scenes)) - 1)))
            todo = list(enumerate(scenes))
            files: dict[int, Path] = {}

            async def work(page) -> None:
                while todo:
                    i, scene = todo.pop(0)
                    await page.evaluate("s => mockCar.scene(s)", scene)
                    if size == "beside":
                        await page.evaluate("mockCar.put({nav: null})")  # the map is next to it
                    if a.tap:
                        await page.wait_for_timeout(SETTLED)
                        await page.click(a.tap, timeout=3000)
                    if size == "phone":
                        await page.wait_for_timeout(a.wait * 1000)
                    else:
                        await page.wait_for_timeout(SETTLED)
                        moving, minute = "a new minute", None
                        while moving and minute != time.localtime().tm_min:  # the clock may move on, so then it looks again
                            minute = time.localtime().tm_min
                            moving = await moves(page, SIZES[size][2])
                        if moving:
                            say(f"{size}/{scene}: MOVES: {moving}")
                    files[i] = out / f"{size}-{scene}{'-tapped' if a.tap else ''}{day}.png"
                    await page.screenshot(path=str(files[i]))
                    if not a.tap and (crowd := await page.evaluate(BUTTONS)):
                        say(f"{size}/{scene}: CROWDED: {crowd}")
                    for line in await page.evaluate(CHECK):
                        say(f"{size}/{scene}: {line}")

            await asyncio.gather(*(work(page) for page in pages))
            sheet([files[i] for i in sorted(files)], out / f"sheet-{size}{'-tapped' if a.tap else ''}{day}.png")
            print(f"{time.time() - started:5.1f}s  {size}: {len(files)} scenes, {out / f'sheet-{size}'}…", flush=True)
            await asyncio.gather(*(page.context.close() for page in pages))
        await browser.close()


asyncio.run(main())
