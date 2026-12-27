// The conversation: what is heard, what is being done, what is asked, and how it turned out.
import { print, lines, cased } from './poster.js';
import { short } from './words.js';
import { stream, edition } from './fit.js';
import { light, atNight } from './palettes.js';
import { $, say, picture, word, dot } from './small.js';

const root = document.documentElement;

/** Whose work it is: the app's own icon, and what was asked for. */
function who(command, text) {
  const label = text || (command && command.label) || '';
  $('who').hidden = !label && !(command && command.appIcon);
  picture($('who').firstElementChild, command && command.appIcon);
  say($('who').lastElementChild, short(label, 40));
}

/** What was asked for. A message is more than who it goes to. */
const asked = ({ kind, subject, label }) => (kind === 'message' ? label : subject || label);

/** The driver's words as they come. */
function words(el, text, { face, caps }) {
  const { clientWidth: width, clientHeight: height } = el;
  const key = JSON.stringify([edition, text, width, height, face, caps]);
  if (el.__key === key) return;
  el.__key = key;
  el.setAttribute('aria-label', text);
  el.innerHTML = lines(stream(cased(text, caps, true), { width, height }, face, !caps), face);
}

// In the car words stay whole, so that they are read at a glance.
const headline = (text, type) => print($('headline'), text, { breaks: window.car.still ? 'few' : 'any', ...type });

/** "Listening…" on its own could be anybody: it is Gemini that listens. */
const whoDoes = (text, { app }) => (app && /^\p{L}+ing$/u.test(text) ? `${app} is ${text.toLowerCase()}` : text);

const scenes = {
  listening({ heard, prompt, command }, type) {
    who(command, heard ? prompt : '');
    if (heard) words($('headline'), heard, type);
    else print($('headline'), prompt || ['Lis', 'ten', 'ing'], { ...type, aloud: prompt || 'Listening' });
    dot('Go', 'finish', type);
  },
  working({ text, command }, type) {
    who(command);
    // The three dots under it say "…" already.
    headline(whoDoes((text || (command ? command.label : 'Working')).replace(/\s*(…|\.\.\.)$/, ''), command || {}), type);
    dot('Cancel', 'cancel', type);
  },
  speaking({ text, command }, type) {
    who(command);
    // It is being read out. So in the car only its beginning stands there, in letters for a glance and not for reading.
    headline(short(text || 'Speaking', window.car.still ? 110 : 420), { ...type, least: window.car.still ? type.big : type.least });
    dot('Stop', 'cancel', type);
  },
  done({ text, command }, type) {
    who(command);
    headline(short(text || (command && asked(command)) || 'Done.', 200), { ...type, foot: true });
  },
  failed({ text, heard, command }, type) {
    const lost = command && command.subject ? asked(command) : heard;
    const struck = !!lost && lost.length <= LONGEST && !!text;
    who(command && { ...command, label: struck && lost === command.label ? '' : command.label });
    root.toggleAttribute('data-struck', struck);
    $('reason').hidden = !struck;
    say($('reason'), struck ? short(text, 90) : '');
    headline(struck ? lost : short(text || 'That didn’t work.', 160), { ...type, struck, ...(struck && { breaks: 'few', foot: true }) });
    dot('Again', 'listen', type);
  },
};
const LONGEST = 44;     // letters: what is longer than this isn't struck out, it is only told why

// --- answers to tap

/** Yes and No, beside each other or one over the other: one printed in the one ink and one in the other. The question stands over both. */
function halves(el, { prompt, text, options }, type) {
  if (el.dataset.is !== 'halves') el.innerHTML = options.map(() => '<button class="half" data-act="answer"><span class="set"></span></button>').join('');
  el.dataset.is = 'halves';
  options.forEach((option, i) => { el.children[i].dataset.with = option; });
  // Both words are as tall as the longer one can be. What they leave is for the question.
  root.style.removeProperty('--answer');
  const words = () => options.map((option, i) => print(el.children[i].firstChild, option, { ...type, most: 1, foot: true }).height);
  root.style.setProperty('--answer', `${Math.min(...words())}px`);
  words();
  print($('headline'), short(prompt || text, 160), { ...type, least: window.car.still ? type.big * .8 : type.least });
}

/** In how many columns so many things have to stand for each to be as tall as a finger needs. */
export function columns(el, count) {
  const rem = parseFloat(getComputedStyle(root).fontSize);
  return [1, 2].find(across => el.clientHeight / Math.ceil(count / across) >= 8.4 * rem) || 3;
}

/** Any other answers: a line for each, from one side of the screen to the other. A theme's line is in its own colours. */
function rows(el, { voice: { options }, themes, night }, type) {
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

function alarm(el, type) {
  if (el.dataset.is !== 'alarm') el.innerHTML = '<button class="stop" data-act="stopAlarm"><span class="set"></span></button>';
  el.dataset.is = 'alarm';
  print(el.querySelector('.set'), 'Stop', { ...type, most: 1, middle: true });
}

/** A note has just been taken, rather than asked for. */
const isNoted = ({ phase, prompt, command }) => !!command && command.kind === 'note' && (phase === 'done' || (phase === 'speaking' && !prompt));

export function show(state, scene, type) {
  const { voice } = state;
  const answers = $('answers');
  answers.hidden = !['asking', 'choosing', 'alarm'].includes(scene);
  const on = scene !== 'home' && scene !== 'more';
  const answering = scene === 'asking' || scene === 'choosing';
  $('dot').hidden = scene === 'done' || scene === 'alarm' || (answering && voice.phase !== 'listening');
  root.toggleAttribute('data-noted', isNoted(voice));
  if (!on) return;
  $('reason').hidden = true;
  $('headline').hidden = false;
  $('cancel').hidden = !['listening', 'choosing'].includes(scene);
  if (!$('cancel').hidden) word($('cancel').firstChild, 'Cancel', type);
  if (answering || scene === 'alarm') {
    $('who').hidden = true;
    if (scene === 'asking') halves(answers, voice, type);
    if (scene === 'choosing') { rows(answers, state, type); print($('headline'), short(voice.prompt || voice.text, 70), type); }
    if (scene === 'alarm') { alarm(answers, type); print($('headline'), short(`${window.car.time()} ${state.alarm.label || 'Alarm'}`, 40), type); }
    // The answers are the buttons here. The dot only shows how loud you are.
    dot('', null, type);
    return;
  }
  scenes[scene](voice, type);
}
