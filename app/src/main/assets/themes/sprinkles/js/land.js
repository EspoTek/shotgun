// The country behind it all: two hills, and what grows on them in each flavour.
import { inked, paperCase, flat, stroke, oval, name } from './ink.js';
import { dice } from './outline.js';

const lollipop = (x, y, size, a, b) => `<g transform="translate(${x} ${y}) scale(${size})">${stroke('M0,0V-120', 12)}${stroke('M-1,0V-120', 5, 'glove')}${inked(oval(0, -170, 58, 56), a, 9)}${stroke('M-6,-170C-6,-184 16,-182 14,-164C12,-144 -28,-146 -26,-174C-24,-206 34,-204 36,-166', 13, b)}${stroke('M-36,-186C-32,-202 -20,-212 -8,-214', 7, 'shine')}</g>`;
const palm = (x, colour) => `${stroke(`M${x},260C${x - 20},220 ${x + 20},200 ${x},160C${x - 16},130 ${x + 16},110 ${x + 4},80M${x + 44},260C${x + 60},226 ${x + 30},206 ${x + 46},170C${x + 58},146 ${x + 38},134 ${x + 46},116`, 22)}${stroke(`M${x},260C${x - 20},220 ${x + 20},200 ${x},160C${x - 16},130 ${x + 16},110 ${x + 4},80M${x + 44},260C${x + 60},226 ${x + 30},206 ${x + 46},170C${x + 58},146 ${x + 38},134 ${x + 46},116`, 12, colour)}`;

// What hangs in the sky, in a box 240 x 110 about 0,0.
const cloud = colour => inked('M-88,20C-112,18 -114,-14 -86,-18C-84,-46 -44,-56 -28,-36C-10,-64 42,-58 46,-28C76,-40 104,-14 88,8C82,22 60,24 46,20C20,30 -40,30 -88,20Z', colour, 8) + stroke('M-64,-14C-60,-28 -48,-32 -40,-30', 6, 'shine');
const fish = colour => `${inked('M-70,0C-50,-50 40,-54 70,-4C84,-18 102,-24 112,-18C106,0 106,16 114,34C100,38 84,30 72,18C40,62 -46,54 -70,0Z', colour, 8)}${stroke('M-18,-38C-26,-10 -24,16 -16,38M26,-40C34,-12 32,12 24,36', 11, 'glove')}${inked(oval(-44, -8, 12, 13), 'eye', 5)}${flat(oval(-46, -7, 6), 'pupil')}${stroke('M-92,-20a8,8 0 1 0 1,0M-104,-50a5,5 0 1 0 1,0', 5)}`;
const flyer = colour => `${inked('M-20,4C-50,-40 -90,-46 -112,-34C-92,-22 -84,-6 -84,6C-66,-2 -52,2 -44,16C-32,10 -24,14 -16,24C0,34 20,32 34,24C44,12 54,8 64,14C68,0 82,-6 96,2C94,-14 102,-26 118,-34C92,-50 54,-40 30,2Z', colour, 8)}${inked('M-2,2C-4,-14 10,-24 24,-22C34,-40 50,-44 62,-40C52,-34 46,-26 46,-18L82,-4L42,2C32,12 2,16 -2,2Z', colour, 8)}${flat(oval(30, -10, 4.5), 'pupil')}`;
const planet = colour => `${stroke('M-104,24C-60,54 60,16 100,-34', 17)}${stroke('M-104,24C-60,54 60,16 100,-34', 7, 'c2')}${inked(oval(0, 0, 50, 49), colour, 8)}${stroke('M-40,-16C-12,-4 18,-8 42,-24M-44,10C-14,22 20,18 44,0', 9, 'c1')}${stroke('M-26,42C20,34 72,2 100,-34', 17)}${stroke('M-26,42C20,34 72,2 100,-34', 7, 'c2')}`;

/** From one side of the screen to the other, each colour running into the next, and light at both edges. */
const rainbow = () => {
  const run = name('bow'), [x, y, far, near] = [428, 330, 520, 250], colours = ['c1', 'c5', 'c2', 'c4', 'c3', 'c6'];
  const stop = (part, colour, seen = 1) => `<stop offset="${((far - part * (far - near)) / far).toFixed(3)}" style="stop-color:var(--${colour});stop-opacity:${seen}"/>`;
  const stops = [stop(0, 'shine', 0), stop(0.07, 'shine', 0.55), ...colours.flatMap((c, i) => [stop(0.1 + i * 0.137, c), stop(0.18 + i * 0.137, c)]), stop(0.93, 'shine', 0.5), stop(1, 'shine', 0)];
  return `<radialGradient id="${run}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${far}">${stops.reverse().join('')}</radialGradient><circle cx="${x}" cy="${y}" r="${far}" fill="url(#${run})"/>`;
};

