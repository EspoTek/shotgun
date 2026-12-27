// The words this theme adds to the car's own.
import { VERBS } from './verbs.js';

/** What is asked for on the home screen. */
export const ASK = 'What’ll it be?';

/** Examples of what can be said, for under the prompt on the phone. */
export const TRY = ['play sultans of swing', 'tell mum i’m on my way', 'navigate to bunnings', 'take a note', 'play john 3 16', 'gemini'];

// A question to the driver, and its answer, look like a tool call in Claude Code and t3tui: Music(Sultans of Swing).
const TOOL = { bible: 'Bible', call: 'Call', gemini: 'Gemini', alarm: 'Alarm', music: 'Music', note: 'Note', theme: 'Theme', thread: 'T3' };

/** The name of the tool: WhatsApp for a message by WhatsApp, Google Maps for directions with it. */
export const tool = (command) => TOOL[command.kind] ?? command.app ?? command.label;
export const call = (command) => (command.subject ? `${tool(command)}(${command.subject})` : tool(command));

/** What is left of a text once the subject of its command and the words the car puts to it are taken away: '' if it is no news. */
export const news = ({ text, command }) => (command ? text.replace(command.subject, '').replace(/^(finding|sent|saved|t3 thread started)?[\s:.…]*/i, '') : text);

/** A verb pair for a command, of at most so many letters: the same command keeps its verb. */
export function verb(seed, tapir, most) {
  if (!tapir) return ['Working', 'Worked'];
  let sum = 0;
  for (const letter of seed) sum = (sum * 31 + letter.codePointAt(0)) >>> 0;
  const short = VERBS.filter(([now]) => now.length <= most);
  return short[sum % short.length];
}

// What a video's title has round the song: (Official Music Video), [HD], (Lyrics).
const EXTRAS = /\s*[([][^)\]]*\b(?:official|lyrics?|audio|video|visuali[sz]er|hd|hq|4k|remaster(?:ed)?)\b[^)\]]*[)\]]/gi;

/** A song's title without that, or the artist in front of it, for where the whole of it is too long to be large. */
export function songOnly({ title, artist }) {
  let short = title.replace(EXTRAS, '').trim();
  const by = artist ? short.match(/^(.+?)\s+[-–—]\s+(.+)$/) : null;
  if (by && by[1].toLowerCase() === artist.toLowerCase()) short = by[2];
  return short || title;
}

/** A length of time as 5:48. */
export const clock = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n) => String(n).padStart(2, '0');
  return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};

export const ago = (at) => {
  const minutes = Math.floor((Date.now() - at) / 60000);
  return minutes < 1 ? 'now' : minutes < 60 ? `${minutes}m` : minutes < 1440 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / 1440)}d`;
};

/** ▓▓▓▓░░ for a part of a whole, 0 to 1. */
export const bar = (part, cells) => {
  const full = Math.round(Math.min(1, Math.max(0, part)) * cells);
  return ['▓'.repeat(full), '░'.repeat(cells - full)];
};

/** What an outcome says in lights: two words, as long as they are certain to be true. */
export function inLights({ command, text }, media) {
  const kind = command?.kind;
  if ((kind === 'music' || kind === 'bible') && media?.playing) return kind === 'bible' ? ['GOOD', 'BOOK'] : ['NOW', 'PLAYING'];
  if (kind === 'message' && /^sent/i.test(text)) return ['MESSAGE', 'SENT'];
  if (kind === 'note' && /^saved/i.test(text)) return ['NOTE', 'SAVED'];
  if (kind === 'thread' && /started/i.test(text)) return ['THREAD', 'STARTED'];
  if (kind === 'navigate') return ['ROAD', 'TRIP'];
  if (kind === 'gemini') return ['OVER', 'OUT'];
  if (kind === 'call') return ['RING', 'RING'];
  if (kind === 'theme') return ['NEW', 'THREADS'];
  return ['ALL', 'DONE'];
}
