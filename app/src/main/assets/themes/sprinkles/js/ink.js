// How everything here is drawn. A line is the shape itself, a little fatter and moved down and to the
// right (css/ink.css), so that it swells like a brush's. The colours are classes, so a flavour or the
// night changes them all.

const short = n => Math.round(n * 10) / 10;

/** An ellipse as a path. */
export const oval = (x, y, rx, ry = rx) => {
  const kx = rx * 0.552, ky = ry * 0.552;
  return `M${short(x - rx)},${short(y)}C${short(x - rx)},${short(y - ky)} ${short(x - kx)},${short(y - ry)} ${short(x)},${short(y - ry)}`
    + `C${short(x + kx)},${short(y - ry)} ${short(x + rx)},${short(y - ky)} ${short(x + rx)},${short(y)}`
    + `C${short(x + rx)},${short(y + ky)} ${short(x + kx)},${short(y + ry)} ${short(x)},${short(y + ry)}`
    + `C${short(x - kx)},${short(y + ry)} ${short(x - rx)},${short(y + ky)} ${short(x - rx)},${short(y)}Z`;
};

/** A filled shape with its line. */
export const inked = (d, colour, line = 11) => `<path class="line" d="${d}" stroke-width="${line}"/><path class="${colour}" d="${d}"/>`;

/** A filled shape without one: shade, shine, stripes. */
export const flat = (d, colour) => `<path class="${colour}" d="${d}"/>`;

/** One stroke of the brush. */
export const stroke = (d, width, colour = 'ink') => `<path class="stroke ${colour}" d="${d}" stroke-width="${width}"/>`;

/** Sprinkles stuck on something: [x, y, turn, colour 1-6], … */
export const rods = (list, size = 1) => list.map(([x, y, turn, colour]) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"><rect class="rod-line" x="-13" y="-5.5" width="27" height="13" rx="6.5"/><rect class="c${colour}" x="-12" y="-5.5" width="24" height="10" rx="5"/></g>`).join('');

/** What a shape is clipped to needs a name that nothing else on the page has. */
let made = 0;
export const name = what => `${what}-${++made}`;

/** The shade on the lower right of a shape: all of it, except an oval of light. */
export const shade = (clip, x, y, rx, ry) => `<g clip-path="url(#${clip})"><path class="shade" fill-rule="evenodd" d="M-300,-300H900V900H-300Z${oval(x, y, rx, ry)}"/></g>`;

export const clip = (id, d) => `<clipPath id="${id}"><path d="${d}"/></clipPath>`;
