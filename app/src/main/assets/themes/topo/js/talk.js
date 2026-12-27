// A talk. Each phase is another picture: rings round the fire, a compass, a remark in pencil, a flag on the summit, a closed road.
import { seedOf } from './chance.js';
import { printMap } from './map.js';
import { barrier, compass, flag, hazard, notebook, pencil, ringed, underline } from './pictures.js';
import { atHome, talkTo } from './home.js';
import { $, changed, escape, fillRow, fit, fitLabels, nextSheet, rem } from './small.js';
import { printModel } from './model.js';
import { printRings } from './rings.js';

const root = document.documentElement;
const { car } = window;

/** What is written big, and what small above and below it. */
function words({ phase, prompt, text, heard, options, command }) {
  if (phase === 'listening') {
    if (prompt && options.length) return { big: prompt, below: heard };
    return heard ? { above: prompt, big: heard } : { big: prompt || 'I’m listening' };
  }
  if (phase === 'done') return { big: text || 'All done' };
  if (phase === 'failed') return { big: text || 'That didn’t work', below: heard };
  return { big: text || (command ? command.label : 'One moment'), below: phase === 'working' ? heard : '' };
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
    + (scene === 'failed' ? plate('Try again', 'listen', 'mic', 'solid') + plate('Close', 'cancel', '')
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
    speaking: [noted ? notebook : ringed, '', ''],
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
  if (changed('picture', scene)) $('picture').innerHTML = scene === 'speaking' ? underline() + pencil() : scene === 'failed' ? barrier() : '';

  const { big, above, below } = scene === 'alarm' ? { big: alarm.label || 'Alarm' } : words(voice);
  const { command } = voice;
  if (!changed('words', [scene, big, above, below, command, root.dataset.ask, innerWidth, innerHeight, theme.knobs.letters, scene === 'alarm' && car.time()])) return;
  root.toggleAttribute('data-long', big.length > 150);
  $('who').hidden = scene !== 'alarm' && !command;
  $('who').innerHTML = scene === 'alarm' ? `<span>${escape(car.time())}</span>` : command ? `${command.appIcon ? `<img src="${escape(command.appIcon)}" alt="">` : car.icon(command.kind)}<span>${escape(command.label)}</span>` : '';
  $('asked').textContent = above || '';
  $('asked').hidden = !above;
  $('heard').textContent = below ? `“${below}”` : '';
  $('heard').hidden = !below;
  const p = $('words').firstElementChild;
  p.textContent = big;
  // Of what the driver says the last words matter most: they show how far it has got.
  fit(p, scene === 'alarm' ? 6 : big.length < 26 ? 6.4 : 5, 2.2, { isStart: scene === 'listening' && big === voice.heard });
}

/** The map behind it. */
export function print(land, state, scene) {
  const { knobs } = state.theme, size = rem() / 10, sheet = $('sheet'), { ask } = root.dataset;
  if (!sheet.clientWidth) return;     // beside a map a long remark takes all the room
  if (!changed('sheet', [land.country, land.seed, state.night, knobs, scene, ask, innerWidth, innerHeight])) return;
  sheet.animate({ opacity: [.25, 1] }, { duration: 280, easing: 'ease-out' });     // on the phone. In the car the app makes that no time at all
  const paper = sheet.getBoundingClientRect(), place = $('spot').getBoundingClientRect();
  const { width, height } = paper;
  const at = place.width ? [place.left + place.width / 2 - paper.left, place.top + place.height / 2 - paper.top] : [width * .5, height * .3];
  const about = { at, size, lines: knobs.lines, shading: knobs.shading / 100, band: 7 * size };
  if (scene === 'done') { printModel(sheet, land, { ...about, floor: height * (width > height ? .96 : .92), isNight: state.night }); return; }
  if (scene === 'listening') {
    const isTall = height > width, half = place.width / 2;
    printRings(sheet, land, { ...about, away: half * .98, isNamed: !ask, quiet: isTall ? [[0, at[1] + half], [0, height * .8]] : [[at[0] - half, 0], [width * .1, 0]] });
    return;
  }
  // No number of the map comes halfway under what lies on it.
  const lying = [...document.querySelectorAll('#answers > *, #ways > *, #spot, #picture .pencil')].filter(el => el.checkVisibility()).map(el => el.getBoundingClientRect());
  printMap(sheet, land, {
    ...about, shading: about.shading * .7, keep: lying.map(r => [r.left - paper.left, r.top - paper.top, r.right - paper.left, r.bottom - paper.top]), grid: knobs.grid && scene !== 'alarm',
    clear: scene === 'working' || scene === 'alarm' ? [side($('board'), paper)] : [],
    veil: scene === 'working' || scene === 'alarm' ? .6 : 0, soft: 30,
    band: scene === 'alarm' ? 0 : about.band,
    torch: state.night && scene === 'speaking' ? [at[0], at[1], Math.max(width, height) * .9] : null,
  });
}
const side = (el, paper) => { const r = el.getBoundingClientRect(); return [r.left - paper.left - 6, r.top - paper.top - 6, r.right - paper.left - 26, r.bottom - paper.top]; };
