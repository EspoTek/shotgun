// A new message, over whatever is there: whose it is, and what it says as large as it goes in. index.html has the rest of it.
import { write } from './text.js';
import { grid } from './grid.js';

const [from, text] = document.querySelectorAll('#letter p');

export function letter({ message }) {
  if (!message) return;
  const split = grid.shape === 'split';
  const [cols, rows] = [grid.cols - (split ? 4 : 11), Math.floor(grid.letter) - 1];
  // On a narrow screen the app's icon is before the name, and what it says goes under both.
  const name = { cols: split ? cols - 5 : cols, rows: 2 };
  const taken = write(from, message.from, { ...name, sizes: [2, split ? 1 : 1.5] });
  write(text, message.text, { cols, rows: rows - (split ? 2.5 : taken), sizes: [2, 1.5] });
}
