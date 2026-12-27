// The window of the deck: the cassette with its hand-written label and its cover, or the loudspeaker.
import { changed, fit, picture } from './small.js';

const { car } = window;
const tape = document.getElementById('tape');
const cover = document.getElementById('cover');
const speaker = document.getElementById('speaker');
const pad = document.getElementById('pad');

// --- the cassette, drawn once. It is 400 wide, as a real one is 100 mm.

const REELS = [['left', 118], ['right', 282]], ROW = 147;
const screw = (x, y) => `<g transform="translate(${x} ${y}) rotate(${x + y})"><circle r="6.5" fill="#0005"/><circle r="5.2" fill="#c9c9c4"/><path d="M-3.4 0H3.4M0-3.4V3.4" stroke="#333" stroke-width="1.6"/></g>`;
const hub = ([, x]) => `<g transform="translate(${x} ${ROW})">
  <circle r="26" fill="#e9e7df"/><circle r="25" fill="none" stroke="#0003" stroke-width="2"/><circle r="17.5" fill="#0a0a0a"/>
  ${[0, 60, 120, 180, 240, 300].map(a => `<path d="M-2.6 -18.5h5.2v7h-5.2z" fill="#e9e7df" transform="rotate(${a + 12})"/>`).join('')}
  <g class="spin">${[20, 40, 80, 100, 140, 160, 200, 220, 260, 280, 320, 340].map(a => `<path d="M-2.6 -18.5h5.2v7h-5.2z" fill="#e9e7df" fill-opacity=".4" transform="rotate(${a + 12})"/>`).join('')}</g>
  <circle r="8" fill="#9a9d9d"/><circle r="3.4" fill="#444"/></g>`;

/** Foam headphones, for while it plays: their band goes round behind the cassette, and the pads are on its sides. */
const PADS = [-6, 406];
const foam = x => `<g transform="translate(${x} 122)"><rect x="-10" y="-58" width="20" height="40" rx="5" fill="#1c1f20"/><circle r="37" fill="#0009" cy="3"/><circle r="35" fill="#f0701c"/><circle r="35" fill="url(#foam)"/><circle r="17" fill="#1c1f20"/><circle r="17" fill="none" stroke="#565b5d" stroke-width="3"/><circle r="6" fill="#8d9395"/></g>`;

