// The car, what the app may do, the accounts, and what can be said.
import { ask } from './bridge.js';
import { attempt, fill, h, icon, sign, sure } from './dom.js';

const at = selector => document.querySelector(selector);

// --- the car

/** A car screen, with the map in it, or this app. */
const screen = (...inside) => `<svg viewBox="0 0 96 64" aria-hidden="true">${inside.join('')}</svg>`;
const MAP = '<path class="land" d="M8 0h80a8 8 0 0 1 8 8v48a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8z"/><path class="route" d="M22 64c0-22 10-24 26-28s20-14 20-36"/>';
const BAR = '<rect class="ours" x="8" y="42" width="80" height="15" rx="5"/><circle class="mark" cx="18" cy="49.500" r="3.500"/><path class="mark" d="M27 47.500h34v4H27z"/>';
const FULL = '<rect class="ours" width="96" height="64" rx="8"/><circle class="mark" cx="48" cy="26" r="11"/><path class="mark" d="M26 45h44v5H26z"/>';
const VIEWS = [
  ['bar', 'Small bar', screen(MAP, BAR), 'A small bar, so the map stays.'],
  ['full', 'Whole screen', screen(FULL), 'Your theme, on the whole screen. The map comes back after.'],
];

export const car = state => {
  const about = h('p.view-about', {}, VIEWS.find(([id]) => id === state.overMap)[3]);
  at('.views').replaceChildren(...VIEWS.map(([id, name, picture]) => {
    const el = h('button.view', { role: 'radio', 'aria-checked': id === state.overMap, onclick: () => attempt(() => ask('overMap', id)) });
    el.innerHTML = picture;
    el.append(h('b', {}, name));
    return el;
  }), about);
};

// --- what it may do

const SHIZUKU = {
  missing: ['Get it', 'For sound, the map and messages in the car, and so Gemini hears you. It is an app of its own.'],
  off: ['Start it', 'It is off, so the car has no sound, map or messages. The phone turns it off when it restarts.'],
  refusing: ['Allow', 'For sound, the map and messages in the car, and so Gemini hears you.'],
  ready: [null, 'For sound, the map and messages in the car, and so Gemini hears you.'],
};
const permits = ({ permits: p }) => [
  { id: 'nearby', icon: 'car', name: 'Nearby devices', why: 'To find the car over Bluetooth, and use its Wi-Fi.', ok: p.nearby, does: 'Allow' },
  { id: 'car', icon: 'car', name: 'Your car', why: 'So it connects by itself, with the phone in your pocket.', ok: p.car, does: 'Add', help: ['Pair it in Bluetooth settings first. The first time it connects, Android asks once whether Shotgun may use its Wi-Fi.'] },
  { id: 'microphone', icon: 'mic', name: 'Microphone', why: 'So it can hear you.', ok: p.microphone, does: 'Allow' },
  { id: 'notificationAccess', icon: 'music', name: 'Notification access', why: 'To show and change what is playing, show your next turn, and stop an alarm.', ok: p.notificationAccess, does: 'Allow',
    help: ['If the switch is grey, open App info, tap the three dots, then “Allow restricted settings”.', 'App info', 'appInfo'] },
  { id: 'overApps', icon: 'navigate', name: 'Display over other apps', why: 'To hear you in the car while the phone is locked, and to open Gemini. It draws nothing.', ok: p.overApps, does: 'Allow', help: ['Find Shotgun in the list, then turn it on.'] },
  { id: 'shizuku', icon: 'gemini', name: 'Shizuku', why: SHIZUKU[p.shizuku][1], ok: p.shizuku === 'ready', does: SHIZUKU[p.shizuku][0] },
  { id: 'notifications', icon: 'bell', name: 'Notifications', why: 'To remind you when Shizuku has stopped.', ok: p.notifications, does: 'Allow' },
];
export const missing = state => permits(state).filter(p => !p.ok).map(p => p.name).concat(state.car.rival ? [`${state.car.rival}, which is still on`] : [], state.car.inVpn ? ['Tailscale, which keeps it off the car’s Wi-Fi'] : [], state.car.until ? [] : ['The car’s certificate']);

/** What has to be typed in before the car can use it: at the wheel it's too late. */
export const unset = state => [state.hasLinkToken ? null : 'Your Android Link token', state.hasT3Webhook ? null : 'Your T3 address'].filter(Boolean);

export const allowed = state => {
  at('#permits .card').replaceChildren(...permits(state).map(p => h('div.permit', { class: p.ok ? 'permit' : 'permit off' },
    p.icon === 'bell' ? sign('bell') : icon(p.icon),
    h('div.words', {}, h('b', {}, p.name), h('small', {}, p.why), !p.ok && p.help ? h('small.help', {}, p.help[0], p.help[1] ? h('button.link', { onclick: () => attempt(() => ask('allow', p.help[2])) }, p.help[1]) : null) : null),
    p.ok ? h('button.ok', { 'aria-label': `${p.name} is allowed. Change it`, onclick: () => attempt(() => ask('allow', p.id)) }, icon('check'))
      : h('button.plate.warn', { 'aria-label': `${p.does}: ${p.name}`, onclick: () => attempt(() => ask('allow', p.id)) }, p.does))));
  const { name, trouble, until, rival, inVpn } = state.car;
  at('.vpn').hidden = !inVpn;
  at('.rival').hidden = !rival;
  if (rival) fill(at('.rival'),
    h('div.words', {}, h('b', {}, `${rival} is still on`), h('small', {}, 'It takes the car before Shotgun can. Open it below, then Disable it.')),
    h('button.plate.wide', { onclick: () => attempt(() => ask('allow', 'rival')) }, `Open ${rival}`));
  fill(at('.joined'), h('div.words', {}, h('b', {}, name ? `Connected to ${name}` : 'No car now'),
    trouble && !name ? h('small', {}, trouble) : null,
    h('small', {}, until ? `Its certificate is good until ${until}. Shotgun gets the next one by itself.` : 'The certificate it asks for isn’t here yet. Open Shotgun with internet.')));
};

