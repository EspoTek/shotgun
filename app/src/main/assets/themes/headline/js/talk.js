// The conversation: what is heard, what is being done, what is asked, and how it turned out. One sentence each.
import { print, lines, cased } from './poster.js';
import { short } from './words.js';
import { stream, edition } from './fit.js';
import { light, atNight } from './palettes.js';
import { $, reveal, say, picture, word, dot } from './small.js';

const root = document.documentElement;

/** Whose work it is: the app's own icon, or the pad a note was written on, and its name. */
function who({ command, phase, prompt }, named = true) {
  const icon = command && command.appIcon, label = command && named ? command.label : '';
  root.toggleAttribute('data-noted', !!command && command.kind === 'note' && (phase === 'done' || (phase === 'speaking' && !prompt)));
  $('who').toggleAttribute('hidden', !label && !icon);
  picture($('who').firstElementChild, icon);
  say($('who').lastElementChild, short(label, 40));
}

/** The driver's words as they come. */
function words(el, text, { face, caps }) {
  const { clientWidth: width, clientHeight: height } = el;
  const key = JSON.stringify([edition, text, width, height, face, caps]);
  if (el.__key === key) return;
  el.__key = key;
  el.setAttribute('aria-label', text);
  el.innerHTML = lines(stream(cased(text, caps, true), { width, height }, face, !caps), face);
}

const headline = (text, type) => print($('headline'), text, type);

/** "Listening…" on its own could be anybody: it is Gemini that listens. */
const whoDoes = (text, app) => (app && /^\p{L}+ing…?$/u.test(text) ? `${app} is ${text.toLowerCase()}` : text);

const scenes = {
  listening(voice, type) {
    reveal('who', 'headline', 'cancel', 'dot');
    who(voice);
    if (voice.heard) words($('headline'), voice.heard, type);
    else headline(voice.prompt || 'Listening', type);
    word($('cancel'), 'Cancel', type);
    dot('Go', 'finish', type);
  },
  working(voice, type) {
    const { text, command } = voice;
    reveal('who', 'headline', 'dot');
    who(voice);
    headline(whoDoes(text || (command ? command.label : 'Working'), command && command.app), type);
    dot('Cancel', 'cancel', type);
  },
  speaking(voice, type) {
    reveal('who', 'headline', 'dot');
    who(voice);
    // It is being read out. So in the car only its beginning stands there, in letters for a glance and not for reading.
    headline(short(voice.text || 'Speaking', window.car.still ? 110 : 420), { ...type, least: window.car.still ? type.big : type.least });
    dot('Stop', 'cancel', type);
  },
  done(voice, type) {
    const { text, command } = voice;
    reveal('who', 'headline');
    who(voice);
    headline(short(text || (command && (command.subject || command.label)) || 'Done.', 200), type);
  },
  failed(voice, type) {
    reveal('who', 'headline', 'dot');
    who(voice);
    headline(short(voice.text || 'That didn’t work.', 160), type);
    dot('Again', 'listen', type);
  },
  // The question says who the answer is for, so the app's icon is enough beside it.
  asking(voice, type) {
    reveal('who', 'headline', 'answers');
    who(voice, false);
    halves($('answers'), voice, type);
  },
  choosing(voice, type, { themes, night }) {
    reveal('who', 'headline', 'cancel', 'answers');
    who(voice, false);
    rows($('answers'), voice.options, themes, night, type);
    headline(short(voice.prompt || voice.text, 70), type);
    word($('cancel'), 'Cancel', type);
  },
  alarm(voice, type, { alarm }) {
    reveal('headline', 'answers');
    stop($('answers'), type);
    headline(short(alarm.label || 'Alarm', 40), type);
  },
};

// --- answers to tap

/** Yes and No, beside each other or one over the other: one printed in the one ink and one in the other. The question stands over both. */
function halves(el, { prompt, text, options }, type) {
  if (el.dataset.is !== 'halves') el.innerHTML = options.map(() => '<button class="half" data-act="answer"><span class="set"></span></button>').join('');
  el.dataset.is = 'halves';
  options.forEach((option, i) => { el.children[i].dataset.with = option; });
  // Both words are as tall as the longer one can be. What they leave is for the question.
  root.style.removeProperty('--answer');
  const both = () => options.map((option, i) => print(el.children[i].firstChild, option, { ...type, most: 1, foot: true }).height);
  root.style.setProperty('--answer', `${Math.min(...both())}px`);
  both();
  headline(short(prompt || text, 160), { ...type, least: window.car.still ? type.big * .8 : type.least });
}

/** In how many columns so many things have to stand for each to be as tall as a finger needs. */
export function columns(el, count) {
  const finger = Math.max(76, 8 * parseFloat(getComputedStyle(root).fontSize));
  return [1, 2].find(across => el.clientHeight / Math.ceil(count / across) >= finger) || 3;
}

/** Any other answers: a line for each, from one side of the screen to the other. A theme's line is in its own colours. */
function rows(el, options, themes, night, type) {
  const across = columns(el, options.length);
  if (el.dataset.is !== 'rows' || el.children.length !== options.length) el.innerHTML = options.map(() => '<button class="row" data-act="answer"><span class="set"></span></button>').join('');
  el.dataset.is = 'rows';
  el.dataset.across = across;
  options.forEach((option, i) => {
    const row = el.children[i];
    row.dataset.with = option;
    row.classList.toggle('close', across > 2);
    const theme = themes.find(t => t.name === option);
    const [paper, print_] = theme ? pair(theme.swatch, night) : [];
    row.style.background = paper || '';
    row.style.color = print_ || '';
    print(row.firstChild, short(option, 40), { ...type, most: 2, middle: true });
  });
}

const full = hex => (hex.length === 4 ? `#${[...hex.slice(1)].map(c => c + c).join('')}` : hex);
/** The first of a theme's colours, and the one of the others that is easiest to read on it. */
export function pair(swatch, night) {
  const [paper, ...others] = swatch.map(full);
  const contrast = c => { const [a, b] = [light(paper), light(c)].sort((x, y) => y - x); return (a + .05) / (b + .05); };
  const ink = others.sort((a, b) => contrast(b) - contrast(a))[0];
  const two = [paper, contrast(ink) >= 3 ? ink : light(paper) > .2 ? '#000000' : '#ffffff'];
  return night ? atNight(two) : two;
}

function stop(el, type) {
  if (el.dataset.is !== 'alarm') el.innerHTML = '<button class="stop" data-act="stopAlarm"><span class="set"></span></button>';
  el.dataset.is = 'alarm';
  print(el.querySelector('.set'), 'Stop', { ...type, most: 1, middle: true });
}

export const show = (state, scene, type) => scenes[scene](state.voice, type, state);
