// A command under way, as a transcript: what was said, the call it became, and what came of it. Under that is the picture that
// tells one phase from another: all ears, nose down in the jungle, talking, up on the lights, or flat on his back.
import { LIGHT_MS, Lights } from './lights.js';
import { RED, signWidth } from './letters.js';
import { call, inLights, news, verb } from './copy.js';
import { eggFor } from './eggs.js';
import { grid, lampFor } from './grid.js';
import { h } from './page.js';
import { icon } from './icon.js';
import { land } from './land.js';
import { meter, rings } from './speech.js';
import { shifty } from './shifty.js';
import { cut, ending, fit, goes, write } from './text.js';

export const talk = {
  name: 'talk',

  key: ({ voice }) => {
    const { phase, prompt, options, command, text } = voice;
    const open = phase === 'listening' || (phase === 'speaking' && prompt);
    if (open) return `talk open ${phase} ${prompt} ${options.join('|')}`;
    return `talk ${phase} ${command?.kind} ${command?.subject}${phase === 'working' ? '' : ` ${text}`}`;
  },

  build(page, state) {
    const { voice } = state;
    const { phase, prompt } = voice;
    page.el.classList.add(phase);
    if (phase === 'listening' || (phase === 'speaking' && prompt)) return open(page, state);
    if (phase === 'working') return working(page, state);
    if (phase === 'speaking') return telling(page, state);
    return outcome(page, state);
  },
};

/** What he is up to with this command: the same all through it. It has to fit beside the star at double size. */
const verbFor = ({ voice: { command, heard }, theme }) => {
  const room = grid.cols - 4 - (grid.shape === 'car' ? 29 : 0);
  return verb(`${command?.kind}${command?.subject}${heard}`, theme.knobs.verbs, Math.floor(room / 2) - 2);
};

/** How many cells there are inside an element. */
const space = (el) => {
  const style = getComputedStyle(el);
  return {
    cols: Math.floor((el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 1) / grid.cw),
    rows: Math.max(1, Math.floor((el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) + 1) / grid.ch)),
  };
};

/** The status line along the top: what is going on, on the colour of it, and the time. */
export const rule = (mark, about) =>
  h('header.rule', {}, h('b.what', {}, `${mark} ${about}`), h('span.fade', { 'aria-hidden': 'true' }, '▓▒░'), h('i.line'), h('span.now', {}, car.time()));
const esc = (small) => h('button.key.esc', { do: 'cancel', 'aria-label': 'Cancel' }, h(small ? 'b' : 'b.x2', {}, 'esc'));

/** Where the words of a page end, down from the top of the screen. */
const wordsEnd = (text) => {
  const last = [...text.children].filter((child) => child.getClientRects().length).at(-1);
  return last ? last.getBoundingClientRect().bottom : text.getBoundingClientRect().top;
};

/** His rings, in the room that is left under the words. */
function speak(text, waves, perch) {
  const words = wordsEnd(text);
  rings(waves, perch, { above: Math.max(0, Math.min(6, (text.getBoundingClientRect().bottom - words) / grid.ch)), words });
}

/** What was said, on a band, as t3tui shows a message of yours. In the car only when it came to nothing, and that may be why. */
function said({ heard, phase }) {
  if (!heard || (car.still && phase !== 'failed')) return null;
  const { lines } = fit(heard, grid.cols - 3, grid.shape === 'tall' ? 3 : 1, [1]);
  return h('p.said', {}, h('span.dim', {}, '❯ '), h('span', {}, lines.join('\n')));
}

