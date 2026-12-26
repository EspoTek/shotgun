// Puts a figure in a pose. Every number of a pose sits on a spring, so that on the phone any pose can be left for
// any other halfway through. What is seen in the car is the pose itself.
import { animate, Spring } from './frame.js';
import { inked, flat, stroke, oval, clip, name } from './ink.js';
import { rest } from './poses.js';

const SOFT = [190, 19];       // overshoots a little
const FIRM = [260, 30];       // doesn't
const springs = { eye: FIRM, lookX: FIRM, lookY: FIRM, glad: FIRM, mouthW: FIRM, mouthH: FIRM, smile: FIRM, tongue: FIRM, blush: FIRM, worry: FIRM, pupil: FIRM };

const EAR = 'M4,34C-20,22 -22,-14 -4,-50C16,-92 62,-112 100,-96C138,-80 142,-30 122,16C102,60 62,84 32,74C10,66 14,46 4,34Z';
const EAR_IN = 'M34,30C22,-6 44,-62 84,-64C114,-64 112,-18 94,14C80,40 62,50 50,46';
const HANDS = {
  open: 'M-15,10C-26,2 -34,-8 -28,-16C-22,-22 -14,-14 -11,-10C-18,-26 -24,-46 -13,-49C-4,-51 -2,-36 0,-28C2,-40 5,-57 15,-55C25,-52 18,-34 16,-24C22,-32 31,-41 37,-34C42,-26 32,-10 24,2C19,11 10,17 0,17C-7,17 -12,14 -15,10Z',
  hold: 'M-20,8C-28,-2 -26,-18 -14,-23C-2,-28 18,-27 26,-18C33,-9 31,8 21,15C10,22 -12,18 -20,8Z',
  thumb: 'M-22,14C-28,4 -28,-8 -20,-12C-14,-14 -10,-14 -8,-18C-6,-30 -8,-48 4,-50C14,-51 14,-36 13,-20C22,-21 30,-16 30,-6C31,8 26,20 12,22C-2,24 -16,22 -22,14Z',
  point: 'M-19,12C-26,2 -24,-12 -13,-16C-9,-32 -10,-56 1,-58C12,-59 10,-34 11,-18C24,-19 30,-10 28,2C26,14 14,20 2,20C-8,20 -14,18 -19,12Z',
};
const SHOE = 'M-17,-16C-15,-2 -22,8 -24,17C-26,29 -20,31 -8,31L44,31C56,31 58,18 48,8C38,-1 26,-2 18,-8L17,-18C6,-24 -8,-22 -17,-16Z';

/** The four stripes in its head are the one thing in the car that shows by itself that the driver is heard (`hear`). */
const HEAD = oval(2, -34, 37, 38);
const slice = (low, high) => { const [a, b] = [low, high].map(y => 37 * Math.sqrt(Math.max(0, 1 - ((y + 34) / 38) ** 2))); return `M${2 - a},${low}A37,38 0 0 1 ${2 - b},${high}H${2 + b}A37,38 0 0 1 ${2 + a},${low}Z`; };
const MIC = `<g class="held-mic">${inked('M-11,-6L-7,92C-6,102 10,102 11,92L15,-6Z', 'c6', 9)}${stroke('M-2,10L1,84', 5, 'shine')}`
  + `${inked(HEAD, 'mesh', 11)}<g data-meter>${['c4', 'c4', 'c2', 'c1'].map((c, i) => flat(slice(4 - i * 19, -15 - i * 19), `${c} loud`)).join('')}</g>${stroke('M-26,-50C-10,-40 14,-40 30,-50M-33,-32C-12,-22 16,-22 37,-32M-27,-14C-10,-4 14,-4 30,-14M-14,-66C-22,-46 -22,-20 -12,-1M18,-67C26,-46 26,-20 16,-1M2,-70V2', 3.4, 'mesh-line')}`
  + `${inked('M-25,-9C-8,3 14,3 29,-9L25,5C10,13 -8,13 -21,5Z', 'c2', 7)}${stroke('M-19,-48C-15,-57 -8,-62 0,-64', 7, 'shine')}</g>`;

/** A magnifying glass, and what an eye looks like through it. */
const GLASS = `${inked('M44,56L56,44L112,98C122,110 110,122 98,112Z', 'c5', 10)}${inked(oval(0, 0, 72), 'c2', 11)}<path class="line" d="${oval(0, 0, 57)}"/><path class="lens" d="${oval(1, 1, 57)}"/>`
  + `${inked(oval(2, 3, 43, 47), 'eye', 7)}<path class="pupil" d="${oval(9, -3, 27, 30)}"/><path class="eye" d="${oval(18, -15, 10)}"/><path class="eye" d="${oval(-1, 11, 4.5)}"/>${stroke('M-47,-18C-44,-32 -36,-42 -25,-47', 8, 'shine')}`;

