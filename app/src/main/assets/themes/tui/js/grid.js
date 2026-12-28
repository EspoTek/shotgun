// The character grid. A cell is twice as tall as it is wide, and both are whole numbers of the screen's own pixels,
// so that blocks and lines meet with no seam. Every size in the css is a number of cells.

export const grid = { cw: 12, ch: 24, cols: 64, rows: 19, shape: 'car' };

const root = document.documentElement;

/** Works out the grid for the screen there is. */
export function measure(knobs) {
  const width = innerWidth;
  const height = innerHeight;
  // A phone's own bars, over the top and the bottom of the page.
  const style = getComputedStyle(root);
  const bars = ['--safe-top', '--safe-bottom'].reduce((sum, name) => sum + parseFloat(style.getPropertyValue(name)), 0);
  // A wide screen has the same picture as a small one, larger.
  const shape = width > height ? 'car' : height > 640 ? 'tall' : 'split';
  const wanted = { car: height / 20, split: 24, tall: width / 19 }[shape];
  const tall = Math.min(40, Math.max(shape === 'tall' ? 18 : 24, wanted)) * (knobs.cells / 100);

  // Departure Mono is made of pixels, seven to a letter's width, and they have to be whole ones too.
  const step = knobs.font === 'departure' ? 7 : 1;
  const cw = (Math.max(1, Math.round(((tall / 2) * devicePixelRatio) / step)) * step) / devicePixelRatio;
  const ch = cw * 2;
  const cols = Math.floor(width / cw);
  const rows = Math.floor((height - bars) / ch);
  // As many rows as a thumb needs: 84 px in the car, less on a phone held in the hand.
  const key = Math.ceil((shape === 'tall' ? 64 : 84) / ch);

  // The prompt on the home screen, and the microphone's own block in it: square, if the words still go beside it.
  const prompt = Math.round(rows * { car: 0.37, split: 0.32, tall: 0.2 }[shape]);
  const mic = Math.min(prompt * 2, cols - 14);

  // What the car's home screen has over the prompt. A new message covers it, down to the edge of the prompt in the middle of its row,
  // or all that is over the keys where that is too little.
  const hero = rows - prompt - key;
  const letter = shape === 'car' && hero >= 7 ? hero + 0.5 : rows - key;

  // The icons are 16 pixels each way, and those are whole ones of the screen's too.
  const icon = (cells) => `${(Math.max(1, Math.floor((cells * cw * devicePixelRatio) / 16)) * 16) / devicePixelRatio}px`;
  const icons = { 'icon-small': icon(2.7), icon: icon(4), 'icon-large': icon(5.4), 'icon-mic': icon(Math.min(mic - 2, prompt * 2 - 3)) };

  Object.assign(grid, { cw, ch, cols, rows, shape, key, prompt, mic, hero, letter });
  root.dataset.shape = shape;
  for (const [name, value] of Object.entries({ cw: `${cw}px`, ch: `${ch}px`, cols, rows, key, prompt, mic, letter, ...icons })) root.style.setProperty(`--${name}`, value);
}