// --- the accounts

let latest = null;
/** The secret that was sent a moment ago: it is tried as soon as the app says it has it. */
let saved = null;

/** One secret: typed here, sent to the app, and never seen on this page again. */
const secret = ({ has, name, why, where, label, save: does, check }) => {
  const field = h('input', { type: 'password', id: does, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': label, placeholder: label });
  const button = h('button.plate', { disabled: true }, 'Save');
  field.oninput = () => { button.disabled = !field.value.trim(); };
  const said = h('p.said', { role: 'status' });
  const enter = h('form.enter', {
    hidden: has,
    onsubmit: async e => {
      e.preventDefault();
      const value = field.value;
      field.value = '';
      button.disabled = true;
      if (!await attempt(() => ask(does, value))) { field.value = value; button.disabled = false; return; }
      saved = does;
      accounts(latest);
    },
  }, field, button);
  const tryIt = h('button.chip', {
    onclick: async () => {
      tryIt.disabled = true;
      said.className = 'said';
      said.textContent = 'Asking…';
      try {
        said.textContent = await check();
        said.classList.add('good');
      } catch (e) {
        said.textContent = e.message;
        said.classList.add('bad');
      }
      tryIt.disabled = false;
    },
  }, 'Try it');
  if (has && saved === does) {
    saved = null;
    if (check) tryIt.click(); else { said.textContent = 'Saved.'; said.classList.add('good'); }
  }
  return h('div.card.account', {},
    h('div.account-top', {}, h('div.words', {}, h('b', {}, name), h('small', {}, why)), h('span', { class: has ? 'state on' : 'state' }, has ? 'Saved' : 'Not set')),
    enter,
    has ? h('div.strip', {}, check ? tryIt : null,
      h('button.chip', { onclick: () => { enter.hidden = false; field.focus(); } }, 'Replace'),
      h('button.chip', { onclick: () => sure(`Forget ${name}?`, 'You will need it again to use this.', 'Forget it', () => attempt(() => ask(does, ''))) }, 'Forget')) : h('small.where', {}, where),
    said);
};

export const accounts = state => {
  latest = state;
  at('.accounts').replaceChildren(
  secret({ has: state.hasLinkToken, name: 'Android Link', why: 'Sends your WhatsApp, Telegram and text messages.', label: 'Token', where: 'On your Mac: Android Link, Agents, New Token.', save: 'linkToken',
    check: async () => { const n = await ask('tryLinkToken'); return n === 1 ? 'It works. It can write in 1 chat.' : `It works. It can write in ${n.toLocaleString()} chats.`; } }),
  secret({ has: state.hasT3Webhook, name: 'T3 Code', why: 'Starts a thread with what you say.', label: 'Webhook address', where: 'In T3: Settings, Scheduled tasks, Car voice button, Webhook URL.', save: 't3Webhook' }));
};

// --- what can be said

const SAYINGS = [
  ['music', 'Music', ['Play Sultans of Swing', 'Put on some jazz']],
  ['bible', 'Bible', ['Play John 3:16', 'Read me Psalm 23']],
  ['message', 'Messages', ['Tell Mum I’m running late', 'Send a WhatsApp to Sam saying on my way'], 'It reads the message back. Only a yes sends it.'],
  ['navigate', 'Directions', ['Navigate to Bunnings', 'Take me home with Waze']],
  ['note', 'Notes', ['Take a note: ring the plumber'], 'They are in Documents, in Car notes.'],
  ['thread', 'T3', ['Open a thread about the login page', 'Ask T3 to check the backups']],
  ['alarm', 'Alarms', ['Stop the alarm'], 'Only one that is ringing.'],
  ['gemini', 'Gemini', ['Gemini, turn on the lights'], 'Anything else you would ask it works too. If it says to unlock the phone: in the Gemini app, open Settings, then Gemini on lock screen.'],
  ['mic', 'Help', ['Help', 'What can I say?'], 'It reads out what it can do. Press the voice button to cut in.'],
];

export const sayings = state => {
  at('#say .card').replaceChildren(...SAYINGS.map(([name, title, examples, note]) => h('div.saying', {}, icon(name),
    h('div.words', {}, h('b', {}, title), examples.map(e => h('q', {}, e)), note ? h('small', {}, note) : null))));
  at('.names').replaceChildren(h('div.saying', {}, icon('theme'), h('div.words', {}, h('b', {}, 'Themes'), h('q', {}, `Set theme ${state.themes[0].manifest.name}`), h('small', {}, 'Each answers to other names too.'))),
    h('dl', {}, state.themes.flatMap(({ manifest }) => [h('dt', {}, h('span.swatch', {}, manifest.swatch.map(c => h('i', { style: { background: c } }))), manifest.name), h('dd', {}, manifest.say.join(', '))])));
};
