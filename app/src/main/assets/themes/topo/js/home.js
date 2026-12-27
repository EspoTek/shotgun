// The home screen: today's map, and what stands in its margin.
import { fire, phones, trig } from './pictures.js';
import { printMap } from './map.js';
import { NAMES } from './names.js';
import { $, changed, entry, escape, fit, fitLabels, rem, sample } from './small.js';
import { drawWalk, planWalk, step } from './walk.js';
import { unfold } from './more.js';

const root = document.documentElement;
const { car } = window;

export const talkTo = ({ theme }) => (theme.knobs.talk === 'trig' ? trig() : fire());
/** At home it has headphones on while music plays. */
export const atHome = state => talkTo(state) + (state.media && state.media.playing ? phones(state.theme.knobs.talk === 'trig' ? 10 : 0) : '');

function corner(refusal, { nav, warnings }) {
  const news = refusal || warnings.join(' ');
  $('notice').hidden = !news;
  $('notice').firstElementChild.textContent = news;
  root.dataset.corner = nav || news ? 'full' : 'clock';
  root.toggleAttribute('data-both', !!(nav && news));
}

function margin({ media, recent, theme }) {
  const box = $('margin');
  if (changed('margin', [media && [media.title, media.artist, media.art, media.appIcon, media.playing], !media && recent.slice(0, 2), innerWidth, innerHeight, theme.knobs.letters])) {
    if (media) {
      box.innerHTML = `<div class="cover none">${car.icon('music')}</div>
        <div class="song"><div><b>${escape(media.title)}</b></div><span>${escape(media.artist || media.app || '')}</span></div>
        <button class="plate lists" data-act="say" data-with="show my playlists">Playlists</button>
        <div class="controls">
          <button class="plate" data-act="media" data-with="previous" aria-label="Previous">${car.icon('previous')}</button>
          <button class="plate solid" data-act="media" data-with="toggle" aria-label="${media.playing ? 'Pause' : 'Play'}">${car.icon(media.playing ? 'pause' : 'play')}</button>
          <button class="plate" data-act="media" data-with="next" aria-label="Next">${car.icon('next')}</button>
        </div>`;
      cover(box.querySelector('.cover'), [[media.art, 'cover'], [media.appIcon, 'cover app']].filter(([src]) => src));
      fit(box.querySelector('.song b'), 3.4, 2.2);
    } else if (recent.length) {
      box.innerHTML = `<div class="entries">${recent.slice(0, 2).map(entry).join('')}</div>`;
    } else {
      box.innerHTML = `<p class="hint">Tap the ${theme.knobs.talk === 'trig' ? 'trig point' : 'fire'} and say what you want.<span>Try “play” and the name of a song.</span></p>`;
    }
  }
}

/** The cover, or the app's own icon where there is none or it doesn't load. */
function cover(place, [first, ...rest]) {
  if (!first) return;
  const picture = new Image();
  [picture.src, picture.className] = first;
  picture.alt = '';
  picture.onerror = () => { picture.replaceWith(place); cover(place, rest); };
  place.replaceWith(picture);
}

