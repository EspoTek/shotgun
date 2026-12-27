// The home screen: one big thing, and over it what is playing and the owner's buttons.
import { print, cased } from './poster.js';
import { escape, short } from './words.js';
import { firm, small } from './faces.js';
import { long } from './fit.js';
import { $, say, picture, word, dot } from './small.js';

const { car } = window;

let refusal = '';     // why the app couldn't do what was tapped, until the next thing happens
export const refuse = message => { refusal = message; };

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

/** What fills the screen: the next turn if there is one, and else what the owner likes to see. */
function big({ nav, media, theme: { knobs } }) {
  if (nav && (nav.title || nav.text)) return { is: 'turn', text: nav.title || nav.text };
  if (knobs.fills === 'song' && media && media.title) return { is: 'song', text: short(media.title, 48) };
  if (knobs.fills === 'greeting') return { is: 'greeting', text: [greeting(), knobs.name].filter(Boolean).join(' ') };
  return { is: 'clock', text: car.time().match(/\p{Nd}+/gu).join(':') };
}

/** The first of the owner's buttons that go into so many places, and one for the rest. A long word takes two places, to be readable. */
function buttons({ shortcuts }, places, type) {
  const el = $('buttons'), { columnGap, gridTemplateColumns } = getComputedStyle(el), columns = gridTemplateColumns.split(' ').length;
  const column = (el.clientWidth - parseFloat(columnGap) * (columns - 1)) / columns;
  const { face } = type, tall = parseFloat(getComputedStyle(document.documentElement).fontSize) * 2.6;
  const takes = ({ label }) => (long(cased(label, type.caps), small(face), face.legible) * tall / face.cap > column ? 2 : 1);
  let longs = columns > 3 ? 2 : places / columns;     // no more of them than one for each row of three
  const some = shortcuts.filter(s => {
    const n = takes(s);
    if (n > places || (n > 1 && !longs)) return false;
    places -= n; longs -= n - 1;
    return true;
  });
  const what = JSON.stringify(some.map(s => s.say));
  if (el.__what !== what) {
    el.__what = what;
    el.innerHTML = [...some.map(s => `<button class="word" data-act="say" data-with="${escape(s.say)}"><span class="set"></span></button>`), '<button class="word" id="rest" data-page="buttons"><span class="set"></span></button>'].join('');
  }
  some.forEach((s, i) => el.children[i].classList.toggle('long', takes(s) === 2));
  [...some.map(s => s.label), 'More'].forEach((label, i) => word(el.children[i].firstChild, label, type));
}

/** What is playing. With `alone` this row is the only one there is room for: then it has the way to the owner's buttons, instead of the way back. */
function song({ media }, isBig, alone, type) {
  picture($('cover'), media.art || media.appIcon);
  const [title, artist] = $('title').children;
  title.hidden = isBig;
  if (!isBig) print(title, short(media.title || media.app || 'Playing', 42), { ...type, face: firm(type.face), align: type.align === 'centre' ? 'left' : type.align, most: 3 });
  say(artist, media.artist || '');
  const words = [...$('song').querySelectorAll('.word')], [back, , , more] = words;
  back.hidden = alone;
  more.hidden = !alone;
  ['Back', media.playing ? 'Pause' : 'Play', 'Next', 'More'].forEach((label, i) => word(words[i].firstChild, label, type));
}

export function show(state, scene, type) {
  $('over').hidden = $('lists').hidden = scene !== 'home';
  if (scene !== 'home') { if (scene !== 'more') refusal = ''; return; }
  const { media, nav, warnings, surface } = state;
  const { is, text: headlined } = big(state);
  const upright = document.documentElement.dataset.orient === 'portrait', phone = surface === 'phone';
  const headline = $('headline');
  headline.hidden = $('dot').hidden = false;
  $('reason').hidden = $('who').hidden = $('cancel').hidden = true;

  // The time is somewhere small when something else is the big thing. The phone has the date and the settings too.
  $('turn').hidden = is !== 'turn' || !nav.title;
  // The way to the map.
  for (const el of [$('turn'), headline]) el.toggleAttribute('data-nav', is === 'turn');
  $('top').hidden = !phone && (is === 'clock' || (!$('turn').hidden && !upright));
  $('settings').hidden = !phone;
  if (phone) word($('settings').firstChild, 'Settings', type);
  say($('today'), is === 'clock' ? car.date() : `${car.time()}, ${new Date().toLocaleDateString([], { weekday: 'long' })}`);

  const notice = refusal || warnings.join(' ');
  $('notice').hidden = !notice;
  say($('notice'), short(notice, 140));

  // What is over the headline makes way when there is too little left for it: the buttons first, then the song, and
  // a warning when there is a turn to take.
  const dotted = $('dot').getBoundingClientRect(), least = dotted.height * .85;
  const alone = !upright && !!media && (!!notice || is === 'turn');
  $('song').hidden = !media;
  if (media) song(state, is === 'song', alone, type);
  $('buttons').hidden = alone;
  // Upright there are two rows of three, or one, or none, and More stands beside the dot. Otherwise there is one row, with More at its end.
  for (const places of upright ? [6, 3, 0] : alone ? [] : [5]) {
    buttons(state, places, type);
    if (headline.clientHeight >= least) break;
  }
  if (!upright && headline.clientHeight < least) $('buttons').hidden = true;
  if (headline.clientHeight < least) $('song').hidden = true;
  if (headline.clientHeight < least && !$('turn').hidden) $('notice').hidden = true;

  // The turn's plate is lower when a warning stands over it, so it is printed once that is settled.
  if (!$('turn').hidden) {
    const [icon, text, time] = $('turn').children;
    picture(icon, nav.appIcon);
    print(text, short(nav.text || '', 90), { ...type, face: firm(type.face), align: type.align === 'centre' ? 'left' : type.align, most: 3, least: type.least * 1.5 });
    print(time, car.time(), { ...type, face: small(type.face), most: 1, align: 'left' });
  }

  // Upright the dot has a row of its own. Otherwise the headline runs around it, and around the way to the playlists that stands over it.
  const gap = parseFloat(getComputedStyle($('over')).rowGap);
  $('lists').hidden = false;
  // It may reach into the place a finger has under the words over it, and no further.
  if (!upright && $('lists').offsetTop < headline.offsetTop - gap * 1.5) $('lists').hidden = true;
  word($('lists').firstChild, 'Playlists', type);
  const over = $('lists').hidden ? 0 : gap + $('lists').offsetHeight;
  const corner = upright ? undefined : { width: dotted.width + gap, height: dotted.height + over + gap / 2 };
  print(headline, headlined, { ...type, foot: true, corner, breaks: car.still ? 'few' : 'any', aloud: is === 'clock' ? car.time() : undefined });
  dot('Talk', 'listen', type);
}