/** Dots of light, always in the same places. */
const dots = () => {
  const roll = dice(23), many = 34;
  return `<svg class="dots">${Array.from({ length: many }, (_, i) => {
    const at = `cx="${((i + roll()) / many * 100).toFixed(1)}%" cy="${(14 + (i * 7 % 11 + roll()) / 11 * 52).toFixed(1)}%"`, r = 2.4 + roll() * 3.4;
    return `<circle class="glow" ${at} style="--r:${(r * 1.9).toFixed(1)}"/><circle class="c${i * 5 % 6 + 1}" ${at} style="--r:${r.toFixed(1)}"/>`;
  }).join('')}</svg>`;
};

const flavours = {
  rainbow: {
    left: rainbow,
    right: () => lollipop(150, 260, 1, 'c1', 'glove') + lollipop(60, 268, 0.66, 'c3', 'c2'),
    sky: () => [cloud('whip'), cloud('whip')],
    air: dots,
  },
  bubblegum: {
    left: () => [[-90, 0.9], [10, 1.1]].map(([x, size]) => `<g transform="translate(${x} ${260 - 260 * size}) scale(${size})">${stroke('M60,260V150', 22)}${stroke('M58,260V150', 11, 'bark')}${[[30, 130, 40, 'c1'], [90, 126, 42, 'c3'], [60, 84, 44, 'c4'], [12, 88, 26, 'c6'], [112, 84, 28, 'c1']].map(([cx, cy, r, c]) => inked(oval(cx, cy, r), c, 8) + stroke(`M${cx - r * 0.55},${cy - r * 0.2}A${r * 0.6},${r * 0.6} 0 0 1 ${cx - r * 0.1},${cy - r * 0.6}`, 6, 'shine')).join('')}</g>`).join(''),
    right: () => `${inked('M50,260L62,190H158L170,260Z', 'red', 9)}${inked(oval(110, 120, 74, 76), 'glove', 9)}${[[84, 150, 'c1'], [118, 158, 'c3'], [146, 138, 'c6'], [98, 118, 'c2'], [132, 104, 'c1'], [72, 118, 'c3'], [108, 84, 'c6'], [150, 166, 'c4'], [72, 164, 'c5']].map(([x, y, c]) => inked(oval(x, y, 17), c, 5)).join('')}${inked('M70,54C80,34 140,34 150,54Z', 'red', 8)}${flat(oval(110, 226, 14), 'c2')}`,
    sky: () => [cloud('c4'), cloud('c3')],
  },
  ocean: {
    left: () => palm(-100, 'c4') + palm(-10, 'c1'),
    right: () => `${stroke('M150,96V44H176', 16)}${stroke('M150,96V44H176', 6, 'c2')}${inked('M30,176C30,110 90,96 140,96C200,96 232,130 232,176C232,220 196,244 134,244C74,244 30,226 30,176Z', 'c2', 10)}${inked('M22,150L-6,128V224L22,202Z', 'c5', 8)}${[82, 136, 190].map(x => inked(oval(x, 168, 20), 'c3', 7) + stroke(`M${x - 9},164C${x - 8},158 ${x - 4},156 ${x},156`, 5, 'shine')).join('')}${stroke('M58,136C70,122 88,116 104,114', 7, 'shine')}`,
    sky: () => [fish('c5'), fish('c6')],
  },
  dinosaurs: {
    left: () => `<g transform="translate(-110 0)">${inked('M-60,260L60,90C70,80 120,80 130,90L250,260Z', 'bark', 10)}${inked('M52,98C66,86 124,86 138,98C146,130 140,156 126,156C116,150 120,186 104,188C90,190 94,146 82,146C70,146 68,172 58,164C46,154 44,120 52,98Z', 'c1', 8)}${stroke('M78,74C70,56 86,46 80,26M112,74C122,52 106,42 116,18', 11, 'c5')}</g>`,
    right: () => `${inked('M44,260C40,200 70,176 110,176C140,176 150,150 150,120C150,84 176,64 206,70C236,76 244,104 224,116C206,122 196,122 192,136C196,190 190,220 194,260H164L158,228H100L92,260Z', 'c4', 10)}${inked('M62,190L52,166L78,176L82,150L104,170L116,146L128,166', 'c5', 7)}${flat(oval(206, 92, 7), 'pupil')}${stroke('M200,110C208,112 216,110 222,106', 5)}${flat(oval(96, 206, 9), 'leaf')}${flat(oval(124, 214, 7), 'leaf')}${flat(oval(164, 170, 7), 'leaf')}`,
    sky: () => [flyer('c6'), cloud('whip')],
  },
  space: {
    left: () => `<g transform="translate(-130 -10) rotate(-10 110 150)">${inked('M78,214C62,236 66,252 70,264C88,252 96,240 100,226ZM142,214C158,236 154,252 150,264C132,252 124,240 120,226Z', 'c1', 9)}${inked('M110,20C154,60 160,150 142,222H78C60,150 66,60 110,20Z', 'glove', 10)}${inked('M110,20C130,38 142,60 148,84H72C78,60 90,38 110,20Z', 'c1', 7)}${inked(oval(110, 132, 25), 'c3', 8)}${stroke('M98,128C98,120 104,116 110,116', 6, 'shine')}${inked('M90,228C86,260 104,270 110,292C116,270 134,260 130,228Z', 'c2', 8)}</g>`,
    right: () => `${flat('M70,150L20,262H200L150,150Z', 'c2')}${inked('M60,120C60,70 84,46 112,46C140,46 164,70 164,120Z', 'c3', 9)}${inked('M4,140C4,112 60,104 112,104C164,104 220,112 220,140C220,166 164,176 112,176C60,176 4,166 4,140Z', 'c6', 10)}${[40, 88, 136, 184].map((x, i) => inked(oval(x, i % 3 ? 144 : 138, 10, 9), 'c1', 5)).join('')}${stroke('M80,92C82,76 90,66 100,62', 7, 'shine')}`,
    sky: () => [planet('c5'), planet('c4')],
  },
};

