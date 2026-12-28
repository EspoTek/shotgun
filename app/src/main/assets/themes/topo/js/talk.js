// A talk. Each phase is another picture: rings round the fire, a compass, a pencil, a flag on the summit, a closed road.
import { seedOf } from './chance.js';
import { printMap } from './map.js';
import { barrier, compass, flag, hazard, notebook, pencil } from './pictures.js';
import { atHome, talkTo } from './home.js';
import { $, changed, escape, fillRow, fit, fitLabels, nextSheet, rem } from './small.js';
import { printModel } from './model.js';
import { printRings } from './rings.js';

const root = document.documentElement;
const { car } = window;

/** The one thing that is said: the driver's own words while they talk, and else what there is to tell them. */
function saying({ phase, prompt, text, heard, command }) {
  if (phase === 'listening') return heard || prompt || 'I’m listening';
  return text || { done: 'All done', failed: 'That didn’t work' }[phase] || (command ? command.label : 'One moment');
}

const plate = (label, act, icon, kind = '') => `<button class="plate ${kind}" data-act="${act}">${icon ? car.icon(icon) : ''}${label}</button>`;

function answers({ options, command }, { themes, theme }) {
  const isFork = options.length > 0 && options.length < 3 && !(command && command.kind === 'theme');
  if (options.length) root.dataset.ask = isFork ? 'fork' : 'sheets'; else delete root.dataset.ask;
  if (!options.length || !changed('answers', [options, command && command.kind, innerWidth, innerHeight, theme.knobs.letters])) return;
  const box = $('answers');
  if (isFork) {
    const signs = { yes: 'check', no: 'close' };
    box.innerHTML = options.map(option => `<button class="finger" data-act="answer" data-with="${escape(option)}">${signs[option.toLowerCase()] ? car.icon(signs[option.toLowerCase()]) : ''}<span>${escape(option)}</span></button>`).join('');
    // Long answers get smaller letters, the same on both signs.
    const least = Math.min(1, ...[...box.children].map(roomFor));
    for (const sign of box.children) sign.style.fontSize = `${(parseFloat(getComputedStyle(sign).fontSize) * least).toFixed(1)}px`;
    return;
  }
  const across = innerWidth < innerHeight ? Math.min(2, options.length) : options.length > 4 ? Math.ceil(options.length / 2) : options.length;
  box.style.setProperty('--across', across);
  box.innerHTML = options.map(option => nextSheet(option, command && command.kind === 'theme' ? themes.find(t => t.name === option) : null, 'answer', option)).join('');
  fillRow(box, across);
  fitLabels(box.querySelectorAll('span'), { least: .6 });
}

/** How much room a sign has for its words, as a part of what they need: under 1 they are too long. */
function roomFor(sign) {
  const { paddingLeft, paddingRight, columnGap } = getComputedStyle(sign), [word, mark] = [...sign.children].reverse();
  const wide = (sign.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)) / (word.scrollWidth + (mark ? mark.clientWidth + parseFloat(columnGap) : 0));
  return Math.min(wide, sign.clientHeight * .84 / word.scrollHeight);
}

function waysOut(scene, { options }, { alarm }) {
  const isNo = options.some(option => /^no$/i.test(option));
  if (!changed('ways', [scene, options.length > 0, isNo, !!alarm])) return;
  $('ways').innerHTML = scene === 'alarm' ? plate('Stop', 'stopAlarm', '', 'solid')
    : (alarm ? plate('Stop', 'stopAlarm', 'alarm', 'stop') : '')
    + (scene === 'failed' ? plate('Try again', 'listen', '', 'solid') + plate('Close', 'cancel', '')
      : scene === 'done' || isNo ? '' : plate(scene !== 'speaking' ? 'Cancel' : alarm ? 'Skip' : 'Stop', 'cancel', 'close'));     // no two buttons that say Stop
  root.toggleAttribute('data-ways', $('ways').childElementCount > 0);
}

/** A note has just been taken, rather than asked for. */
const isNoted = ({ phase, prompt, command }) => !!command && command.kind === 'note' && (phase === 'done' || (phase === 'speaking' && !prompt));

/** What stands at the summit, and what a tap on it does. */
function spot(scene, voice, state) {
  const { command, heard } = voice, noted = isNoted(voice), playing = scene === 'home' && !!state.media && state.media.playing;
  const what = {
    home: [() => atHome(state), 'listen', 'Talk'],
    listening: [() => `${talkTo(state)}<span>That’s all</span>`, 'finish', 'That’s all'],
    // Another thing to find is in another direction.
    working: [() => compass([42, 68, 112, 146, 214, 248, 292, 318][seedOf(command ? command.kind + command.subject : heard) % 8]), '', ''],
    speaking: [noted ? notebook : () => '', '', ''],
    done: [() => flag(noted), '', ''],
    failed: [() => '', '', ''],
    alarm: [hazard, 'stopAlarm', 'Stop'],
  }[scene];
  root.toggleAttribute('data-noted', noted);
  if (!what || !changed('spot', [scene, what[1], noted, playing, state.theme.knobs.talk, scene === 'working' && command])) return;
  const [picture, act, label] = what, el = $('spot');
  el.innerHTML = picture();
  el.disabled = !act;
  if (act) el.dataset.act = act; else delete el.dataset.act;
  el.setAttribute('aria-label', label);
  el.ariaHidden = act ? null : 'true';
}

export function show(state, scene) {
  const { voice, alarm, theme } = state;
  spot(scene, voice, state);
  if (scene === 'home' || scene === 'more') return;
  answers(scene === 'alarm' ? { options: [] } : voice, state);
  waysOut(scene, scene === 'alarm' ? { options: [] } : voice, state);
  if (changed('picture', scene)) $('picture').innerHTML = scene === 'speaking' ? pencil() : scene === 'failed' ? barrier() : '';

  const big = scene === 'alarm' ? alarm.label || 'Alarm' : saying(voice), command = scene === 'alarm' ? null : voice.command;
  if (!changed('words', [scene, big, command, root.dataset.ask, 'ways' in root.dataset, innerWidth, innerHeight, theme.knobs.letters])) return;
  root.toggleAttribute('data-long', big.length > 150);
  $('who').hidden = !command;
  $('who').innerHTML = command ? `${command.appIcon ? `<img src="${escape(command.appIcon)}" alt="">` : car.icon(command.kind)}<span>${escape(command.label)}</span>` : '';
  const p = $('words').firstElementChild;
  p.textContent = big;
  // Of what the driver says the last words matter most: they show how far it has got.
  fit(p, big.length < 26 ? 8 : 6, 2.4, { isStart: scene === 'listening' && big === voice.heard });
}

/** What is behind it: rings, the mountain, or the map round the compass. All the rest is plain paper. */
export function print(land, state, scene) {
  const { knobs } = state.theme, size = rem() / 10, sheet = $('sheet');
  if (!sheet.clientWidth || !changed('sheet', [land.country, land.seed, state.night, knobs, scene, root.dataset.ask, innerWidth, innerHeight])) return;
  sheet.animate({ opacity: [.25, 1] }, { duration: 280, easing: 'ease-out' });     // on the phone. In the car the app makes that no time at all
  const { left, top, width } = $('spot').getBoundingClientRect(), at = [left + width / 2, top + width / 2];
  if (scene === 'done') printModel(sheet, land, { at, size, floor: innerHeight * (innerWidth > innerHeight ? .96 : .92) });
  else if (scene === 'listening') printRings(sheet, land, { at, size, away: width / 2 });
  else printMap(sheet, land, { at, size, clear: width * .5, gone: width * 1.1 });
}
