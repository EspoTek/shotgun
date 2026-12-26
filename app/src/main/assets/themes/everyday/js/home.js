// The home screen: the greeting, what is playing, the buttons, and what was asked for earlier.
import { lay, room } from './fields.js';
import { escape, changed, fit, icon, picture, within } from './small.js';
import { unfold } from './more.js';

const $ = id => document.getElementById(id);
const root = document.documentElement;

const greeting = (hour, name) => {
  const good = hour >= 4 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening';
  return (name ? `${good}, ${name}` : good).replace(' ', '\u00a0');
};

/** When something was, by the clock: "ten minutes ago" would be wrong a minute later, on a screen that stands still. */
const when = at => {
  const then = new Date(at), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000);
  if (days > 1) return then.toLocaleDateString([], days < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
  const time = then.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !window.car.state.phone.clock24 });
  return days ? `Yesterday, ${time}` : time;
};

/** What it was about. An item can lack any of these but its label. */
const about = ({ kind, label, subject, text, ok }) => (!ok ? text || label : kind === 'message' ? label : subject || text || label);

/** What to say to have it done again, or null for the kinds where saying it isn't all it takes. */
const againOrNull = ({ kind, subject }) => (!subject ? null
  : kind === 'music' || kind === 'bible' ? `play ${subject}`
    : kind === 'navigate' ? `navigate to ${subject}` : null);

/** Something that was asked for before, as a row. A tap does it again where that is possible. */
export const row = item => {
  const say = againOrNull(item);
  const tag = say ? 'button' : 'div';
  return `<${tag} class="past" ${say ? `data-act="say" data-with="${escape(say)}"` : ''}>${icon(item.ok ? item.kind : 'cloud')}<p><b>${escape(about(item))}</b><span>${escape(when(item.at))}</span></p></${tag}>`;
};

function hello({ theme: { knobs }, warnings, nav }, refusal) {
  const news = refusal || warnings.join(' ');
  $('day').textContent = new Date().toLocaleDateString([], { weekday: 'long' });
  $('greeting').textContent = greeting(new Date().getHours(), knobs.name.trim());
  root.toggleAttribute('data-turn', !!nav);
  root.toggleAttribute('data-notice', !!news);
  $('notice').hidden = !news;
  $('notice').firstChild.textContent = news;
  const looks = [innerWidth, innerHeight, getComputedStyle(root).fontSize, knobs, news, !!nav];
  if (changed('greeting', [$('greeting').textContent, looks])) {
    const room = $('greeting').parentElement;
    room.style.cssText = '';
    fit($('greeting'), knobs.photo ? 3.6 : 4.6, 28);
    if (knobs.photo) {     // the corner it stands on is no bigger than it needs to be
      const words = document.createRange();
      words.selectNodeContents($('greeting'));
      const { width, height } = words.getBoundingClientRect();
      room.style.cssText = `width:${Math.ceil(width) + 2}px;height:${Math.ceil(height)}px`;
    }
  }
  if (news && changed('notice', [looks, nav])) {
    // It matters more than the greeting, which makes room when it has to.
    const write = () => within($('notice').firstChild, $('notice'), parseFloat(getComputedStyle($('hello')).maxHeight), 1.5, 22);
    root.removeAttribute('data-crowded');
    if (!write()) { root.setAttribute('data-crowded', ''); write(); }
  }
}

function playing({ media, theme: { knobs } }) {
  $('playing').hidden = !media;
  if (!media) return;
  $('toggle').innerHTML = icon(media.playing ? 'pause' : 'play');
  $('title').textContent = media.title;
  const bare = 'bare' in root.dataset;
  if (changed('title', [media.title, innerWidth, innerHeight, knobs.size, knobs.font, knobs.parts, bare])) fit($('title'), bare ? 3.4 : 2.6, 22);
  if (!changed('cover', [media.art, media.appIcon])) return;
  const cover = $('cover');
  // Without a cover, the app's own icon stands in its place.
  const pictures = [media.art && { at: media.art, as: 'art' }, media.appIcon && { at: media.appIcon, as: 'app' }].filter(Boolean);
  picture(cover, pictures, () => { cover.className = 'none'; cover.innerHTML = icon('music'); });
}

function earlier({ recent, media }) {
  $('earlier').innerHTML = recent.length ? recent.slice(0, 3).map(row).join('')
    : media ? '' : `<p class="hint">Tap the ${root.dataset.light === 'dark' ? 'moon' : 'sun'} and say what you’d like.<span>Try “play” and the name of a song.</span></p>`;
}

/** The owner's own buttons, as far as they are wanted on the home screen. */
const mine = ({ shortcuts, theme: { knobs } }) => (knobs.parts === 'all' || knobs.parts === 'buttons' ? shortcuts : []).map(s => ({ icon: s.icon, label: s.label, act: 'say', with: s.say }));

function fields(own, knobs) {
  const box = $('fields');
  if (!own.length) { box.replaceChildren(); changed('fields', null); return; }
  const { across, rows } = room(box);
  const items = [...own.slice(0, across * rows - 1), { icon: 'more', label: 'More', tap: unfold, plain: true }];
  if (!changed('fields', [items, across, rows, box.clientWidth, box.clientHeight, knobs.size, knobs.font])) return;
  lay(box, items, Math.ceil(items.length / across));
}

export function show(state, refusal) {
  const own = mine(state);
  // Without any, what is playing gets their room, and a plain button leads to the rest.
  root.toggleAttribute('data-bare', !own.length);
  hello(state, refusal);
  playing(state);
  earlier(state);
  fields(own, state.theme.knobs);
}