tape.innerHTML = `
<svg class="band phones" viewBox="0 0 400 254" aria-hidden="true"><path d="M-6 96V52Q-6-6 60-6H340Q406-6 406 52V96" fill="none" stroke="#0b0c0c" stroke-width="13"/><path d="M-6 96V52Q-6-6 60-6H340Q406-6 406 52V96" fill="none" stroke="#c6cbcc" stroke-width="8"/></svg>
<svg viewBox="0 0 400 254" aria-hidden="true">
  <defs>
    <linearGradient id="sheen" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".06" stop-color="#fff" stop-opacity=".14"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
    <linearGradient id="hump" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
    <clipPath id="pane"><rect x="76" y="109" width="248" height="76" rx="38"/></clipPath>
    <clipPath id="paper"><rect x="17" y="13" width="366" height="183" rx="8"/></clipPath>
  </defs>
  <rect x="1" y="1" width="398" height="252" rx="14" fill="var(--shell)"/>
  <rect x="1" y="1" width="398" height="252" rx="14" fill="url(#sheen)"/>
  <rect x="2.500" y="2.500" width="395" height="249" rx="12.500" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="3"/>
  <path d="M8 246V15a8 8 0 0 1 8-8H384" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.500" stroke-linecap="round"/>
  <path d="M82 251L95 205H305L318 251Z" fill="url(#hump)"/>
  <path d="M82 251L95 205H305L318 251" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2.500"/><path d="M97 207.500H303" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
  <g fill="#fff" fill-opacity=".35"><circle cx="124" cy="234" r="8"/><circle cx="276" cy="234" r="8"/><rect x="159" y="227" width="14" height="14" rx="2"/><rect x="227" y="227" width="14" height="14" rx="2"/></g>
  <g fill="#0b0b0b"><circle cx="124" cy="232" r="8"/><circle cx="276" cy="232" r="8"/><rect x="159" y="225" width="14" height="14" rx="2"/><rect x="227" y="225" width="14" height="14" rx="2"/></g>
  ${screw(17, 236)}${screw(383, 236)}${screw(200, 220)}
  <g clip-path="url(#paper)">
    <rect x="17" y="13" width="366" height="183" fill="var(--paper)"/>
    <path d="M17 104H383V196H17Z" fill="color-mix(in oklab, var(--shell) 10%, #15181b)"/>
    <path d="M17 172H383V180H17Z" fill="color-mix(in oklab, var(--shell), #fff 30%)"/><path d="M17 180H383V188H17Z" fill="var(--shell)"/><path d="M17 188H383V196H17Z" fill="color-mix(in oklab, var(--shell), #200 38%)"/>
  </g>
  <rect x="17" y="13" width="366" height="183" rx="8" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.500"/>
  <g fill="var(--paper)" font-family="Legend" font-weight="800" font-size="44" text-anchor="middle"><text x="46" y="154">A</text><text x="354" y="154" style="font-stretch:62%">60</text></g>
  <rect x="76" y="109" width="248" height="76" rx="38" fill="#17120f"/>
  <g clip-path="url(#pane)">
    ${REELS.map(([side, x]) => `<circle class="reel ${side}" cx="${x}" cy="${ROW}" fill="#4a2c1c"/><circle class="reel ${side}" cx="${x}" cy="${ROW}" fill="none" stroke="#a06a47" stroke-width="2.500"/>`).join('')}
    <g fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2">${REELS.map(([, x]) => [34, 42, 50].map(r => `<circle cx="${x}" cy="${ROW}" r="${r}"/>`).join('')).join('')}</g>
    <path d="M60 109H186L132 185H60ZM204 109H222L168 185H150Z" fill="#fff" fill-opacity=".11"/>
  </g>
  <rect x="76" y="109" width="248" height="76" rx="38" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="3"/><path d="M114 186.500H286" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>
  ${REELS.map(hub).join('')}
</svg>
<div class="label"><img alt="" hidden><div><b class="title"></b><span class="by"></span></div></div>
<svg class="phones" viewBox="0 0 400 254" aria-hidden="true"><defs><radialGradient id="foam" cx=".36" cy=".3"><stop stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>${PADS.map(foam).join('')}</svg>
<svg class="tick" viewBox="0 0 400 254" aria-hidden="true"><path d="M209 157C212 142 231 137 240 149C254 168 266 187 276 207C300 158 341 111 398 77C409 71 417 84 408 92C359 134 321 184 297 241C291 255 270 256 262 242C248 214 232 189 212 169C208 165 207 161 209 157Z"/><path class="dry" d="M283 236C306 184 344 134 394 95M226 158C240 176 252 194 262 213"/></svg>`;

const [sticker, title, by] = ['img', '.title', '.by'].map(s => tape.querySelector(s));

/** Writes on the label. On the phone the cassette drops into place when it's another one. */
function write(name, below, icon) {
  if (!changed('label', [name, below, icon, tape.clientWidth, tape.clientHeight, document.documentElement.dataset.knobHand])) return;
  if (!car.still) tape.animate({ transform: ['translateY(-9%)', 'none'] }, { duration: 160, easing: 'ease-in' });
  picture(sticker, icon);
  const room = title.parentElement.clientHeight;
  if (room * .42 < 18) below = '';     // too small to read
  title.textContent = name;
  by.textContent = below;
  by.hidden = !below;
  // Not smaller than can be read from the driver's seat. A long title takes the line of the artist too.
  const least = car.still && innerWidth > innerHeight ? 24 : 18;
  if (below && fit(title, Math.max(least, room * .62), least, room * .66) <= least && title.scrollHeight > title.clientHeight + 4) by.hidden = true;
  if (by.hidden) fit(title, Math.max(least, room * .72), least, room * 1.1); else fit(by, room * .42, 18, room * .45);
}

// --- the loudspeaker

