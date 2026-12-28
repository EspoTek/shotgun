// A command under way: whose app it is, one sentence, Shifty, and a bar with the keys this moment needs.
//
// What tells one phase from another across the room is the colour, the mark before the sentence, and Shifty: all ears, talking,
// nose to the ground, up on his hind legs, or flat on his back.
import { cut, ending, fit, goes, write } from './text.js';
import { grid } from './grid.js';
import { h } from './page.js';
import { icon } from './icon.js';
import { bySnout, meter, voice as rings } from './speech.js';
import { shifty } from './shifty.js';

const MARKS = { listening: '❯', speaking: '⏺', working: '✻', done: '✔', failed: '✗' };
/** For when the car has nothing to say: a command that has only just begun, or one that ended without a word. */
const UNSAID = { working: 'Working…', done: 'Done', failed: 'That didn’t work' };

/** The fewest rows that are kept for Shifty: with the bar when he is beside it, as in the car, or over it. */
const LEAST = { car: 8, split: 5, tall: 12 };
/** And in the car when he stands on the answers: on one row of them, or on two. */
const ON_ANSWERS = [6.5, 5];

export const talk = {
  name: 'scene',

  key: ({ voice: { phase, prompt, options, command, text } }) => `talk ${JSON.stringify([phase, prompt, options, command, phase === 'listening' || text])}`,

  build(page, state) {
    const { voice } = state;
    const { phase, prompt, options, command } = voice;
    const { rows, key, shape } = grid;
    const cols = grid.cols - 1;
    const { el } = page;
    const listening = phase === 'listening';
    el.classList.add(phase);

    const bar = prompt && options.length ? answers(prompt, options) : keys(phase);
    if (options.length) el.classList.add('choices');
    if (bar.crowded) el.classList.add('crowded');
    el.style.setProperty('--bar', bar.rows);

    const line = h('div.line', {}, h('b.mark', { 'aria-hidden': 'true' }), h('p'));
    // All ears, he is so close that only his head is there.
    const perch = h(`i.perch${listening && !prompt ? '.near' : ''}`);
    const turn = h('div.turn', {}, listening ? meter(page) : phase === 'speaking' && rings());
    el.append(
      h('div.top', {}, command && h('p.whose', {}, command.appIcon && h('img.app', { src: command.appIcon, alt: command.app }), h('span', {}, cut(command.label, cols - 5))), line),
      turn,
      perch,
      ...bar.parts,
    );

    // --- the sentence

    const beside = shape === 'car' && !options.length; // he stands beside the bar, down to the ground
    const least = bar.crowded ? 0 : shape === 'car' && options.length ? ON_ANSWERS[bar.rows - 1] : LEAST[shape];
    const space = { cols, rows: Math.floor(rows - 0.25 - (command ? 2.5 : 0) - least - (beside ? 0 : bar.rows * key)), lead: 2 };
    const say = (mark, text, sizes, cursor = false) => {
      line.firstChild.textContent = mark;
      const taken = write(line.lastChild, text, { ...space, sizes, cursor });
      line.style.setProperty('--size', line.lastChild.style.getPropertyValue('--size'));
      return taken;
    };
    const told = (text) => {
      const at = (size, lines) => goes(text, space.cols, Math.min(space.rows, lines * size), size, space.lead);
      // A glance has room for three lines: rather a size smaller than more of them.
      const few = [3, 2, 1.5].find((size) => at(size, 3));
      // Small letters only for what then goes in whole: of a long note, a few words that can be read are better.
      const many = shape !== 'car' && at(1, Infinity) ? [2, 1.5, 1] : [2, 1.5];
      return say(MARKS[prompt ? 'speaking' : phase], text, few ? [few] : many);
    };

    let update = () => {};
    if (prompt) {
      // The label over it has said who it is for.
      const question = command && prompt.startsWith(`${command.label}: `) ? prompt.slice(command.label.length + 2) : prompt;
      // It keeps its place from when it is asked to when it is answered, and then the answer is there.
      space.rows = Math.max(told(question), options.length ? 2 : Math.min(space.rows, 6));
      line.style.setProperty('--rows-kept', space.rows);
      update = ({ voice: { heard } }) => (heard && listening ? hear(heard) : told(question));
    } else if (listening) {
      space.rows = Math.min(space.rows, 6);
      line.style.setProperty('--rows-kept', space.rows);
      update = (s) => hear(s.voice.heard);
    } else told(voice.text || UNSAID[phase]);
    /** The driver's own words. When there are more than go in, the last of them do: beside the mark, the cursor and a … before them. */
    const hear = (heard) => say(MARKS.listening, ending(heard, Math.floor(cols / 2) - 4, Math.floor(space.rows / 2)), [3, 2], true);
    update(state);

    page.up = () => {
      shifty.go(perch, ...poseFor(voice));
      if (turn.firstChild) bySnout(turn);
    };
    return update;
  },
};

