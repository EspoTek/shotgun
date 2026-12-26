// The five lands, seen from the side: a sky, what is far away, the ground, and a road along it.
import { chance, grain } from './paint.js';
import { BY_FIRE } from './palette.js';
import { cactus, cottage, crystal, lamp, mushroom, pine, snowman, tree } from './props.js';

/** The sky from the top of the sheet to `horizon`, in four colours that shade into each other. */
export const sky = (p, horizon) => {
  for (let y = 0; y < horizon; y++) {
    const at = y / horizon * 3.4 - 0.2;
    for (let x = 0; x < p.w; x++) p.dot(x, y, '1234'[Math.max(0, Math.min(3, Math.floor(at + grain(x, y) * 0.9)))]);
  }
};

/** Stars, always the same ones. */
const stars = (p, horizon) => {
  for (let i = 0; i < p.w * horizon / 420; i++) {
    const x = Math.floor(chance(i, 1) * p.w), y = Math.floor(chance(i, 2) * horizon * 0.8);
    p.dot(x, y, chance(i, 3) > 0.7 ? '*' : 'C');
    if (chance(i, 4) > 0.93) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.dot(x + a, y + b, 'C');
  }
};
const moon = (p, x, y, r) => { p.oval(x, y, r, r, '*'); p.oval(x + r * 0.4, y - r * 0.18, r * 0.8, r * 0.8, '2'); };
const sun = (p, x, y, r) => { p.oval(x, y, r + 3, r + 3, '4'); p.oval(x, y, r, r, '*'); };
const cloud = (p, x, y, s) => {
  for (const [ink, down] of [['A', 2], ['C', 0]]) { p.oval(x - 11 * s, y + down, 8 * s, 4.5 * s, ink); p.oval(x + 1 * s, y - 4 * s + down, 10 * s, 7.5 * s, ink); p.oval(x + 13 * s, y - 1 * s + down, 8 * s, 5 * s, ink); }
  p.rect(x - 14 * s, y + 3 * s, 30 * s, 2, 'A');
};

/** Everything under a line that goes up and down, with a lit edge. */
const range = (p, base, height, ink, edge, wide, thick = 2) => {
  for (let x = 0; x < p.w; x++) { const top = Math.round(base - height(x)); for (let y = top; y < base; y++) p.dot(x, y, y < top + thick ? edge : ink); }
};
const waves = (seed, big, long) => x => big * (0.55 + 0.3 * Math.sin(x / long + seed) + 0.15 * Math.sin(x / long * 2.7 + seed * 3));

/** What each land has behind its road. `h` is the horizon, and what stands about there stands left of `to`. */
const LANDS = {
  meadow(p, h, to, night, house) {
    range(p, h, waves(1, 30, 34), '5', '6');
    range(p, h + 1, waves(4, 13, 19), '9', '8', 0, 1);
    for (let x = 14; x < to; x += 34 + Math.floor(chance(x) * 26)) tree(p, x, h + 5 + chance(x, 2) * 3, 0.62 + chance(x, 5) * 0.3);
    if (house) cottage(p, house, h + 6, 0.8, night);
  },
  desert(p, h, to) {
    const mesa = (x, w, tall) => {
      p.shape([x - w, h, x - w * 0.72, h - tall, x + w * 0.72, h - tall, x + w, h], '655');
      for (let i = 1; i < 4; i++) p.rect(x - w * (0.72 + i * 0.07), h - tall + i * tall / 4, w * (1.44 + i * 0.14), 1, i % 2 ? '6' : '9');
      p.rect(x - w * 0.72, h - tall, w * 1.44, 2, '6');
    };
    mesa(p.w * 0.12, 34, 30); mesa(p.w * 0.52, 22, 22); mesa(p.w * 0.88, 44, 38);
    range(p, h + 2, waves(2, 8, 30), '9', '8', 0, 1);
    for (let x = 30; x < to; x += 62 + Math.floor(chance(x) * 40)) cactus(p, x, h + 7, 0.6 + chance(x, 5) * 0.3);
  },
  snow(p, h, to, night, house) {
    for (let x = -10, i = 0; x < p.w + 30; x += 38 + chance(i) * 22, i++) {
      const tall = 32 + chance(i, 7) * 24, w = tall * 0.95;
      p.shape([x - w, h, x, h - tall, x + w, h], '55'); p.shape([x, h - tall, x + w, h, x + w * 0.15, h], '9');
      p.shape([x - w * 0.4, h - tall * 0.6, x, h - tall, x + w * 0.4, h - tall * 0.6, x + w * 0.16, h - tall * 0.68, x + 1, h - tall * 0.54, x - w * 0.18, h - tall * 0.68], '8');
    }
    range(p, h + 2, waves(3, 9, 26), '7', '8', 0, 1);
    for (let x = 10; x < to; x += 24 + Math.floor(chance(x) * 24)) pine(p, x, h + 6 + chance(x, 2) * 3, 0.62 + chance(x, 5) * 0.3);
    if (house) snowman(p, house, h + 9, 0.8);
  },
  city(p, h, to, night) {
    for (const [ink, edge, tall, wide, seed] of [['5', '5', 40, 21, 1], ['9', '6', 27, 27, 5]]) {
      for (let x = -6, i = 0; x < p.w; i++) {
        const w = Math.round(wide * (0.7 + chance(i, seed) * 0.8)), top = Math.round(h - tall * (0.6 + chance(i, seed + 1) * 0.75));
        p.rect(x, top, w, h - top + 2, ink); p.rect(x, top, w, 1, edge); p.rect(x, top, 1, h - top, edge);
        if (chance(i, seed + 2) > 0.6) p.rect(x + w / 2, top - 7, 1, 7, edge);
        for (let a = x + 3; a < x + w - 3; a += 4) for (let b = top + 4; b < h - 2; b += 5) if (chance(a, b) > (night ? 0.5 : 0.3)) p.rect(a, b, 2, 2, night ? '+' : '4');
        x += w + 1;
      }
    }
    p.rect(0, h, p.w, 3, '8');
    for (let x = 24; x < to; x += 86) lamp(p, x, h + 9, 0.95, night);
  },
  cave(p, h, to) {
    // No sky here: rock hangs from above, and light falls through a hole.
    range(p, h, waves(5, 26, 17), '5', '6', 0, 1);
    for (let i = 0, x = -4; x < p.w; i++) {
      const w = 9 + chance(i, 8) * 15, long = 7 + chance(i, 9) * h * 0.36;
      p.shape([x, -1, x + w, -1, x + w * 0.55, long], '899'); x += w * 0.82;
    }
    for (let x = 24; x < to; x += 58 + Math.floor(chance(x) * 34)) crystal(p, x, h + 7, 0.62 + chance(x, 5) * 0.4);
    for (let x = 54; x < to; x += 71 + Math.floor(chance(x) * 30)) mushroom(p, x, h + 10, 0.8);
  },
};