const mouthPath = (w, h, smile) => {
  const s = Math.max(-1, Math.min(1, smile));
  const corner = -s * h * 0.55;
  const top = s > 0 ? -1.333 * h + s * (0.95 * h) : -1.333 * h;
  const bottom = s < 0 ? 1.333 * h + s * (0.95 * h) : 1.333 * h * (1 + s * 0.12);
  const n = x => x.toFixed(1);
  return `M${n(-w)},${n(corner)}C${n(-w)},${n(top)} ${n(w)},${n(top)} ${n(w)},${n(corner)}C${n(w)},${n(bottom)} ${n(-w)},${n(bottom)} ${n(-w)},${n(corner)}Z`;
};

export class Puppet {
  /** `el` gets the drawing; `figure` is one of figures.js; `hat` is the drawing of one (hats.js). */
  constructor(el, figure, hat = '') {
    this.figure = figure;
    this.at = {};
    this.hands = {};
    this.tick = dt => this.frame(dt);
    for (const [key, value] of Object.entries(rest)) {
      if (key === 'handL' || key === 'handR') { this.hands[key] = value[3]; ['X', 'Y', 'A'].forEach((axis, i) => this.start(key + axis, value[i])); } else this.start(key, value);
    }
    const f = figure;
    const eyeIn = [name('eye'), name('eye')];
    const mouthIn = name('mouth');
    const [ew, eh] = f.eye;
    const eye = i => `<g transform="translate(${f.eyes[i]})"><g data-part="open">${clip(eyeIn[i], oval(0, 0, ew, eh))}`
      + `${inked(oval(0, 0, ew, eh), 'eye', 9)}<g clip-path="url(#${eyeIn[i]})"><g data-part="pupil"><path class="pupil" d="${oval(0, 0, ew * 0.58, eh * 0.6)}"/><path class="eye" d="${oval(ew * 0.2, -eh * 0.24, ew * 0.21, eh * 0.19)}"/><path class="eye" d="${oval(-ew * 0.2, eh * 0.26, ew * 0.09)}"/></g>`
      + `<g data-part="lid"><path class="${f.lid || 'icing2'}" d="M${-ew * 1.5},${-eh * 4}H${ew * 1.5}V${-eh}Q0,${-eh * 0.72} ${-ew * 1.5},${-eh}Z"/>${stroke(`M${-ew * 1.5},${-eh}Q0,${-eh * 0.72} ${ew * 1.5},${-eh}`, 9)}</g></g></g>`
      + `<g data-part="glad">${stroke(`M${-ew * 0.9},${eh * 0.3}C${-ew * 0.6},${-eh * 0.62} ${ew * 0.6},${-eh * 0.62} ${ew * 0.9},${eh * 0.3}`, 12)}</g></g>`;
    const ear = side => `<g transform="translate(${f.ears[side]}) scale(${side ? 1 : -1} 1)"><g data-part="ear">${inked(EAR, f.ear, 11)}<path class="ear-in" d="${EAR_IN}Z"/>${stroke('M52,24C44,-6 58,-40 82,-42C98,-42 92,-16 80,-8C70,-2 66,8 70,18', 7)}</g></g>`;
    const hand = key => `<g data-part="${key}">${Object.entries(HANDS).map(([kind, d]) => `<g data-hand="${kind}">${kind === 'hold' && key === 'handR' ? `<g data-part="mic">${MIC}</g>` : ''}${inked(d, 'glove', 9)}${kind === 'hold' ? stroke('M-10,-8C-2,-11 8,-11 16,-8M-11,3C-2,0 8,0 16,3', 4) : ''}</g>`).join('')}</g>`;
    const leg = side => `<path class="stroke ink" stroke-width="13" data-part="leg"/><g data-part="foot">${side ? '' : '<g transform="scale(-1 1)">'}${inked(SHOE, f.shoe, 9)}${flat('M-24,20C-26,29 -20,31 -8,31L44,31C52,31 55,25 53,18C30,23 -2,23 -24,20Z', 'glove')}${stroke('M6,-4L20,-9M12,5L27,0', 4.5, 'glove')}${side ? '' : '</g>'}</g>`;
    el.innerHTML = `<svg viewBox="0 0 400 420" preserveAspectRatio="xMidYMax meet" class="puppet ${f.id}" aria-hidden="true"><path class="shade" data-part="shadow" d="${oval(200, 404, 96, 9)}"/><g data-part="all">`
      + (f.hips ? leg(0) + leg(1) : '')
      + `<g data-part="body">${f.ears ? ear(0) + ear(1) : ''}${f.back || ''}${f.body}`
      + `<g data-part="blush">${f.cheeks.map(([x, y]) => `<g transform="translate(${x} ${y})">${flat(oval(0, 0, 21, 13), 'blush')}${stroke('M-9,5L-4,-6M2,6L7,-5', 3.5)}</g>`).join('')}</g>`
      + `<g transform="translate(${f.mouth}) scale(${f.mouthSize})">${clip(mouthIn, 'M0,0Z').replace('<path', '<path data-part="mouthClip"')}`
      + (f.hole ? `<path class="line" data-part="lip" stroke-width="11"/><path class="dough2" data-part="lip"/><path class="mouth" data-part="gape"/>` : `<path class="line" data-part="gape" stroke-width="10"/><path class="mouth" data-part="gape"/>`)
      + `<g clip-path="url(#${mouthIn})"><path class="tongue" data-part="tongue" d="${oval(0, 0, 30, 22)}"/></g></g>`
      + eye(0) + eye(1)
      + [0, 1].map(i => `<g transform="translate(${f.eyes[i]})"><path class="stroke ink" stroke-width="11" data-part="brow"/></g>`).join('')
      + (f.front || '')
      + `<g transform="translate(${f.hat[0]} ${f.hat[1]}) rotate(${f.hat[2]})"><g data-part="hat">${hat}</g></g><g data-part="glass">${GLASS}</g>`
      + (f.arms ? `<path class="stroke ink" stroke-width="13" data-part="armL"/><path class="stroke ink" stroke-width="13" data-part="armR"/>${hand('handL')}${hand('handR')}` : '')
      + `</g></g></svg>`;
    this.svg = el.firstElementChild;
    this.parts = {};
    this.svg.querySelectorAll('[data-part]').forEach(part => (this.parts[part.dataset.part] ||= []).push(part));
    this.hear(0);
    this.draw();
  }

