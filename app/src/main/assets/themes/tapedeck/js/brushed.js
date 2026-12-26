// Brushed metal: thousands of fine streaks, light and dark, drawn once on a small tile that goes on without a seam.
const WIDE = 512, HIGH = 256;

/** Chance that comes out the same every time. */
function dice(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
}

/** A tile whose streaks are as strong as asked. By night there is less light for them to catch. */
function brushed(light, dark) {
  const roll = dice(7), tile = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH }), ink = tile.getContext('2d');
  for (let y = 0; y < HIGH; y++) {
    for (let n = 0; n < 8; n++) {
      const long = 40 + roll() * 300, x = roll() * WIDE, white = roll() < .5;
      ink.fillStyle = `rgb(${white ? '255 255 255' : '0 0 0'} / ${roll() * (white ? light : dark)})`;
      ink.fillRect(x, y, long, 1);
      ink.fillRect(x - WIDE, y, long, 1);
    }
  }
  // On a fine screen the streaks are finer, but not so fine that they can't be seen.
  return `url(${tile.toDataURL()}) 0 0 / ${WIDE / Math.min(1.6, devicePixelRatio)}px auto`;
}

const css = document.documentElement.style;
css.setProperty('--brushed-day', brushed(.13, .05));
css.setProperty('--brushed-night', brushed(.022, .09));
