// The pictures behind the words of an outcome: each is one of t3tui's celebrations, at its best and standing still.
//
// Each is given the size of the panel and returns what says for a lamp which colours it is in and how bright it is, 0 to 1,
// or nothing when it is out. They are the same every time.

/** A number from 0 to 1 for a place: the same one every time. */
const at = (x, y = 0) => {
  let n = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const wave = (x, ...lengths) => lengths.reduce((sum, length, i) => sum + Math.sin(x / length + i * 2.1), 0) / lengths.length;

/** Rays of light from a place: `many` of them, each `wide` of the way to the next. */
const rays = (x, y, many, wide) => Math.abs((((Math.atan2(y, x) / Math.PI / 2 + 1) * many) % 1) - 0.5) < wide / 2;

export const BEHIND = {
  // An equalizer, high at the sides.
  bars: (w, h) => (x, y) => {
    if (x % 3 === 2) return null;
    const column = Math.floor(x / 3);
    const side = Math.abs(x - w / 2) / (w / 2);
    const high = Math.round(h * (0.12 + side * 0.5 + at(column) * 0.28));
    const up = h - 1 - y;
    return up <= high && ['mint', up === high ? 0.7 : 0.18 + (up / h) * 0.35];
  },
  // The northern lights.
  aurora: (w, h) => (x, y) => {
    const foot = h * (0.62 + 0.2 * wave(x, 4.1, 9.3));
    const up = foot - y;
    if (up < 0) return up > -1.5 && ['mint', 0.55];
    const high = h * (0.45 + 0.25 * wave(x, 2.3, 6.7));
    return up < high && (up > high * 0.62 ? ['magenta', 0.35 - up / h / 4] : ['mint', 0.5 * (1 - up / high) + 0.08]);
  },
  // A signal going out on both sides.
  signal: (w, h) => (x, y) => {
    const far = Math.hypot(Math.abs(x + 0.5 - w / 2) - 8, (y + 0.5 - h / 2) * 1.15);
    return far > h * 0.4 && far % 4 < 1.5 && Math.abs(y - h / 2) < far * 0.62 && ['ice', Math.max(0.15, 0.75 - far / w)];
  },
  // The way there, at sundown.
  road: (w, h) => (x, y) => {
    const sky = Math.floor(h * 0.62);
    const side = x + 0.5 - w / 2;
    // A low sun, in slices.
    if (y < sky) return Math.hypot(side * 0.62, y + 0.5 - sky) < h * 0.6 && (y < sky * 0.4 || y % 3) && ['magenta', 0.18 + 0.45 * (y / sky)];
    if (y === sky) return ['ice', 0.7];
    // Under it the plain, in lines that run to where the road does.
    const down = y - sky;
    return (down % 3 === 0 || Math.abs((side / (3 + down * 1.5)) % 1) < 0.5 / (1 + down * 0.4)) && ['ice', 0.2 + (down / (h - sky)) * 0.25];
  },
  // A page of a notebook.
  page: (w, h) => (x, y) => (x === 4 || x === 5 ? ['magenta', 0.35] : y % 3 === (h >> 1) % 3 && ['ice', 0.22]),
  // Thread, there and back.
  thread: (w, h) => (x, y) => {
    const zig = (from) => Math.abs(((((x + from) / 7) % 2) + 2) % 2 - 1) * (h - 3) + 1;
    return Math.abs(y - zig(0)) < 1.3 ? ['mint', 0.5] : Math.abs(y - zig(7)) < 1.3 && ['magenta', 0.32];
  },
  // Stars going by at speed.
  warp: (w, h) => (x, y) => {
    const [dx, dy] = [x + 0.5 - w / 2, (y + 0.5 - h / 2) * 1.6];
    const ray = Math.floor((Math.atan2(dy, dx) / Math.PI + 1) * 40);
    const from = 8 + at(ray) * w * 0.35;
    const far = Math.hypot(dx, dy);
    return at(ray, 3) > 0.45 && far > from && far < from + 5 + at(ray, 7) * 12 && ['ice', 0.2 + (far - from) / 22];
  },
  // A star that has just gone up.
  burst: (w, h) => (x, y) => {
    const [dx, dy] = [x + 0.5 - w / 2, y + 0.5 - h / 2];
    const far = Math.hypot(dx, dy * 1.4) / (w / 2);
    return rays(dx, dy * 1.4, 18, 0.5) && ['magenta', Math.max(0, 0.75 - far * 0.55)];
  },
  // --- for the eggs
  fireworks: (w, h) => {
    const shells = [[0.12, 0.35, 'ice', 8], [0.88, 0.3, 'magenta', 9], [0.3, 0.55, 'mint', 7], [0.7, 0.6, 'ember', 8], [0.5, 0.45, 'white', 6]];
    return (x, y) => {
      for (const [sx, sy, colours, size] of shells) {
        const [dx, dy] = [x + 0.5 - sx * w, y + 0.5 - sy * h];
        const far = Math.hypot(dx, dy);
        if (far < size && far > 1 && rays(dx, dy, 12, 0.45)) return [colours, 0.35 + (far / size) * 0.5];
      }
      return null;
    };
  },
  confetti: () => (x, y) => at(x, y) > 0.86 && [['ice', 'magenta', 'mint', 'ember'][Math.floor(at(y, x) * 4)], 0.6],
  rain: () => (x, y) => {
    const drop = at(x + (y >> 2) * 3, y >> 2);
    return drop > 0.72 && ['ice', 0.2 + ((y % 4) / 4) * 0.6];
  },
  snow: (w, h) => (x, y) => (y > h - 3 - 2 * wave(x, 3.7, 8.1) ? ['white', 0.75] : at(x, y) > 0.93 && ['white', 0.5 + at(y, x) * 0.4]),
  storm: (w, h) => (x, y) => {
    const bolt = (from, lean) => from * w + lean * y + 2.6 * (((y / 4) % 1) * 4 > 2 ? 1 : -1);
    if ([bolt(0.07, 0.1), bolt(0.9, -0.12)].some((b) => Math.abs(x - b) < 1)) return ['white', 0.95];
    return at(x + (y >> 1), y >> 1) > 0.85 && ['ice', 0.3];
  },
  code: (w, h) => (x, y) => {
    if (x % 2) return null;
    const head = Math.floor(at(x) * h * 1.6);
    const up = head - y;
    return up >= 0 && up < 9 && at(x, y) > 0.15 && ['mint', up ? 0.6 - up * 0.06 : 0.95];
  },
  // Something looks back.
  eye: (w, h) => (x, y) => {
    const far = Math.hypot(x + 0.5 - w / 2, (y + 0.5 - h / 2) * 1.3) / (w / 2);
    return ['ember', far < 0.12 ? 0.8 : 0.55 - far * 0.55];
  },
  curtain: (w) => (x) => {
    const side = Math.min(x, w - 1 - x);
    return side < 7 && ['ember', side === 6 ? 0.9 : 0.12 + 0.22 * (1 + Math.sin(side * 1.9))];
  },
  stars: () => (x, y) => at(x, y) > 0.94 && ['white', 0.25 + at(y, x) * 0.7],
};