  start(key, value) { this.at[key] = new Spring(value, ...(springs[key] || SOFT)); }

  /** Go to a pose. */
  pose(pose) {
    const all = { ...rest, ...pose };
    // The glass is held before the eye on the right, wherever this figure has it.
    if (all.glass) { const [x, y] = this.lens; all.handR = [x + 104, y + 106, -44, 'hold']; }
    for (const [key, value] of Object.entries(all)) {
      if (key === 'handL' || key === 'handR') {
        ['X', 'Y', 'A'].forEach((axis, i) => { this.at[key + axis].to = value[i]; });
        this.hands[key] = value[3];
      } else this.at[key].to = value;
    }
    animate(this.tick);
  }

  /** A push, which is felt on the phone only: { lift: 400 } jumps, { wide: 4, tall: -4 } squashes. */
  kick(speeds) { for (const [key, speed] of Object.entries(speeds)) this.at[key].speed += speed; animate(this.tick); }

  /** How well the driver is heard: 0 to 4 stripes in the head of the microphone. */
  hear(stripes) { this.svg.querySelectorAll('.loud').forEach((el, i) => el.classList.toggle('lit', i < stripes)); }

  get lens() { const [x, y] = this.figure.eyes[1]; return [x + 26, y + 2]; }

  frame(dt) {
    if (!this.svg.isConnected) return false;
    let more = false;
    for (const key in this.at) more = this.at[key].tick(dt) || more;
    this.draw();
    return more;
  }

