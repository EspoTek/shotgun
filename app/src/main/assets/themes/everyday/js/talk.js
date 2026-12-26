// The conversation: what is said, what is asked, and how it turned out.
import { escape, changed, fit, icon, picture } from './small.js';
import { lay } from './fields.js';

const root = document.documentElement;
const talk = document.getElementById('talk');
const part = name => talk.querySelector(`.${name}`);
const [who, asked, words, heard] = ['who', 'asked', 'words', 'heard'].map(part);
const answers = document.getElementById('answers');
const ways = document.getElementById('ways');
const face = document.getElementById('face');
const sun = document.getElementById('sun');

/** What the size of the words depends on, besides the words. */
const measures = () => [innerWidth, innerHeight, getComputedStyle(root).fontSize, root.dataset.knobFont, root.dataset.knobSide];

/** What to write, big, and what small above and below it. */
function lines({ phase, prompt, text, heard, options, command }) {
  if (phase === 'listening') {
    if (prompt && options.length) return { big: prompt, below: heard };
    if (heard) return { above: prompt, big: heard, live: true };
    return { big: prompt || 'I’m listening' };
  }
  if (phase === 'done') return { big: text || 'All done' };
  if (phase === 'failed') return { big: text, below: heard };
  return { big: text || (command ? command.label : 'One moment') };
}

const LETTERS = 4.6;
/** The driver's words while they come. The ones that are there stay where they are for as long as they can: sizes in a few big steps, and lines filled one by one. */
function live(text) {
  let said = text.split(/\s+/);
  words.textContent = text;
  // When even the smallest is too big it is the last words that count.
  while (!fit(words, LETTERS, 24, size => size * .74) && said.length > 6) {
    said = said.slice(6);
    words.textContent = `… ${said.join(' ')}`;
  }
}

function write(voice) {
  const { big, above = '', below = '', live: isLive = false } = lines(voice);
  const { command } = voice;
  if (changed('who', command && [command.label, command.appIcon])) {
    who.hidden = !command;
    if (command) {
      const box = who.firstElementChild;
      picture(box, command.appIcon ? [{ at: command.appIcon, as: 'app' }] : [], () => { box.className = ''; box.replaceChildren(); });
      who.lastElementChild.textContent = command.label;
    }
  }
  asked.textContent = above || '';
  asked.hidden = !above;
  heard.textContent = below ? `“${below}”` : '';
  heard.hidden = !below;
  if (!changed('words', [big, isLive, above, below, voice.phase, !!command, voice.options.length, ...measures()])) return;
  talk.toggleAttribute('data-live', isLive);
  if (isLive) { live(big); return; }
  words.textContent = big;
  fit(words, big.length < 24 ? LETTERS : 3.3, 22);
}

function ask({ options }) {
  const many = options.length > 3;
  if (options.length) root.dataset.ask = many ? 'many' : 'few'; else delete root.dataset.ask;
  answers.inert = !options.length;
  // The last ones stay as they are, out of sight, until there are others.
  if (!options.length || !changed('answers', [options, ...measures()])) return;
  // Up to three answers are hills. More are fields.
  answers.classList.toggle('many', many);
  if (many) { lay(answers, options.map(option => ({ label: option, act: 'answer', with: option })), Math.ceil(options.length / (innerWidth > innerHeight ? 3 : 2))); return; }
  answers.innerHTML = options.map((option, i) => `<button class="answer" data-act="answer" data-with="${escape(option)}" data-is="${/^(yes|no)$/i.test(option) ? option.toLowerCase() : i % 5}"><span>${escape(option)}</span></button>`).join('');
  // One size for all of them: the one at which the longest word fits on its hill.
  answers.style.setProperty('--fit', 1);
  answers.classList.add('measured');
  const fits = Math.min(1, ...[...answers.children].map(hill => {
    const { left, right } = hill.getBoundingClientRect();
    return (Math.min(right, innerWidth) - Math.max(left, 0) - innerWidth * (innerWidth > innerHeight ? .08 : .13)) / hill.firstChild.offsetWidth;
  }));
  answers.classList.remove('measured');
  answers.style.setProperty('--fit', fits.toFixed(3));
}

const way = (label, act, kind = '') => `<button class="pill ${kind}" data-act="${act}">${label}</button>`;
function offer({ phase, options }) {
  // A question with no "No" among its answers still needs a way out.
  const out = options.length > 0 && !options.some(option => /^no$/i.test(option));
  root.toggleAttribute('data-out', out);
  if (!changed('ways', [phase, options.length > 0, out])) return;
  ways.innerHTML = options.length ? (out ? `<button class="out" data-act="cancel" aria-label="Never mind">${icon('close')}</button>` : '')
    : phase === 'listening' || phase === 'working' ? way('Never mind', 'cancel', 'quiet')
    : phase === 'speaking' ? way('Stop', 'cancel', 'quiet')
      : phase === 'failed' ? way('Try again', 'listen') + way('Never mind', 'cancel', 'quiet') : '';
}

/** What the sun says, and what a tap on it does. */
function shine(scene, { command, prompt }) {
  const kind = command ? command.kind : 'star';
  const [sign, word, act] = {
    home: ['mic', 'Talk', 'listen'],
    more: ['mic', '', 'listen'],
    listening: ['mic', 'That’s all', 'finish'],
    working: [kind, '', 'listen'],
    speaking: [kind, '', prompt ? null : 'listen'],     // a tap here would drop the question
    done: ['check', '', 'listen'],
    failed: ['', '', 'listen'],
    alarm: ['alarm', 'Stop', 'stopAlarm'],
  }[scene];
  if (!changed('face', [sign, word, act])) return;
  if (act) sun.dataset.act = act; else delete sun.dataset.act;
  sun.disabled = !act;
  sun.setAttribute('aria-label', word || (act === 'listen' ? 'Talk' : ''));
  face.className = word ? '' : 'alone';
  face.innerHTML = (sign ? icon(sign) : '') + (word ? `<span>${word}</span>` : '');
}

export function show(state, scene) {
  const { voice } = state;
  shine(scene, voice);
  ask(voice);
  offer(voice);
  if (voice.phase !== 'idle') write(voice);
}
