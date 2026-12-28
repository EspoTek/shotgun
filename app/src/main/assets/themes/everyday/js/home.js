// The home screen: the time, what is playing, and a button that leads to the rest.
import { changed, fit, icon, within } from './small.js';

const $ = id => document.getElementById(id);
const root = document.documentElement;

export function show({ media, nav, phone, warnings, theme: { knobs } }, refusal) {
  $('battery').firstChild.innerHTML = icon(phone.charging ? 'charging' : 'battery');
  $('battery').lastChild.textContent = `${phone.battery}%`;
  $('battery').toggleAttribute('data-low', phone.battery <= 20 && !phone.charging);
  const news = refusal || warnings.join(' ');
  root.toggleAttribute('data-turn', !!nav);
  root.toggleAttribute('data-notice', !!news);
  $('notice').hidden = !news;
  $('notice').firstChild.textContent = news;
  const looks = [innerWidth, innerHeight, getComputedStyle(root).fontSize, knobs.font];
  if (news && changed('notice', [news, looks])) within($('notice').firstChild, $('notice'), innerHeight * .33, 1.7, 22);

  $('playing').hidden = !media || !!nav;     // the next turn matters more
  if ($('playing').hidden) return;
  $('playing').querySelector('[data-with=toggle]').innerHTML = icon(media.playing ? 'pause' : 'play');
  $('title').textContent = media.title;
  if (changed('title', [media.title, looks])) fit($('title'), 3.4, 24);
}