function legend({ shortcuts, theme }) {
  const isTall = innerWidth < innerHeight, isPhone = innerWidth / innerHeight < .6;
  // Two cards on the phone's map need the room of one row.
  const most = isPhone ? ('both' in root.dataset ? 6 : 10) : isTall ? 2 : 6;
  if (!changed('legend', [shortcuts, most, innerWidth, innerHeight, theme.knobs.letters])) return;
  const shown = shortcuts.slice(0, most), box = $('legend');
  const few = !isTall && shown.length && shown.length < 3;
  root.toggleAttribute('data-bare', !shown.length);
  root.toggleAttribute('data-full', isPhone && shown.length > 6);
  box.toggleAttribute('data-few', few);
  // The way to the playlists comes after the owner's own. Beside a map it is with what plays: there is no room for it here.
  const lists = !isTall || isPhone ? `<button class="sample more lists" data-act="say" data-with="show my playlists"><i>${car.icon('music')}</i><span>Playlists</span></button>` : '';
  box.innerHTML = shown.map(sample).join('') + lists + `<button class="sample more"><i>${car.icon('map')}</i><span>More</span></button>`;
  // The last one takes what is left of its row.
  const across = isPhone ? 4 : isTall ? 3 : few ? 1 : 2, before = shown.length + (lists ? 1 : 0), wide = across - before % across;
  box.lastElementChild.style.gridColumn = `span ${wide}`;
  box.style.setProperty('--across', across);
  // In a row by itself it needs only the height of a button.
  box.style.gridTemplateRows = !isTall && wide === across && shown.length ? `repeat(${Math.ceil(before / across)}, minmax(0, 1fr)) 7.6rem` : '';
  box.lastElementChild.toggleAttribute('data-wide', wide > 1 || few);
  if (few) box.querySelector('.lists').toggleAttribute('data-wide', true);
  box.lastElementChild.addEventListener('click', unfold);
  fitLabels(box.querySelectorAll('.sample:not([data-wide]) span'), { isEven: isPhone });
}

/** Where words stand on the map, so that no line runs through them. */
function boxes(map) {
  const time = $('time').getBoundingClientRect(), date = document.createRange();
  date.selectNodeContents($('time').lastElementChild);
  // The same for every time of the day, or the map would be printed again when the clock moves on.
  const clock = parseFloat(getComputedStyle($('time').firstElementChild).fontSize) * 2.75;
  const words = { left: time.left, top: time.top, right: time.left + Math.max(clock, date.getBoundingClientRect().width), bottom: time.bottom };
  const cards = [...document.querySelectorAll('#corner article:not([hidden]), #settings:not([hidden])')].map(el => el.getBoundingClientRect());
  return [words, ...cards].map(r => [r.left - map.left, r.top - map.top, r.right - map.left, r.bottom - map.top].map(Math.round));
}

/** The map itself. It is printed again only when something on it is different. */
export function print(land, state) {
  const { knobs } = state.theme, size = rem() / 10;
  const map = $('map').getBoundingClientRect(), spot = $('spot').getBoundingClientRect();
  const clear = boxes(map);
  if (!changed('map', [land.country, land.seed, state.night, knobs, clear, map.width, map.height, spot.top])) return;
  const about = {
    at: [spot.left + spot.width / 2 - map.left, spot.top + spot.height / 2 - map.top],
    size, away: spot.width / 2, clear, width: map.width, height: map.height,
  };
  const { width, height } = map, [x, y] = about.at;
  if ('bare' in root.dataset) { const r = $('legend').getBoundingClientRect(); about.clear = [...clear, [r.left - map.left, r.top - map.top, r.right - map.left, r.bottom - map.top]]; }
  const walk = planWalk(land, about);
  printMap($('country'), land, {
    ...about,
    lines: knobs.lines, shading: knobs.shading / 100, grid: knobs.grid, names: NAMES[land.country], band: 7 * size, veil: .4,
    // Names keep off the walk.
    keep: walk ? walk.line.filter((_, i) => i % 6 === 0).map(([px, py]) => [px - 16 * size, py - 16 * size, px + 16 * size, py + 16 * size]) : [],
    torch: state.night ? [x - width * .1, y + height * .02, Math.max(width, height) * .74] : null,
    compass: !('bare' in root.dataset) && innerWidth > innerHeight ? [width - 32 * size, height - 34 * size, 19 * size] : null,
  });
  drawWalk(walk);
}

export function show(state, refusal) {
  corner(refusal, state);
  margin(state);
  legend(state);
  // What plays is on the page already.
  $('log').innerHTML = state.surface === 'phone' && state.media ? state.recent.filter(({ subject }) => subject !== state.media.title).slice(0, 1).map(entry).join('') : '';
  for (const id of ['walk', 'walker']) $(id).style.display = state.media ? '' : 'none';
  step(state);
}