  draw() {
    const f = this.figure, p = this.parts, n = Object.fromEntries(Object.entries(this.at).map(([key, spring]) => [key, spring.v]));
    const put = (part, i, value) => p[part][i].setAttribute('transform', value);
    const x = v => v.toFixed(2);
    // Off the ground there is a shadow under it.
    put('all', 0, `translate(0 ${x(-n.up)})`);
    p.shadow[0].style.display = n.up > 6 ? '' : 'none';
    // Volume stays the same: what gets wider gets lower.
    put('body', 0, `translate(200 ${x(336 - n.lift)}) rotate(${x(n.tilt)}) scale(${x(n.wide)} ${x(n.tall)}) translate(-200 -336)`);
    if (f.hips) f.hips.forEach(([hx, hy], i) => {
      const turn = n.tilt * Math.PI / 180, bx = 200 + (hx - 200) * n.wide - Math.sin(turn) * (hy - 336), by = 336 - n.lift + (hx - 200) * Math.sin(turn) + (hy - 336) * n.tall - 6;
      const up = Math.max(0, n.lift - 30), out = i ? 1 : -1, fx = hx + out * (10 + n.stride), fy = 372 - up * 0.9 - n.stride * 0.25;
      p.leg[i].setAttribute('d', `M${x(bx)},${x(by)}Q${x((bx + fx) / 2 + out * Math.max(0, 14 - n.lift * 0.3))},${x((by + fy) / 2)} ${x(fx)},${x(fy)}`);
      put('foot', i, `translate(${x(fx)} ${x(fy)}) rotate(${x(out * (up * 0.35 - n.stride * 0.9))})`);
    });
    const glad = n.glad > 0.5;
    const [ew, eh] = f.eye;
    [0, 1].forEach(i => {
      p.open[i].style.display = glad ? 'none' : '';
      p.glad[i].style.display = glad ? '' : 'none';
      const big = Math.max(1, n.eye);
      put('open', i, `scale(${x(1 + (big - 1) * 0.7)} ${x(big)})`);
      put('pupil', i, `translate(${x(n.lookX * ew * 0.4)} ${x(n.lookY * eh * 0.38)}) scale(${x(n.pupil)})`);
      put('lid', i, `translate(0 ${x((1 - Math.min(1, n.eye)) * eh * 1.9)})`);
      const inner = i ? -1 : 1, by = -f.brow - n.brow;
      p.brow[i].setAttribute('d', `M${x(-ew * 0.62)},${x(by + (inner > 0 ? 1 : -1) * n.worry * 9 + (i ? 0 : 3))}Q0,${x(by - 12)} ${x(ew * 0.62)},${x(by + (inner > 0 ? -1 : 1) * n.worry * 9 + (i ? 3 : 0))}`);
      if (f.ears) put('ear', i, `rotate(${x((1 - Math.min(1, n.ears)) * 40 + (n.earTurn || 0))}) scale(${x(Math.max(0.001, n.ears))})`);
      if (f.ears) p.ear[i].style.display = n.ears < 0.04 ? 'none' : '';
    });
    const w = Math.max(3, n.mouthW), h = Math.max(2.5, n.mouthH), gape = mouthPath(w, h, n.smile);
    p.gape.forEach(el => el.setAttribute('d', gape));
    p.mouthClip[0].setAttribute('d', gape);
    if (f.hole) { const lip = mouthPath(w + 11, h + 11, n.smile * 0.8); p.lip.forEach(el => el.setAttribute('d', lip)); }
    put('tongue', 0, `translate(0 ${x(h * (1.25 - n.tongue * 0.45) + (1 - n.tongue) * 30)}) scale(${x(w / 40)} ${x(h / 34)})`);
    p.blush[0].style.opacity = x(Math.max(0, Math.min(1, n.blush)));
    put('hat', 0, `translate(0 ${x(-n.hat)}) rotate(${x(n.cock)})`);
    put('glass', 0, `translate(${this.lens}) scale(${x(Math.max(0.001, n.glass))})`);
    p.glass[0].style.display = n.glass < 0.05 ? 'none' : '';
    if (f.arms) ['L', 'R'].forEach((side, i) => {
      const [sx, sy] = f.arms[i], hx = n[`hand${side}X`], hy = n[`hand${side}Y`], bend = n[`bend${side}`];
      const length = Math.hypot(hx - sx, hy - sy) || 1;
      const cx = (sx + hx) / 2 + bend * Math.abs(hy - sy) / length, cy = (sy + hy) / 2 + Math.abs(bend) * 0.6;
      p[`arm${side}`][0].setAttribute('d', `M${sx},${sy}Q${x(cx)},${x(cy)} ${x(hx)},${x(hy)}`);
      const which = this.hands[`hand${side}`];
      put(`hand${side}`, 0, `translate(${x(hx)} ${x(hy)}) rotate(${x(n[`hand${side}A`])}) scale(${i ? 1 : -1} 1)`);
      for (const kind of p[`hand${side}`][0].children) kind.style.display = kind.dataset.hand === which ? '' : 'none';
    });
    if (p.mic) { p.mic[0].style.display = n.mic < 0.05 ? 'none' : ''; put('mic', 0, `rotate(${x(-n.micTurn)}) scale(${x(Math.max(0.001, n.mic))})`); }
  }

  /** Stick a drawing on the body, so that it leans along: under the arms, or `over` everything. Or `under` its feet. */
  pin(svg, where = 'under the arms') {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), body = this.parts.body[0];
    g.innerHTML = svg;
    g.setAttribute('class', 'pinned');
    if (where === 'under') this.parts.all[0].prepend(g); else body.insertBefore(g, where === 'over' ? null : this.parts.armL[0]);
    return g;
  }
  unpin() { this.svg.querySelectorAll('.pinned').forEach(g => g.remove()); }
}