/** How he takes it, and the pad that a note has just been written on: before his snout, or up in his feet when it's done. */
function poseFor({ phase, prompt, command }) {
  const pad = command?.kind === 'note' && !prompt;
  switch (phase) {
    case 'listening': return ['listen'];
    case 'working': return ['forage'];
    case 'speaking': return ['speak', pad ? { pad: [-3, 9] } : {}];
    case 'done': return ['cheer', pad ? { pad: [-3, 4] } : {}];
    case 'failed': return [command ? 'tilt' : 'puzzled'];
  }
}

const esc = () => h('button.key.esc', { do: 'cancel', 'aria-label': 'Cancel' }, h('b.x2', {}, 'esc'));

/** The keys of a phase in which nothing is chosen: { rows, parts }, the rows of keys and what goes in the page. */
function keys(phase) {
  const inside = {
    listening: () => [esc(), h('button.key.solid.go', { do: 'finish', 'aria-label': 'That was all' }, h('b.x3', {}, '⏎'))],
    working: () => [esc()],
    speaking: () => [esc()],
    failed: () => [h('button.key.solid.go', { do: 'listen' }, h('span.again', {}, icon('mic'), h('b.x2', {}, 'again')))],
    done: () => null, // there is nothing to do about it
  }[phase]();
  return inside ? { rows: 1, parts: [h('div.bar', {}, inside)] } : { rows: 0, parts: [] };
}

// Which answers were on show, when there are more than fit: the same ones once it is the driver's turn.
let turned = { prompt: null, from: 0 };

/** The answers there are, and the way out before them. When there are more than fit, the rest are behind the last key. */
function answers(prompt, options) {
  const { cols, key, shape } = grid;
  const narrow = shape !== 'car';
  const most = { car: 6, split: 5, tall: 7 }[shape];
  const many = Math.min(options.length, most);
  // Yes and No go beside the way out on any screen. Longer ones are over it on a narrow one.
  const apart = narrow && !(many < 3 && options.every((option) => option.length <= 4));
  const across = apart ? (shape === 'tall' && many < 4 ? 1 : 2) : Math.min(many, 3);
  const rows = Math.ceil((many + (apart ? 1 : 0)) / across);
  const each = Math.floor(apart ? cols / across : narrow ? cols / (across + 1) : (cols - 9) / across) - 2;
  // All of them the size the longest can be, in what a key has inside its edge.
  const size = Math.min(...options.map((option) => fit(option, each, key - 1, [2, 1.5, 1]).size));

  const bar = h(`div.bar${apart ? '.apart' : ''}`, { style: { '--across': across, '--spare': rows * across - many } });
  const deal = (from) => {
    turned = { prompt, from };
    const next = from + (options.length > most ? most - 1 : most);
    const left = options.length - next;
    bar.replaceChildren(
      esc(),
      ...options.slice(from, next).map((option) => {
        const label = h('b');
        write(label, option, { cols: each, rows: key - 1, sizes: [size] });
        return h('button.key.choice', { do: 'answer', arg: option }, label);
      }),
      // Round to the first of them again after the last.
      ...(options.length > most ? [h('button.key.choice', { tap: () => deal(left > 0 ? next : 0), 'aria-label': 'More answers' }, h('b.x2', {}, left > 0 ? `+${left}` : '↑'))] : []),
    );
  };
  deal(turned.prompt === prompt ? turned.from : 0);
  return { rows, parts: [bar], crowded: shape === 'split' && rows > 2 };
}