/** The big button the star stands on. */
export const buzzer = el => el.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 224 80" aria-hidden="true">`
  + paperCase('M4,48C8,38 30,36 112,36C194,36 216,38 220,48L208,66C206,76 180,81 112,81C44,81 18,76 16,66Z', 50, 82, 'M16,44L21,82M28,44L32,82M40,44L44,82M52,44L55,82M64,44L66,82M76,44L78,82M88,44L89,82M100,44L101,82M112,44L112,82M124,44L123,82M136,44L135,82M148,44L146,82M160,44L158,82M172,44L169,82M184,44L180,82M196,44L192,82M208,44L203,82', 7) + flat('M8,48C8,38 40,34 112,34C184,34 216,38 216,48C216,60 176,64 112,64C48,64 8,60 8,48Z', 'plate')
  + `<g class="dome">${inked('M26,20C26,6 60,0 112,0C164,0 198,6 198,20V46C198,58 162,62 112,62C62,62 26,58 26,46Z', 'go2', 7)}${flat('M26,18C26,6 60,0 112,0C164,0 198,6 198,18C198,30 162,35 112,35C62,35 26,30 26,18Z', 'go')}${stroke('M44,14C58,8 74,6 92,5', 6, 'shine')}</g>`
  + `<g class="candles">${[[4, 'c3'], [28, 'c2'], [196, 'c4'], [220, 'c6']].map(([x, colour], i) => `<g transform="translate(${x} ${i % 3 ? 54 : 48})">${inked('M-7,0V-44H7V0Z', colour, 6)}${stroke('M-6,-8L6,-16M-6,-24L6,-32', 4, 'glove')}<g class="flame">${inked('M0,-74C10,-62 11,-52 0,-49C-11,-52 -10,-62 0,-74Z', 'c2', 5)}</g></g>`).join('')}</g></svg>`);

/** A photo in a balloon. */
export const balloon = el => el.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 120 200" aria-hidden="true"><path class="line" d="M60,4C98,4 116,34 112,66C108,100 82,118 66,124L72,136H48L54,124C38,118 12,100 8,66C4,34 22,4 60,4Z" stroke-width="7"/><path class="c1" d="M60,4C98,4 116,34 112,66C108,100 82,118 66,124L72,136H48L54,124C38,118 12,100 8,66C4,34 22,4 60,4Z"/>${stroke('M60,136C48,156 72,172 58,196', 4)}${stroke('M20,54C22,36 32,24 44,18', 6, 'shine')}</svg>`);

export const land = (el, flavour) => {
  const it = flavours[flavour], [one, two] = it.sky();
  el.innerHTML = `${it.air?.() ?? ''}<svg class="floats one" viewBox="-120 -60 240 120">${one}</svg><svg class="floats two" viewBox="-120 -60 240 120">${two}</svg>`
    + `<div class="hill far"></div><svg class="grows left" viewBox="-160 0 320 260">${it.left()}</svg><svg class="grows right" viewBox="0 0 250 260">${it.right()}</svg><div class="hill near"></div>`;
};
