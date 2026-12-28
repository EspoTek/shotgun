// The home screen: the time, the button to talk, what plays with one word to stop it, and the way to the rest.
import { print } from './poster.js';
import { short } from './words.js';
import { firm } from './faces.js';
import { $, reveal, say, word, dot } from './small.js';

const { car } = window;

let refusal = '';     // why the app couldn't do what was tapped, until the next thing happens
export const refuse = message => { refusal = message; };
export const forgive = () => { refusal = ''; };

/** One line, cut short before its letters get too small for a glance, and never drawn out to fill it. */
const line = (el, text, type) => print(el, short(text, 60), { ...type, face: { ...firm(type.face), wide: 100 }, most: 1, least: type.big * 1.2, flat: true });

export function show({ media, nav, warnings, surface, theme: { knobs } }, type) {
  const time = car.time().match(/\p{Nd}+/gu).join(':');
  const title = media && (media.title || media.app || 'Playing');
  // One thing stands with the time: why a tap did nothing, then the turn to take, then a warning, then the song.
  const turn = !refusal && nav && (nav.title || nav.text) ? nav : null;
  const notice = refusal || (turn ? '' : warnings.join(' '));
  const song = !turn && !notice && title;
  // The owner may have the song as the big thing. Then it is the time that is the line.
  const [big, small] = song && knobs.fills === 'song' ? [title, time] : [time, song];
  reveal('headline', 'dot', 'rest', turn && 'turn', notice && 'notice', song && 'line', media && !turn && 'play', media && media.playing && 'phones', surface === 'phone' && 'settings');

  if (turn) {
    const [far, way] = $('turn').children;
    far.hidden = !turn.title;
    way.hidden = !turn.text;
    const plate = { ...type, face: firm(type.face), align: type.align === 'centre' ? 'left' : type.align, middle: true };
    if (turn.title) print(far, short(turn.title, 30), { ...plate, most: 2 });
    if (turn.text) print(way, short(turn.text, 90), { ...plate, most: 3, least: type.least * 1.5 });
  }
  if (notice) say($('notice'), short(notice, document.documentElement.dataset.orient === 'portrait' ? 90 : 140));
  if (song) line($('line'), small, type);
  if (media && !turn) word($('play'), media.playing ? 'Pause' : 'Play', type);
  if (surface === 'phone') word($('settings'), 'Settings', type);
  word($('rest'), 'More', type);
  print($('headline'), short(big, 48), { ...type, foot: true });
  dot('Talk', 'listen', type);
}