/** ⏺ Music(Sultans of Swing), with the app that does it. */
function tool({ command }, how, rows = 4) {
  if (!command) return null;
  const cols = grid.cols - (command.appIcon ? 5 : 0);
  const { size, lines } = fit(call(command), cols, rows, rows < 2 ? [1] : [2, 1], 2);
  const [first, ...rest] = lines;
  const name = first.split('(')[0];
  return h(
    'div.tool',
    {},
    h(`p.x${size}`, {}, h(`span.bullet.${how}`, {}, '⏺ '), h('b.bright', {}, name), first.slice(name.length), ...rest.map((line) => `\n  ${line}`)),
    command.appIcon && h('img.app', { src: command.appIcon, alt: command.app ?? '' }),
  );
}

// --- the microphone is open, or a question is being asked

// Which answers were on show, when there are more than fit: the same ones once it is the driver's turn.
let turned = { prompt: null, from: 0 };

function open(page, state) {
  const { voice } = state;
  const { phase, prompt, options, command } = voice;
  const { cols, rows, shape } = grid;
  const { el } = page;
  const listening = phase === 'listening';
  const asked = Boolean(prompt);
  const choices = options.length > 0;
  // How many answers go under a question and still leave it room. The rest are behind the last key.
  const low = document.documentElement.dataset.low !== undefined;
  const most = { car: low ? 4 : 8, split: 4, tall: 8 }[shape];
  const many = Math.min(options.length, most);
  // Yes and No beside each other; names of any length get a wide key each on a narrow screen.
  const upright = shape === 'tall' || shape === 'split';
  const pairs = many > (shape === 'tall' ? 4 : 2) || options.join('').length < 12;
  const across = Math.min(many, upright ? (pairs ? 2 : 1) : low || many > 6 ? 4 : 3);
  const crowded = shape !== 'tall' && many > across;
  if (asked) el.classList.add('asked');
  if (choices) el.classList.add('choices');
  if (crowded) el.classList.add('crowded');

  el.append(listening ? rule('●', 'listening') : rule('◉', 'asking'));

  const text = h('div.text');
  el.append(text);
  // The question keeps its size and place from when it is asked to when it is answered.
  if (asked) {
    const top = h('div.question');
    if (command) {
      const large = shape === 'split' || (shape === 'car' && crowded) ? 1 : 2;
      top.append(
        h('p.whose', {}, command.appIcon && h('img.app', { src: command.appIcon, alt: '' }), h(`b.x${large}`, {}, cut(command.label, Math.floor((cols - 6) / large)))),
      );
    }
    const room = !choices ? 4 : crowded ? 2 : { car: low ? 4 : 6, split: 5, tall: 10 }[shape];
    // The label above it has said who it is for.
    const words = command && prompt.startsWith(`${command.label}: `) ? prompt.slice(command.label.length + 2) : prompt;
    const about = fit(words, cols - 2, room, choices ? [2, 1] : [3, 2, 1]);
    top.append(h(`p.bright.x${about.size}`, {}, ...asking(about.lines)));
    text.append(top);
  }

  const heard = h('p.heard');
  // What the question and what is under it leave for the driver's words. (--stage in talk.css says the same.)
  const under = choices ? (shape === 'tall' ? 10 : 5) + grid.key * Math.ceil(many / across) : { car: 5.5, split: 5, tall: 16 }[shape] + grid.key;
  const over = !asked ? 0 : choices ? { car: 8, split: 7, tall: 14 }[shape] : 7;
  // Never so many that they are over his ears. When there are more words than go in large, the last of them do.
  const room = Math.max(asked ? 2 : 4, Math.min(asked && shape !== 'tall' ? 2 : 6, Math.floor(rows - 1.5 - under - over)));
  const update = (s) => {
    const words = ending(s.voice.heard, Math.floor(cols / 2) - 4, Math.floor(room / 2));
    write(heard, `❯ ${words}`, { cols, rows: room, sizes: asked ? [2] : [3, 2], cursor: true });
  };
  if (listening) {
    text.append(heard);
    update(state);
  }

  const perch = h(`i.perch${asked ? '' : '.near'}`);
  const waves = h('div.waves', {}, listening && meter(page, (shape === 'split' || low) && choices));
  const keys = h('div.keys');
  const stage = h('div.stage', {}, waves, perch);
  el.append(stage);
  if (choices) {
    el.append(keys);
    keys.style.setProperty('--across', across);
    const each = Math.floor(cols / across) - 3;
    // All of them the size the longest can be, and with numbers only where those cost them nothing.
    const size = Math.min(...options.map((option) => fit(option, each, 2, [2, 1]).size));
    const numbered = options.map((option, i) => `${i + 1}. ${option}`);
    const labels = numbered.every((label) => goes(label, each, size, size)) ? numbered : options;
    const deal = (from) => {
      turned = { prompt, from };
      const next = from + (options.length > most ? most - 1 : most);
      keys.replaceChildren(
        ...labels.slice(from, next).map((label, i) => h('button.key.choice', { do: 'answer', arg: options[from + i] }, h(`b.x${size}`, {}, fit(label, each, 2, [size]).lines.join('\n')))),
      );
      // Round to the first of them again after the last.
      const left = options.length - next;
      if (options.length > most) keys.append(h('button.key.choice', { tap: () => deal(left > 0 ? next : 0), 'aria-label': 'More' }, h('b.x2', {}, left > 0 ? `+${left}` : '↑')));
    };
    deal(turned.prompt === prompt ? turned.from : 0);
    stage.append(h('div.side', {}, esc('small')));
  } else {
    stage.append(keys);
    keys.append(esc());
    if (listening) keys.append(h('button.key.solid', { do: 'finish', 'aria-label': 'That was all' }, h('b.x3', {}, '⏎')));
  }

  page.up = () => {
    if (!listening) speak(text, waves, perch);
    shifty.go(perch, listening ? 'listen' : 'speak');
  };
  return listening ? update : () => {};
}

