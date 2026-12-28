// The cassette. It tells what is going on: it wears headphones while something plays, it is ticked off, it has a note beside it
// or its tape hangs out (js/tangle.js). On its label is whose app is at work. css/tape.css says which of it is there when.
import { changed, fit, picture } from './small.js';

const { car } = window;
const tape = document.getElementById('tape');

// --- drawn once. It is 400 wide, as a real one is 100 mm.

const ROW = 147, REELS = [[118, 77], [282, 38]];     // where the reels are, and how far the tape on them goes
const TEETH = [0, 60, 120, 180, 240, 300];
const reel = ([x, r]) => `<circle cx="${x}" cy="${ROW}" r="${r}" fill="#4a2c1c"/><circle cx="${x}" cy="${ROW}" r="${r}" fill="none" stroke="#a06a47" stroke-width="2.500"/>`;
const hub = ([x]) => `<g transform="translate(${x} ${ROW})"><circle r="26" fill="#e9e7df"/><circle r="17.5" fill="#0a0a0a"/>${TEETH.map(a => `<path d="M-2.600 -18.500h5.200v7h-5.200z" fill="#e9e7df" transform="rotate(${a + 12})"/>`).join('')}</g>`;

/** Foam headphones: their band goes round behind the cassette, and the pads are on its sides. */
const BAND = 'M-6 96V52Q-6-6 60-6H340Q406-6 406 52V96';
const foam = x => `<g transform="translate(${x} 122)"><rect x="-10" y="-58" width="20" height="40" rx="5" fill="#1c1f20"/><circle r="37" fill="#0009" cy="3"/><circle r="35" fill="#f0701c"/><circle r="35" fill="url(#foam)"/><circle r="17" fill="#1c1f20"/><circle r="17" fill="none" stroke="#565b5d" stroke-width="3"/></g>`;
/** The sound that comes from it while something is read out. */
const wave = ([r, s]) => `<path d="M${200 + s * r * .94} ${127 - r * .34}A${r} ${r} 0 0 ${s > 0 ? 1 : 0} ${200 + s * r * .94} ${127 + r * .34}"/>`;

tape.innerHTML = `
<svg class="phones" viewBox="0 0 400 254" aria-hidden="true"><path d="${BAND}" fill="none" stroke="#0b0c0c" stroke-width="13"/><path d="${BAND}" fill="none" stroke="#c6cbcc" stroke-width="8"/></svg>
<svg class="waves" viewBox="0 0 400 254" aria-hidden="true">${[[226, -1], [226, 1], [258, -1], [258, 1]].map(wave).join('')}</svg>
<svg viewBox="0 0 400 254" aria-hidden="true">
  <defs>
    <linearGradient id="sheen" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".06" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
    <linearGradient id="hump" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
    <clipPath id="pane"><rect x="76" y="109" width="248" height="76" rx="38"/></clipPath>
    <clipPath id="paper"><rect x="17" y="13" width="366" height="183" rx="8"/></clipPath>
  </defs>
  <rect x="1" y="1" width="398" height="252" rx="14" fill="var(--shell)"/>
  <rect x="1" y="1" width="398" height="252" rx="14" fill="url(#sheen)"/>
  <path d="M8 246V15a8 8 0 0 1 8-8H384" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.500" stroke-linecap="round"/>
  <path d="M82 251L95 205H305L318 251Z" fill="url(#hump)"/>
  <path d="M82 251L95 205H305L318 251" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2.500"/>
  <g fill="#0b0b0b"><circle cx="124" cy="232" r="8"/><circle cx="276" cy="232" r="8"/><rect x="159" y="225" width="14" height="14" rx="2"/><rect x="227" y="225" width="14" height="14" rx="2"/></g>
  <g clip-path="url(#paper)">
    <rect x="17" y="13" width="366" height="183" fill="var(--paper)"/>
    <path d="M17 104H383V196H17Z" fill="color-mix(in oklab, var(--shell) 10%, #15181b)"/>
    <path d="M17 184H383V196H17Z" fill="color-mix(in oklab, var(--shell), #200 20%)"/>
  </g>
  <rect x="76" y="109" width="248" height="76" rx="38" fill="#17120f"/>
  <g clip-path="url(#pane)">${REELS.map(reel).join('')}</g>
  <rect x="76" y="109" width="248" height="76" rx="38" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="3"/>
  ${REELS.map(hub).join('')}
</svg>
<div class="label"><img alt="" hidden><b></b></div>
<svg class="phones" viewBox="0 0 400 254" aria-hidden="true"><defs><radialGradient id="foam" cx=".36" cy=".3"><stop stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>${[-6, 406].map(foam).join('')}</svg>
<svg class="pad" viewBox="0 0 400 254" aria-hidden="true"><g transform="translate(252 74) rotate(6)"><rect x="3" y="6" width="164" height="190" rx="5" fill="#0006"/><rect width="164" height="190" rx="5" fill="var(--sheet)"/><path d="M0 26V5Q0 0 5 0H159Q164 0 164 5V26Z" fill="#8f2a1c"/>
  <path d="M20 66q8-16 14 0t14 0t14 0t14 0t14 0t14 0M20 104q8-16 14 0t14 0t14 0t14 0t14 0t14 0t14 0M20 142q8-16 14 0t14 0t14 0t14 0" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/></g></svg>
<svg class="tick" viewBox="0 0 400 254" aria-hidden="true"><path d="M209 157C212 142 231 137 240 149C254 168 266 187 276 207C300 158 341 111 398 77C409 71 417 84 408 92C359 134 321 184 297 241C291 255 270 256 262 242C248 214 232 189 212 169C208 165 207 161 209 157Z"/></svg>`;

const sticker = tape.querySelector('img'), name = tape.querySelector('b');

/** Writes on the label. On the phone the cassette drops into place when it's another one. */
function write(text, icon) {
  if (!changed('label', [text, icon, tape.clientWidth, document.documentElement.dataset.knobHand])) return;
  if (!car.still) tape.animate({ transform: ['translateY(-9%)', 'none'] }, { duration: 160, easing: 'ease-in' });
  picture(sticker, icon);
  name.textContent = text;
  const high = name.parentElement.clientHeight;
  fit(name, Math.max(20, high * .66), 20, high);
}

export function show({ voice: { phase, prompt, command } }) {
  // A note has just been taken, rather than asked for.
  document.documentElement.toggleAttribute('data-noted', !!command && command.kind === 'note' && (phase === 'done' || (phase === 'speaking' && !prompt)));
  // What plays is on the display, so that isn't written here too.
  if (tape.clientHeight) write(command ? command.label : '', command ? command.appIcon : null);
}
