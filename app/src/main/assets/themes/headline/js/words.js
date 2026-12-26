// Words, before they become letters.

/** A space that a line doesn't break at: between a number and what it counts. */
const TIED = '\u00a0';
/** The words of a text. */
export const words = text => text.trim().split(/[^\S\u00a0]+|(?<=\u00ad)/);

const UNIT = /(?<=\d)\s?(km\/h|km|min|mi|ft|m)\b/gi;
/** In capitals, but for units: 400 m is a distance, and 400 M is a lot of money. */
export const capitals = text => text.toLocaleUpperCase().replace(UNIT, unit => unit.toLowerCase());
export const tied = text => text.replace(UNIT, (_, unit) => TIED + unit);

/** Where a word may go on in the next line, marked as printers do it, with a soft hyphen: between two consonants, and before "-ing". */
const JOINT = /(?<=[a-z][aeiouy](?!ch|sh|th|ph|ck|gh|wh)[b-df-hj-np-tv-z])(?=[b-df-hj-np-tv-z][lr]?[aeiouy])|(?<=[a-z][aeiou][b-df-hj-np-tv-z])(?=ings?\b)/gi;
export const SOFT = '\u00ad';
const halve = word => (word.length < 13 ? word : [word.slice(0, Math.ceil(word.length / 2)), word.slice(Math.ceil(word.length / 2))].map(halve).join(SOFT));
/** The text with such marks in its longer words. One that has none, and is longer than any line, is cut in half. */
export const breakable = text => text.replace(JOINT, SOFT).replace(/[^\s\u00ad]{17,}/g, halve);

export const escape = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/** Quotes and apostrophes as a printer has them. */
export const curly = text => text.replace(/(^|[\s([])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([])'/g, '$1‘').replace(/'/g, '’');

/** Words that lead on to the next. No line ends on one: "Sultans / of Swing", not "Sultans of / Swing". */
const LEADS = "a|an|the|of|to|in|on|at|and|or|for|with|by|from|is|&|–|-|my|your|no\\.";
export const HANGERS = new RegExp(`^(${LEADS})$`, 'i');
const TAIL = new RegExp(`(\\s(${LEADS})|[\\s,.:;–…-])+$`, 'i');

/**
 * At most this many letters: first without what stands in brackets, then cut after a word. A short question at the end
 * ("… Send it?") is what has to be answered, so it stays.
 */
export function short(text, most) {
  if (text.length <= most) return text;
  const bare = text.replace(/\s*[([].*?[)\]]/g, '').trim() || text;
  if (bare.length <= most) return bare;
  const [, start, asked = ''] = bare.match(/^(.*?)((?<=[.!…]\s*)[^.!?…]{1,18}\?)?$/s);
  const cut = start.slice(0, Math.max(8, most - asked.length));
  const word = cut.lastIndexOf(' ');
  return `${(word > cut.length / 2 ? cut.slice(0, word) : cut).replace(TAIL, '')}…${asked && ` ${asked.trim()}`}`;
}
