// What isn't on the home screen: the owner's buttons, what is playing with all of its own, what was asked for earlier, and the other looks.
import { lay, room } from './fields.js';
import { escape, icon, changed, picture } from './small.js';

const more = document.getElementById('more');
const page = more.querySelector('.page');
const tabs = more.querySelectorAll('[data-page]');
let isOpen = false;
let on = 'buttons';
let redraw = null;

export const open = () => isOpen;
export const shut = () => { isOpen = false; };
export const unfold = () => { isOpen = true; on = 'buttons'; redraw(); };
export function begin(draw) {
  redraw = draw;
  const back = document.getElementById('back');
  back.innerHTML = icon('back');
  back.addEventListener('click', () => { shut(); redraw(); });
  tabs.forEach(tab => tab.addEventListener('click', () => { on = tab.dataset.page; redraw(); }));
}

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
const row = item => {
  const say = againOrNull(item);
  const tag = say ? 'button' : 'div';
  return `<${tag} class="past" ${say ? `data-act="say" data-with="${escape(say)}"` : ''}>${icon(item.ok ? item.kind : 'cloud')}<p><b>${escape(about(item))}</b><span>${escape(when(item.at))}</span></p></${tag}>`;
};

const control = (what, sign, label) => `<button data-act="media" data-with="${what}" aria-label="${label}">${icon(sign)}</button>`;

const pages = {
  buttons({ shortcuts }) {
    const items = [{ icon: 'music', label: 'Playlists', act: 'say', with: 'show my playlists' }, ...shortcuts.map(s => ({ icon: s.icon, label: s.label, act: 'say', with: s.say })),
      { icon: 'theme', label: 'Looks', tap: () => { on = 'looks'; redraw(); }, plain: true }];
    page.replaceChildren();
    const { across, rows } = room(page);
    // As near to square as they go, and never too narrow for a word.
    const square = Math.round(Math.sqrt(items.length * page.clientHeight / page.clientWidth * .9));
    lay(page, items, Math.min(items.length, Math.max(Math.ceil(items.length / across), Math.min(rows, square, 5), 1)));
  },
  music({ media }) {
    if (!media) { page.innerHTML = '<p class="nothing">Nothing is playing.</p>'; return; }
    page.innerHTML = `<div class="song"><div class="cover"></div><p><b>${escape(media.title)}</b><span>${escape(media.artist || '')}</span></p>
      <div class="controls">${control('previous', 'previous', 'Back one')}${control('toggle', media.playing ? 'pause' : 'play', 'Play or pause')}${control('next', 'next', 'Next')}</div></div>`;
    const cover = page.querySelector('.cover');
    // Without a cover, the app's own icon stands in its place.
    picture(cover, [media.art && { at: media.art, as: 'cover art' }, media.appIcon && { at: media.appIcon, as: 'cover' }].filter(Boolean), () => { cover.innerHTML = icon('music'); });
  },
  earlier({ recent }) {
    page.innerHTML = recent.length ? `<div class="pasts">${recent.slice(0, 8).map(row).join('')}</div>` : '<p class="nothing">Nothing yet.</p>';
  },
  looks({ themes, theme }) {
    // Each look as a small view in its own colours.
    page.innerHTML = `<div class="looks">${themes.map(({ id, name, swatch }) => `<button class="look" data-act="theme" data-with="${escape(id)}" aria-pressed="${id === theme.id}">
      <i style="--one:${escape(swatch[0])};--two:${escape(swatch[1])};--three:${escape(swatch.at(-1))}"></i><b>${escape(name)}</b></button>`).join('')}</div>`;
  },
};

export function show(state) {
  if (!isOpen) return;
  tabs.forEach(tab => tab.setAttribute('aria-selected', tab.dataset.page === on));
  const { shortcuts, recent, themes, theme, media } = state;
  if (!changed('more', [on, { buttons: shortcuts, music: media && [media.title, media.artist, media.art, media.playing], earlier: [recent, new Date().toDateString()], looks: [themes, theme.id] }[on], page.clientWidth, page.clientHeight, theme.knobs.size, theme.knobs.font])) return;
  page.dataset.on = on;
  pages[on](state);
}
