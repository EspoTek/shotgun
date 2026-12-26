// The character grid. A cell is twice as tall as it is wide, and both are whole numbers of the screen's own pixels,
// so that blocks and lines meet with no seam. Every size in the css is a number of cells.

export const grid = { cw: 12, ch: 24, cols: 58, rows: 20, shape: 'car' };

const root = document.documentElement;

/** Works out the grid for the screen there is. Returns whether it changed. */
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
  // As many rows, and columns, as a thumb needs: 76 px in the car, less on a phone held in the hand.
  // Never fewer than three, for an icon and a word.
  const key = Math.max(3, Math.ceil((shape === 'tall' ? 64 : 76) / ch));
  const thumb = Math.ceil(80 / cw);
  // What a key with a word under its icon has left for the icon, which is 16 pixels square.
  const icon = Math.max(1, Math.floor(((key * ch - ch - 12) * devicePixelRatio) / 16)) * (16 / devicePixelRatio);

  // The microphone's own block.
  const mic = { car: Math.ceil(128 / cw), tall: 9, split: Math.min(7, Math.ceil(84 / cw)) }[shape];

  const next = { cw, ch, cols, rows, shape, key, thumb, mic, icon: Math.min(icon, cw * 4) };
  if (Object.keys(next).every((k) => grid[k] === next[k])) return false;
  Object.assign(grid, next);
  root.dataset.shape = shape;
  // Too low for the home screen to have the clock over the prompt, what is playing and the keys.
  root.toggleAttribute('data-low', width > height && rows - 7 - key * 2 < 4);
  for (const [name, value] of [
    ['cw', `${cw}px`],
    ['ch', `${ch}px`],
    ['cols', cols],
    ['rows', rows],
    ['key', key],
    ['thumb', thumb],
    ['mic', mic],
    ['icon', `${next.icon}px`],
  ])
    root.style.setProperty(`--${name}`, value);
  return true;
}

/** How many cells wide a lamp can be, for so many across and down to go in a space: whole pixels, and never more than a cell. */
export const lampFor = (cols, across, rows = Infinity, down = 1) => {
  const pixels = grid.cw * devicePixelRatio;
  return Math.max(1, Math.floor(pixels * Math.min(1, cols / across, (rows * 2) / down))) / pixels;
};
