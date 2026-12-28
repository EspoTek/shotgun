// Nothing is under way: the time, the phone's battery, Shifty, the prompt, which is the microphone, and what is playing or where to turn.
import { fit, goes, width, write } from './text.js';
import { grid } from './grid.js';
import { h, slot } from './page.js';
import { icon } from './icon.js';
import { shifty } from './shifty.js';
import { songOnly } from './copy.js';

/** He lies down beside a song, sleeps when it is paused, and stands when there is none. */
const poseFor = ({ media, warnings }) => (warnings.length ? 'worried' : !media ? 'stand' : media.playing ? 'rest' : 'asleep');

export const home = {
  name: 'home',

  /** What a change of makes this another page. */
  key: ({ media, nav, warnings }) => `home ${Boolean(media)} ${Boolean(nav)} ${warnings.join()}`,

  build(page, state, { openMenu }) {
    const { shape, cols, mic, hero: over } = grid;
    const { knobShifty } = document.documentElement.dataset;
    const beside = shape === 'car';
    if (!state.media && !state.nav) page.el.classList.add('quiet');

    const time = h('p.time.large');
    const perch = h('i.perch');
    const battery = h('p.battery');
    const hero = h('div.hero', {}, h('div.clock', {}, time, battery), perch);
    if (state.warnings.length) {
      page.el.classList.add('warned');
      // Under the time, which gives way when there is little room. Beside the map so does the song: see `song`.
      const small = shape === 'split' || (beside && over < 7);
      const room = { car: over, split: over - 2.5, tall: 8 }[shape] - (small ? 2 : 3.5);
      if (small) page.el.classList.add('low');
      const words = h('p');
      write(words, state.warnings.join(' · '), { cols: beside ? Math.floor(cols * 0.55) - 6 : cols - 5, rows: room, sizes: [1] });
      hero.append(h('div.warning.warn', {}, icon('warning'), words));
    }

    const words = h('span');
    write(words, beside ? '❯ Speak' : 'Speak', { cols: cols - mic - 2, rows: 3, sizes: [3, 2], cursor: true });
    const prompt = h('button.prompt.box', { do: 'listen', 'aria-label': 'Speak' }, h('span.mic', {}, icon('mic')), words);
    const foot = h('div.foot');
    page.el.append(hero, prompt, foot);

    let pose = '';
    const settle = (s) => {
      const phones = Boolean(s.media?.playing);
      // Another title can move the prompt he is on.
      const now = `${poseFor(s)} ${phones} ${perch.getBoundingClientRect().bottom}`;
      if (now === pose) return;
      pose = now;
      shifty.go(perch, poseFor(s), { phones });
    };
    // When he keeps out of sight, the time is where he is found, on the phone.
    time.addEventListener('click', () => {
      if (knobShifty !== 'egg' || car.still) return;
      perch.classList.add('out');
      shifty.go(perch, 'stand');
      page.after(5000, () => (perch.classList.remove('out'), shifty.go(perch)));
    });

    const more = () => h('button.key.more', { tap: openMenu }, h('b', {}, 'more'));
    const update = (s) => {
      const { media, nav, phone } = s;
      battery.classList.toggle('bad', phone.battery <= 20);
      slot(battery, phone, () => [icon(phone.charging ? 'charging' : 'battery'), h('span', {}, `${phone.battery}%`)]);
      if (nav) slot(foot, nav, () => [directions(nav), more()]);
      else if (media) slot(foot, [media.title, media.artist, media.playing], () => [...song(media), more()]);
      else slot(foot, null, more);
      settle(s);
    };
    page.tick = () => (time.textContent = car.time());
    page.tick();
    page.up = () => update(car.state);
    return update;
  },
};

/** How many cells the words at the foot of the page have: beside the keys, or over them. */
const across = (keys) => (grid.shape === 'car' ? grid.cols - keys * 10 - 1 : grid.cols - 1);

/** Its title, large: if need be without what isn't the song, or without its end. */
function song(media) {
  // What is wrong takes two rows of it, beside the map.
  const most = grid.shape === 'car' ? grid.key : grid.shape === 'split' && car.state.warnings.length ? 2 : 4;
  const space = { cols: across(2), rows: most, sizes: [2, 1.5] };
  const title = h('p.title', { style: { '--rows': most } });
  write(title, goes(media.title, space.cols, most, 2) ? media.title : songOnly(media), space);
  const key = (what, arg, label, name) => h(`button.key.${what}`, { do: 'media', arg, 'aria-label': label }, icon(name));
  // Beside the map, where the page stays for a whole drive, the songs before and after it are here too.
  const skips = car.still && grid.shape !== 'car';
  return [
    title,
    skips && key('skip', 'previous', 'Previous', 'previous'),
    media.playing ? key('toggle', 'toggle', 'Pause', 'pause') : key('toggle', 'toggle', 'Play', 'play'),
    skips && key('skip', 'next', 'Next', 'next'),
  ];
}

function directions({ app, appIcon, title, text }) {
  const beside = grid.shape === 'car';
  const [far, how] = [h('p.bright'), h('p')];
  const { size, lines } = fit(title, 16, 3, [3, 2, 1]);
  write(far, title, { cols: 16, rows: 3, sizes: [size] });
  const left = size * Math.max(...lines.map(width)) + (appIcon ? 5 : 0);
  write(how, text, { cols: across(1) - (beside ? left + 2 : 0), rows: beside ? grid.key : 4, sizes: [2, 1.5, 1] });
  return h('div.nav', { 'data-nav': '' }, h('div.far', {}, appIcon && h('img.app', { src: appIcon, alt: app }), far), how);
}
