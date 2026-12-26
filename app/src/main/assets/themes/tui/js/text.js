// Text on cells: how wide it is, how it wraps, and how large it can be.

const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{1f000}-\u{1faff}]/u;
const pieces = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const letters = (text) => [...pieces.segment(text)].map((p) => p.segment);
const cellsOf = (letter) => (WIDE.test(letter) ? 2 : 1);

/** How many cells a text takes. Chinese, Japanese, Korean and emoji take two for each letter. */
export const width = (text) => letters(text).reduce((n, letter) => n + cellsOf(letter), 0);

/** A text cut to a number of cells, with … where it was cut. */
export function cut(text, cells) {
  if (width(text) <= cells) return text;
  let out = '';
  let used = 1;
  for (const letter of letters(text)) {
    used += cellsOf(letter);
    if (used > cells) break;
    out += letter;
  }
  return `${out.trimEnd()}…`;
}

/** A text as lines of at most so many cells, broken between words, or within one that is longer than a line. */
function wrap(text, across) {
  const cells = Math.max(2, across); // the widest letter goes in, however little room there is
  const lines = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (line && width(`${line} ${word}`) > cells) {
      lines.push(line);
      line = '';
    }
    while (width(word) > cells) {
      let head = '';
      for (const letter of letters(word)) {
        if (width(head + letter) > cells) break;
        head += letter;
      }
      lines.push(head);
      word = word.slice(head.length);
    }
    line = line ? `${line} ${word}` : word;
  }
  if (line || !lines.length) lines.push(line);
  return lines;
}

/** Whether all of a text goes in a space at a size, with no word broken. */
export function goes(text, cols, rows, size) {
  const across = Math.floor(cols / size);
  return text.split(/\s+/).every((word) => width(word) <= across) && wrap(text, across).length * size <= rows;
}

/**
 * The largest of `sizes` (in cells to a letter) at which the text goes in a space, and its lines at that size.
 * `lead` is how many letters of each line are taken by something else, such as a bullet.
 */
export function fit(text, cols, rows, sizes = [3, 2, 1], lead = 0) {
  const longest = Math.max(...text.split(/\s+/).map(width));
  for (const size of sizes) {
    const across = Math.floor(cols / size) - lead;
    if (size > 1 && longest > across) continue;
    const lines = wrap(text, across);
    if (lines.length * size <= rows) return { size, lines };
  }
  const size = sizes.at(-1);
  const across = Math.floor(cols / size) - lead;
  const lines = wrap(text, across);
  const most = Math.max(1, Math.floor(rows / size));
  if (lines.length <= most) return { size, lines };
  return { size, lines: [...lines.slice(0, most - 1), cut(lines.slice(most - 1).join(' '), across)] };
}

/** Puts a text in an element, with each letter that isn't one cell wide held to its two. */
export function put(el, text) {
  if (!WIDE.test(text)) {
    if (el.textContent !== text || el.childElementCount) el.textContent = text;
    return;
  }
  el.replaceChildren(
    ...text
      .split(new RegExp(`(${WIDE.source}\\ufe0f?)`, 'u'))
      .filter(Boolean)
      .map((part) => {
        if (!WIDE.test(part)) return part;
        const wide = document.createElement('i');
        wide.className = 'wide';
        wide.textContent = part;
        return wide;
      }),
  );
}

/** The end of a text that is too long for a space, with … where it was cut: how words still being said are shown. */
export function ending(text, cols, rows) {
  const lines = wrap(text, cols);
  return lines.length <= rows ? text : `…${lines.slice(-rows).join(' ')}`;
}

/** Words in an element, as large as they fit it, with a cursor after them if there is to be one. */
export function write(el, text, { cols, rows, sizes, cursor = false }) {
  const { size, lines } = fit(text, cols, rows, sizes, cursor ? 1 : 0);
  el.classList.add('words');
  el.dataset.size = size;
  el.replaceChildren(
    ...lines.map((line) => {
      const row = document.createElement('span');
      row.className = 'row';
      put(row, line);
      return row;
    }),
  );
  if (!cursor) return;
  const block = document.createElement('i');
  block.className = 'cursor';
  el.lastChild.append(block);
}
