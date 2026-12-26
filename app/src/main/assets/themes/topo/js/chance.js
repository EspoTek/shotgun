// Chance that comes out the same every time it starts from the same seed: a day has one map, however often it is drawn.

/** A number for a piece of text. */
export function seedOf(text) {
  let hash = 2166136261;
  for (const letter of text) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  return hash >>> 0;
}

/** A function that gives the next number from 0 to 1, each time it is called. */
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth bumps, one to each unit of distance, from about -1 to 1 (gradient noise). */
export function bumps(seed) {
  const roll = dice(seed);
  const order = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const lean = Float32Array.from({ length: 512 }, (_, i) => (i % 2 ? Math.sin : Math.cos)((i >> 1) * Math.PI / 128));
  const corner = (ix, iy, x, y) => {
    const i = order[(order[ix & 255] + iy) & 255] * 2;
    return lean[i] * x + lean[i + 1] * y;
  };
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const top = corner(ix, iy, fx, fy) * (1 - u) + corner(ix + 1, iy, fx - 1, fy) * u;
    const foot = corner(ix, iy + 1, fx, fy - 1) * (1 - u) + corner(ix + 1, iy + 1, fx - 1, fy - 1) * u;
    return (top * (1 - v) + foot * v) * 1.5;
  };
}

/** Bumps on bumps: each layer twice as fine and half as high as the one before. */
export const rough = (noise, x, y, layers) => {
  let sum = 0;
  for (let i = 0, size = 1; i < layers; i++, size *= 2) sum += noise(x * size + i * 17.3, y * size - i * 9.1) / size;
  return sum;
};
