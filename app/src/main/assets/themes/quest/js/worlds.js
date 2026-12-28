// The five lands, seen from the side: a sky, what is far away, the ground, and a road along it.
import { chance, grain } from './paint.js';
import { cactus, crystal, lamp, mushroom, pine, tree } from './props.js';

/** The sky from the top of the sheet to `horizon`, in four colours that shade into each other. */
const sky = (p, horizon) => {
  for (let y = 0; y < horizon; y++) {
    const at = y / horizon * 3.4 - 0.2;
    for (let x = 0; x < p.w; x++) p.dot(x, y, '1234'[Math.max(0, Math.min(3, Math.floor(at + grain(x, y) * 0.9)))]);
  }
};

/** Stars, always the same ones. */
const stars = (p, horizon) => {
  for (let i = 0; i < p.w * horizon / 900; i++) {
    const x = Math.floor(chance(i, 1) * p.w), y = Math.floor(chance(i, 2) * horizon * 0.8);
    p.dot(x, y, chance(i, 3) > 0.7 ? '*' : 'C');
    if (chance(i, 4) > 0.93) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.dot(x + a, y + b, 'C');
  }
};
/** Everything under a line that goes up and down, with a lit edge. */
const range = (p, base, height, ink, edge, wide, thick = 2) => {
  for (let x = 0; x < p.w; x++) { const top = Math.round(base - height(x)); for (let y = top; y < base; y++) p.dot(x, y, y < top + thick ? edge : ink); }
};
const waves = (seed, big, long) => x => big * (0.55 + 0.3 * Math.sin(x / long + seed) + 0.15 * Math.sin(x / long * 2.7 + seed * 3));

/** What each land has behind its road. `h` is the horizon. */
const LANDS = {
  meadow(p, h) {
    range(p, h, waves(1, 30, 34), '5', '6');
    range(p, h + 1, waves(4, 13, 19), '9', '8', 0, 1);
    for (let x = 14; x < p.w; x += 52 + Math.floor(chance(x) * 38)) tree(p, x, h + 5 + chance(x, 2) * 3, 0.62 + chance(x, 5) * 0.3);
  },
  desert(p, h) {
    const mesa = (x, w, tall) => {
      p.shape([x - w, h, x - w * 0.72, h - tall, x + w * 0.72, h - tall, x + w, h], '655');
      for (let i = 1; i < 4; i++) p.rect(x - w * (0.72 + i * 0.07), h - tall + i * tall / 4, w * (1.44 + i * 0.14), 1, i % 2 ? '6' : '9');
      p.rect(x - w * 0.72, h - tall, w * 1.44, 2, '6');
    };
    mesa(p.w * 0.12, 34, 30); mesa(p.w * 0.52, 22, 22); mesa(p.w * 0.88, 44, 38);
    range(p, h + 2, waves(2, 8, 30), '9', '8', 0, 1);
    for (let x = 30; x < p.w; x += 62 + Math.floor(chance(x) * 40)) cactus(p, x, h + 7, 0.6 + chance(x, 5) * 0.3);
  },
  snow(p, h) {
    for (let x = -10, i = 0; x < p.w + 30; x += 38 + chance(i) * 22, i++) {
      const tall = 32 + chance(i, 7) * 24, w = tall * 0.95;
      p.shape([x - w, h, x, h - tall, x + w, h], '55'); p.shape([x, h - tall, x + w, h, x + w * 0.15, h], '9');
      p.shape([x - w * 0.4, h - tall * 0.6, x, h - tall, x + w * 0.4, h - tall * 0.6, x + w * 0.16, h - tall * 0.68, x + 1, h - tall * 0.54, x - w * 0.18, h - tall * 0.68], '8');
    }
    range(p, h + 2, waves(3, 9, 26), '7', '8', 0, 1);
    for (let x = 10; x < p.w; x += 24 + Math.floor(chance(x) * 24)) pine(p, x, h + 6 + chance(x, 2) * 3, 0.62 + chance(x, 5) * 0.3);
  },
  city(p, h, night) {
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
    for (let x = 24; x < p.w; x += 86) lamp(p, x, h + 9, 0.95, night);
  },
  cave(p, h) {
    // No sky here: rock hangs from above, and light falls through a hole.
    range(p, h, waves(5, 26, 17), '5', '6', 0, 1);
    for (let i = 0, x = -4; x < p.w; i++) {
      const w = 9 + chance(i, 8) * 15, long = 7 + chance(i, 9) * h * 0.36;
      p.shape([x, -1, x + w, -1, x + w * 0.55, long], '899'); x += w * 0.82;
    }
    for (let x = 24; x < p.w; x += 58 + Math.floor(chance(x) * 34)) crystal(p, x, h + 7, 0.62 + chance(x, 5) * 0.4);
    for (let x = 54; x < p.w; x += 71 + Math.floor(chance(x) * 30)) mushroom(p, x, h + 10, 0.8);
  },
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
 * A whole land. `horizon` is where the ground starts, `way` where the road is, and `deep` how deep that is.
 * `low` is a sun that is going down, very large: [x, y, r].
 */
export const land = (p, name, { horizon, way, deep, night = false, low = null }) => {
  sky(p, horizon);
  if (low) { const [x, y, r] = low; p.oval(x, y, r + 5, r + 5, '4'); p.oval(x, y, r, r, 'Z'); }
  if (night && name !== 'cave') stars(p, horizon);
  p.rect(0, horizon, p.w, p.h - horizon, '7');
  p.far(() => LANDS[name](p, horizon, night));
  road(p, way, deep);
};
