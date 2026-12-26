// The song's cover, as the painter of this world would do it: 40 x 40 pixels, in as few colours as a picture was allowed.
import { grain } from './paint.js';

/** The `n` colours that stand for a picture best: split what varies most, again and again. */
const pick = (pixels, n) => {
  const boxes = [pixels];
  const spread = box => [0, 1, 2].map(c => { let low = 255, high = 0; for (const p of box) { low = Math.min(low, p[c]); high = Math.max(high, p[c]); } return high - low; });
  while (boxes.length < n) {
    const spreads = boxes.map(b => Math.max(...spread(b)) * Math.sqrt(b.length)), i = spreads.indexOf(Math.max(...spreads)), box = boxes[i], s = spread(box), c = s.indexOf(Math.max(...s));
    if (box.length < 2) break;
    box.sort((a, b) => a[c] - b[c]);
    boxes.splice(i, 1, box.slice(0, box.length >> 1), box.slice(box.length >> 1));
  }
  return boxes.map(b => [0, 1, 2].map(c => b.reduce((sum, p) => sum + p[c], 0) / b.length));
};

/** The picture at `src`, painted `w` x `h` pixels large. `few` are the only colours there are, or null for the picture's own best twelve. */
export const paint = async (src, w, h, few) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = canvas.getContext('2d', { willReadFrequently: true }), image = new Image();
  image.src = src;
  await image.decode();
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight), wide = image.naturalWidth * scale, high = image.naturalHeight * scale;
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, (w - wide) / 2, (h - high) / 2, wide, high);
  const d = g.getImageData(0, 0, w, h), pixels = [];
  for (let i = 0; i < d.data.length; i += 4) pixels.push([d.data[i], d.data[i + 1], d.data[i + 2]]);
  const colours = few || pick([...pixels], 12), rough = few ? 70 : 26;
  pixels.forEach((p, i) => {
    const push = (grain(i % w, Math.floor(i / w)) - 0.5) * rough;
    let best = 0, least = Infinity;
    colours.forEach((c, n) => {
      const far = few ? Math.abs((p[0] - c[0]) * 0.3 + (p[1] - c[1]) * 0.59 + (p[2] - c[2]) * 0.11 + push) : (p[0] + push - c[0]) ** 2 + (p[1] + push - c[1]) ** 2 + (p[2] + push - c[2]) ** 2;
      if (far < least) { least = far; best = n; }
    });
    d.data.set(colours[best], i * 4);
  });
  return d;
};