/** Lines of a question, with what is really being asked, its last sentence, in the colour for that. */
function asking(lines) {
  const all = lines.join('\n');
  const last = all.match(/^([^]*[.!…:]\s+)([^.!]*\?)$/);
  return last ? [last[1], h('span.ask', {}, last[2])] : [all];
}

// --- it is being done

function working(page, state) {
  const { voice } = state;
  const { el } = page;
  const [now] = verbFor(state);
  const result = h('p.result');
  const scene = h('div.land', { 'aria-hidden': 'true' });
  const perch = h('i.perch', { 'data-calves': 2 });
  const text = h('div.text', {}, said(voice), tool(voice, 'run'), result);
  const busy = h('div.busy', {}, h('b.star', { 'aria-hidden': 'true' }, '✻'), h('p.work.x2', {}, `${now}…`));
  el.append(scene, rule('✻', 'working'), text, h('div.stage', {}, busy, h('div.keys', {}, esc()), perch));
  page.up = () => {
    // Upright, what he is up to is over him, and the moon keeps under that too.
    const over = document.documentElement.dataset.orient === 'portrait' ? busy.getBoundingClientRect().bottom : wordsEnd(text);
    land(scene, { perch: perch.getBoundingClientRect(), words: over });
    shifty.go(perch, 'forage');
  };
  const update = (s) => {
    result.hidden = !news(s.voice);
    write(result, s.voice.text, { cols: grid.cols - 5, rows: 2, sizes: [1] });
  };
  update(state);
  return update;
}

/** Where he holds the pad that a note has just been written on: from his snout, or up in his feet when it's done. */
const padFor = ({ command, phase }) => (command?.kind === 'note' ? { pad: phase === 'done' ? [-3, 4] : [-3, 9] } : {});

// --- something is read out that asks for nothing

function telling(page, state) {
  const { voice } = state;
  const perch = h('i.perch');
  const waves = h('div.waves');
  const told = h('p.result.told');
  const text = h('div.text', {}, tool(voice, 'good', 1), told);
  page.el.append(rule('◉', 'speaking'), text, h('div.stage', {}, waves, h('div.keys', {}, esc()), perch));
  page.up = () => {
    // The driver hears it, so in the car as much of it as can be large will do.
    write(told, voice.text, { ...space(told), sizes: car.still ? [2] : [2, 1] });
    speak(text, waves, perch);
    shifty.go(perch, 'speak', padFor(voice));
  };
  return () => {};
}

