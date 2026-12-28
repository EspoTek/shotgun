// The home screen: the fire on the map, the time, the phone's battery, and the song or where to turn.
import { printMap } from './map.js';
import { fire, phones, trig } from './pictures.js';
import { $, changed, rem } from './small.js';

const root = document.documentElement;
const { car } = window;

export const talkTo = ({ theme }) => (theme.knobs.talk === 'trig' ? trig() : fire());
/** At home it has headphones on while music plays. */
export const atHome = state => talkTo(state) + (state.media && state.media.playing ? phones(state.theme.knobs.talk === 'trig' ? 10 : 0) : '');

/** `refusal` is why the app couldn't do what was tapped. */
export function show({ media, warnings, phone }, refusal) {
  $('battery').innerHTML = `${car.icon(phone.charging ? 'charging' : 'battery')}${phone.battery}%`;
  $('battery').toggleAttribute('data-low', phone.battery <= 20);
  const news = refusal || warnings.join(' ');
  $('notice').textContent = news;
  $('notice').hidden = !news;
  root.toggleAttribute('data-news', !!news);
  if (media) {
    $('toggle').innerHTML = car.icon(media.playing ? 'pause' : 'play');
    $('toggle').ariaLabel = media.playing ? 'Pause' : 'Play';
  }
}

/** The map behind it. It is printed again only when something on it is different. */
export function print(land, { night, theme }) {
  const { left, top, width } = $('spot').getBoundingClientRect();
  if (!changed('map', [land.country, land.seed, night, theme.knobs, left, top, innerWidth, innerHeight])) return;
  printMap($('country'), land, { at: [left + width / 2, top + width / 2], size: rem() / 10, clear: width * .4, gone: width * 1.25 });
}