/** What grows or lies on the ground itself. */
const LITTER = {
  meadow: [['.8.8.', '8.8.8'], ['.w.', 'wyw', '.w.', '.9.'], ['.y.', 'yoy', '.9.'], ['9.9', '.9.'], ['.v.', 'vPv', '.9.']],
  desert: [['.8888.', '8....8'], ['999..', '..999'], ['.d.', 'daD'], ['9.9.9']],
  snow: [['.99.', '9..9'], ['999'], ['.8.', '888', '.8.'], ['.9..9.']],
  city: [['9999'], ['88'], ['9..9', '.99.']],
  cave: [['.99.', '9669'], ['999'], ['.6.', '669'], ['9.9']],
};
/** It grows in patches, and only as far as `floor`: under the boxes the ground is plain, or they would be hard to read. */
const ground = (p, land, from, floor) => {
  p.rect(0, from, p.w, p.h - from, '7');
  const kinds = LITTER[land];
  for (let i = 0; i < p.w / 26; i++) {
    const kind = kinds[Math.floor(chance(i, 11) * kinds.length)], x = (i + chance(i, 12)) * 26, y = from + 6 + chance(i, 13) * Math.max(0, floor - from - 10);
    for (let n = 0; n < 2 + chance(i, 14) * 3; n++) p.rows(kind, x + (chance(i, 20 + n) - 0.5) * 24, y + (chance(i, 30 + n) - 0.5) * 9);
  }
  for (let i = 0; i < p.w * (p.h - floor) / 900; i++) p.rows(kinds[0], chance(i, 15) * p.w, floor + 4 + chance(i, 16) * (p.h - floor));
};

/** The light of a fire on the ground: all of it close by, and less and less further off. */
export const glow = (p, x, y, wide, high) => {
  for (let j = Math.floor(y - high); j <= y + high; j++) {
    for (let i = Math.floor(x - wide); i <= x + wide; i++) {
      const far = Math.hypot((i - x) / wide, (j - y) / high), warm = BY_FIRE[p.look(i, j)];
      if (warm && grain(i, j) > far * 1.7 - 0.7) p.dot(i, j, warm);
    }
  }
};

const road = (p, top, deep) => {
  p.rect(0, top, p.w, deep, '-');
  for (let x = 0; x < p.w; x++) {
    if (chance(Math.floor(x / 3), 21) > 0.4) p.dot(x, top - 1, '-');
    p.dot(x, top, '_');
    if (chance(Math.floor(x / 4), 22) > 0.5) p.dot(x, top + deep, '-');
    p.dot(x, top + deep - 1, '_');
  }
  for (let i = 0; i < p.w / 26; i++) p.rect(i * 26 + 7, top + deep / 2 - 1, 13, 2, '=');
};

/**
 * A whole land. `horizon` is where the ground starts, `floor` where the picture ends and the boxes begin, and `way` where the road is.
 * If there is room for them: `light` is the place of the sun or the moon, `clouds` how high the clouds are, and `house` where somebody lives.
 * `low` is a sun that is going down, very large: [x, y, r]. Right of `to` there are no trees: something hides them there, or all but their feet.
 */
export const land = (p, name, { horizon, floor, way, deep = 22, night = false, light = null, low = null, clouds = null, house = null, to = p.w }) => {
  sky(p, horizon);
  if (low) { const [x, y, r] = low; p.oval(x, y, r + 5, r + 5, '4'); p.oval(x, y, r, r, 'Z'); }
  if (name !== 'cave') {
    if (night) stars(p, horizon);
    if (light) (night ? moon : sun)(p, ...light, 10);
    if (!night && clouds !== null) { cloud(p, p.w * 0.34, clouds + 8, 0.9); cloud(p, p.w * 0.62, clouds, 0.7); cloud(p, p.w * 0.95, clouds + 16, 0.9); }
  }
  ground(p, name, horizon, floor);
  p.far(() => LANDS[name](p, horizon, to, night, house));
  road(p, way, deep);
};