const rings = [[88, '#1a1c1d'], [84, '#33383a'], [76, '#0e0f10'], [70, '#26292b'], [64, '#0c0d0e']];
speaker.innerHTML = `<svg viewBox="-200 -100 400 200" aria-hidden="true">
  <defs>
    <radialGradient id="cone"><stop offset=".3" stop-color="#101112"/><stop offset=".62" stop-color="#3b4043"/><stop offset="1" stop-color="#191b1c"/></radialGradient>
    <radialGradient id="cap" cx=".36" cy=".3"><stop stop-color="#8b9194"/><stop offset=".5" stop-color="#3c4143"/><stop offset="1" stop-color="#141617"/></radialGradient>
  </defs>
  ${rings.map(([r, c]) => `<circle r="${r}" fill="${c}"/>`).join('')}
  <circle r="62" fill="url(#cone)"/>
  <g fill="none" stroke="#000" stroke-opacity=".35">${[34, 41, 48, 55].map(r => `<circle r="${r}"/>`).join('')}</g>
  <circle r="25" fill="url(#cap)"/>
  <g class="waves" fill="none" stroke="var(--lit)" stroke-width="9" stroke-linecap="round">
    ${[108, 134, 160].map((r, n) => [-1, 1].map(s => { const a = .5 + n * .02, x = s * r * Math.cos(a), y = r * Math.sin(a); return `<path d="M${x} ${-y}A${r} ${r} 0 0 ${s > 0 ? 1 : 0} ${x} ${y}"/>`; }).join('')).join('')}
  </g>
</svg>`;

// --- the cover. Where there is none, a plain card with the app's own icon.

function slip(art, icon) {
  if (!changed('cover', [art, icon])) return;
  const card = () => { cover.className = 'card'; cover.hidden = !icon; if (icon) img.src = icon; };
  const img = new Image();
  img.alt = '';
  cover.replaceChildren(img);
  cover.className = '';
  cover.hidden = false;
  // A cover that can't be had is no cover; an icon that can't be had is no card.
  img.onerror = () => {
    if (cover.className) cover.hidden = true; else card();
    dispatchEvent(new Event('resize'));     // the cassette may have another size now
  };
  if (art) img.src = art; else card();
}

// --- the pad a note is on, beside the loudspeaker that reads it out and then beside the cassette

/** A note has just been taken, rather than asked for. */
const isNoted = ({ phase, prompt, command }) => !!command && command.kind === 'note' && (phase === 'done' || (phase === 'speaking' && !prompt));

function jot(voice) {
  const noted = isNoted(voice);
  document.documentElement.toggleAttribute('data-noted', noted);
  if (!noted || !pad.clientHeight) return;
  const words = pad.firstElementChild, { paddingTop, paddingBottom } = getComputedStyle(pad), high = pad.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
  if (!changed('pad', [voice.command.subject, pad.clientWidth, high, document.documentElement.dataset.knobHand])) return;
  words.textContent = voice.command.subject;
  const size = fit(words, Math.min(34, high * .4), 18, high);
  pad.style.setProperty('--line', `${(size * 1.06).toFixed(2)}px`);
}

// --- which of them, and what is written on it

export function show({ media, voice }, scene) {
  const home = scene === 'home';
  if (home) slip(media?.art ?? null, media?.appIcon ?? null);
  // The tape is wound to where the song is. That goes on with the clock, once a minute, and not with --progress, so that
  // nothing changes in between. A tape that isn't the song that plays is at its start.
  tape.style.setProperty('--wound', home && media?.duration ? Math.min(1, car.played / media.duration).toFixed(2) : 0);
  const { command } = voice;
  jot(voice);
  if (home) {
    write(...(media ? [media.title, media.artist || media.app || ''] : ['Say “play”', 'and the name of a song', null]));
  } else if (command) {
    // "WhatsApp to Mum" says more than "Mum".
    const { subject, label, appIcon } = command, name = !subject || label.includes(subject) ? label : subject;
    write(name, name === label || appIcon ? '' : label, appIcon);
  } else write(voice.phase === 'failed' ? '?' : '', '', null);
}
