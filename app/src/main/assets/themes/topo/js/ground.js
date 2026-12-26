// The ground of a map: how high every place in the window is, how much light falls on it, and the flat colours that go under the lines.
import { bumps, dice } from './chance.js';
import { parts, ramp } from './inks.js';

/** Looks at the land through a window. `at` is where the summit is in it, in pixels, and `size` how many pixels one unit of the land is.
    The height is taken every 4 units, so a big screen takes no more work than a small one. */
export function survey(land, { width, height, at: [sx, sy], size }) {
  const step = 4 * size, across = Math.ceil(width / step) + 2, down = Math.ceil(height / step) + 2;
  const heights = new Float32Array(across * down), light = new Float32Array(across * down), woods = new Float32Array(across * down);
  const whole = land.top - land.foot, steep = 21 / whole;
  const x = i => i * 4 - sx / size, y = j => j * 4 - sy / size;
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) heights[j * across + i] = land.at(x(i), y(j));
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < across; i++) {
      const at = j * across + i;
      const dx = (heights[at + (i < across - 1 ? 1 : 0)] - heights[at - (i ? 1 : 0)]) * steep, dy = (heights[at + (j < down - 1 ? across : 0)] - heights[at - (j ? across : 0)]) * steep;
      // The light comes from the top left, as on every map. 0 is what flat ground gets.
      light[at] = land.sea && heights[at] < 0 ? 0 : (dx * .5 + dy * .5 + Math.SQRT1_2) / Math.sqrt(1 + dx * dx + dy * dy) - Math.SQRT1_2;
      // There are trees where this is over 0. None grow above the tree line.
      if (land.woodsAt) woods[at] = land.woodsAt(x(i), y(j)) - land.woods - Math.max(0, (heights[at] - land.foot) / whole - land.treeline) * 4;
    }
  }
  return { step, across, heights, light, woods };
}

/** Prints the colours: one for each `layer` of so many metres, one for woods, a few for the sea, and over them the shading of the hills. */
export function tint(ctx, land, { step, across, heights, light, woods }, { width, height, layer, shading, dots }) {
  const pixel = step / dots;     // it is printed small, and drawn larger: the eye takes its sharpness from the lines
  const w = Math.ceil(width / pixel), h = Math.ceil(height / pixel), picture = ctx.createImageData(w, h), { data } = picture;
  const country = ramp('low', 'mid', 'high', 'top'), sea = ramp('sea', 'deep'), wood = parts('woods'), shade = parts('shade'), shine = parts('shine');
  const ragged = bumps(land.seed + 9), roll = dice(land.seed), specks = Float32Array.from({ length: 4099 }, () => (roll() - .5) * 5);     // the grain of the paper
  const whole = land.top - land.foot;
  for (let y = 0, to = 0; y < h; y++) {
    const gy = y / dots, j = Math.floor(gy), fy = gy - j;
    for (let x = 0; x < w; x++, to += 4) {
      const gx = x / dots, i = Math.floor(gx), fx = gx - i, at = j * across + i;
      const between = of => (of[at] * (1 - fx) + of[at + 1] * fx) * (1 - fy) + (of[at + across] * (1 - fx) + of[at + across + 1] * fx) * fy;
      const metres = between(heights);
      let ink = country, n;
      if (land.sea && metres < 0) {
        ink = sea;
        n = Math.min(255, Math.floor(-metres / 22) * 42) * 4;
      } else if (land.woodsAt && between(woods) + ragged(gx * .4, gy * .4) * .05 > 0) {
        ink = wood;
        n = 0;
      } else {
        const middle = (Math.floor(metres / layer) + .5) * layer;
        n = Math.round(Math.max(0, Math.min(1, (middle - land.foot) / whole)) * 255) * 4;
      }
      const l = between(light), over = l < 0 ? shade : shine, much = l < 0 ? Math.min(.72, -l * shading * .95) : Math.min(.8, l * shading * .8);
      const speck = specks[(y * w + x) % specks.length];
      for (let c = 0; c < 3; c++) data[to + c] = ink[n + c] + (over[c] - ink[n + c]) * much + speck;
      data[to + 3] = 255;
    }
  }
  const small = new OffscreenCanvas(w, h);
  small.getContext('2d').putImageData(picture, 0, 0);
  ctx.drawImage(small, 0, 0, w * pixel, h * pixel);
}