// --- how it went

/** What is behind the words of an outcome, for each kind of command. */
const SUITS = { music: 'bars', bible: 'aurora', message: 'signal', call: 'signal', navigate: 'road', thread: 'thread', note: 'page', gemini: 'warp', theme: 'burst', alarm: 'stars' };

function outcome(page, state) {
  const { voice, media } = state;
  const { el } = page;
  const { lights } = state.theme.knobs;
  const lit = lights !== 'off';
  const egg = lit ? eggFor(voice, media) : null;
  const good = voice.phase === 'done';
  // An egg gets the whole show, even when there was nothing the car could do about what was said.
  const happy = good || egg !== null;
  if (egg && !good) el.classList.replace('failed', 'done');
  if (!lit) el.classList.add('unlit');

  // What the call and the lights have said isn't said again.
  const same = !voice.text || voice.text === voice.command?.subject;
  const words = !good ? (egg ? '' : voice.text) : lit ? news(voice) && `✔ ${voice.text}` : `✔ ${same ? 'done' : voice.text}`;
  const [, past] = verbFor(state);

  const text = h('p.result.told', words ? {} : { hidden: '' });
  const panel = h('div.panel');
  const stage = h('div.stage', {}, lit && panel);
  // An egg brings him out even where he is kept out of sight.
  const perch = h(`i.perch${egg ? '.out' : ''}`, { 'data-calves': happy ? 3 : 0 });
  const rows = good && document.documentElement.dataset.orient === 'landscape' ? 2 : 4;
  const top = h('div.text', {}, said(voice), tool(voice, good ? 'good' : 'bad', rows), text);
  el.append(good ? rule('✻', voice.command ? past : 'done') : egg ? rule('✻', 'then again') : rule('✗', 'failed'), top, stage);
  if (!happy) stage.append(h('div.keys', {}, h('button.key.solid.again', { do: 'listen', 'aria-label': 'Try again' }, icon('mic', 16), grid.shape !== 'split' && h('b.x2', {}, 'again'))));
  (happy ? top : stage).append(perch);

  page.up = () => {
    if (words) write(text, words, { ...space(text), sizes: [2, 1] });
    if (lit && happy) praise(page, panel, egg ?? { lights: inLights(voice, media), behind: SUITS[voice.command?.kind] ?? 'stars' }, lights);
    else if (lit) blame(panel, voice.command);
    shifty.go(perch, egg?.pose ?? (happy ? 'cheer' : voice.command ? 'tilt' : 'puzzled'), good && !egg ? padFor(voice) : {});
    if (egg?.says) shifty.say(egg.says);
  };
  return () => {};
}

/** The panel he stands on. */
function praise(page, el, { lights: words, behind }, how) {
  const { cols, rows } = space(el);
  const lamp = lampFor(cols, 50, rows, 20);
  const lights = new Lights(el, Math.floor(cols / lamp), 2 * Math.floor(Math.min(rows / lamp, 11)), lamp);
  page.draw(LIGHT_MS, (part) => lights.poster(words, how === 'words' ? null : behind, part));
}

/** TILT, as a pinball machine has it when it was pushed too hard, or HUH? when it wasn't understood. */
function blame(el, understood) {
  const word = understood ? 'TILT' : 'HUH?';
  const { cols, rows } = space(el);
  const lamp = lampFor(cols, signWidth(word) + 4, rows, 11);
  const lights = new Lights(el, Math.floor(cols / lamp), Math.floor((rows * 2) / lamp), lamp);
  lights.sign(word, RED, understood ? [1, -1, 0, 1] : []);
  lights.bulbs(RED[5]);
}
