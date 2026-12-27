// The cast. Each figure is a body with places for a face, ears, arms, legs and a hat; puppet.js brings it
// to life. All are drawn on a sheet 400 wide with the ground at 400.
import { inked, paperCase, flat, stroke, oval, rods, shade, clip, name } from './ink.js';

const doughnut = () => {
  const ring = 'M201,46C288,43 347,106 346,191C345,276 283,336 199,336C116,336 53,275 54,192C55,109 114,49 201,46Z';
  const icing = 'M201,59C274,57 333,109 334,181C334,206 324,222 324,240C324,262 312,280 298,276C284,272 288,250 274,250C260,250 266,300 244,304C222,307 226,272 208,272C190,272 196,318 172,316C148,314 156,268 138,266C122,264 124,290 108,284C92,278 98,256 90,240C80,222 66,208 66,182C67,110 128,61 201,59Z';
  const all = name('clip');
  return {
    id: 'doughnut', name: 'Dot',
    body: clip(all, ring) + inked(ring, 'dough', 12)
      + stroke('M76,262C92,292 118,312 150,322', 5, 'dough2') + stroke('M262,318C284,309 302,296 316,276', 5, 'dough2')
      + flat(icing, 'icing2') + `<g transform="translate(-1 -6)">${flat(icing, 'icing')}</g>`
      + shade(all, 178, 168, 158, 158)
      + rods([[112, 118, -40, 2], [92, 176, 70, 3], [120, 238, 20, 4], [150, 74, -20, 4], [250, 76, 30, 3], [297, 122, 60, 2], [312, 178, -70, 5], [286, 226, 35, 6], [246, 268, -80, 2], [172, 282, 80, 6]])
      + stroke('M88,142C94,114 112,92 134,80', 11, 'shine') + flat(oval(83, 164, 5.5, 7), 'shine'),
    eyes: [[158, 126], [234, 124]], eye: [36, 44], brow: 54,
    mouth: [201, 216], mouthSize: 1, hole: true,
    cheeks: [[112, 196], [292, 194]],
    ears: [[70, 158], [331, 156]], ear: 'dough',
    arms: [[66, 226], [335, 224]], hips: [[158, 326], [244, 326]], shoe: 'c3', front: own(),
    hat: [262, 66, 26],
  };
};


const icecream = () => {
  const cone = 'M100,214C96,206 304,206 300,214L214,338C208,347 194,347 188,338Z';
  const scoop = 'M202,38C276,38 322,92 322,152C322,176 336,186 335,206C334,230 310,238 294,226C282,248 256,250 241,232C228,254 194,256 181,234C166,254 138,250 127,228C110,240 74,232 71,207C69,188 84,176 84,152C84,92 130,38 202,38Z';
  const inScoop = name('clip'), inCone = name('clip');
  return {
    id: 'icecream', name: 'Coney',
    body: clip(inCone, cone) + clip(inScoop, scoop) + inked(cone, 'dough', 12)
      + `<g clip-path="url(#${inCone})">${stroke('M96,250L230,360M130,226L250,330M190,214L290,300M304,250L170,360M270,226L150,330M210,214L110,300', 6, 'dough2')}</g>`
      + inked(scoop, 'scoop', 12) + shade(inScoop, 180, 128, 152, 130)
      + `<g clip-path="url(#${inScoop})">${stroke('M96,212C108,222 122,216 130,206M176,216C188,226 200,224 210,212M250,216C262,226 278,220 286,208', 6, 'shade')}</g>`
      + rods([[118, 108, -50, 1], [102, 168, 70, 2], [292, 112, 50, 5], [306, 168, -60, 6], [160, 66, 20, 3], [262, 200, 20, 1], [142, 214, -30, 5]])
      + stroke('M104,128C112,98 130,78 154,66', 11, 'shine') + flat(oval(98, 150, 5.5, 7), 'shine'),
    eyes: [[163, 126], [239, 124]], eye: [36, 44], brow: 54, lid: 'scoop2',
    mouth: [202, 196], mouthSize: 0.86,
    cheeks: [[118, 186], [288, 184]],
    ears: [[92, 140], [314, 138]], ear: 'scoop',
    arms: [[84, 212], [320, 210]], hips: [[176, 306], [226, 306]], shoe: 'c1', front: own('translate(0 -14)'),
    hat: [256, 56, 24],
  };
};

const jelly = () => {
  const mould = 'M72,336C54,338 46,322 56,304C70,278 74,214 86,160C90,138 104,130 118,130C120,96 150,78 201,78C252,78 280,96 282,130C296,130 310,138 314,160C326,214 330,278 344,304C354,322 346,338 328,336Z';
  const all = name('clip');
  return {
    id: 'jelly', name: 'Wobble',
    body: clip(all, mould) + inked(mould, 'jelly', 12)
      + `<g clip-path="url(#${all})">${flat('M40,300C120,318 280,318 360,300V350H40Z', 'jelly2')}${stroke('M116,134C108,190 104,250 92,330M160,92C152,96 150,110 150,122M284,134C292,190 296,250 308,330M242,92C250,96 252,110 252,122', 7, 'jelly2')}`
      + `${flat(oval(296, 262, 17), 'c1')}${flat(oval(110, 282, 14), 'c2')}${flat(oval(268, 306, 12), 'c5')}</g>`
      + shade(all, 176, 190, 150, 190)
      + stroke('M112,170C112,152 120,146 130,144', 11, 'shine') + stroke('M98,236L102,206', 11, 'shine') + stroke('M160,100C176,94 194,92 206,92', 9, 'shine'),
    eyes: [[162, 170], [239, 168]], eye: [35, 42], brow: 52, lid: 'jelly2',
    mouth: [201, 246], mouthSize: 0.95,
    cheeks: [[116, 226], [286, 224]],
    ears: [[84, 180], [318, 178]], ear: 'jelly',
    arms: [[74, 250], [328, 248]], hips: [[150, 330], [252, 330]], shoe: 'c5', front: own('translate(18 34) scale(.91)'),
    hat: [246, 88, 16], loose: true,
  };
};

/** The DJ's sunglasses. The star gets a pair too when the music starts (js/gags.js). */
export const shades = inked('M118,140C140,132 176,134 200,146C224,132 262,130 286,138C290,142 288,148 286,152C288,180 270,200 244,198C220,196 208,180 204,164C200,162 198,162 196,164C192,182 180,198 156,198C132,198 118,178 118,154C114,150 114,144 118,140Z', 'pupil', 8)
  + stroke('M136,152L152,182M156,150L166,168M226,152L242,182M246,150L256,168', 7, 'c3');

/** Headphones, for a head that is widest at 160 and has its top at 50. The band's and the cups' colours. */
const phones = (band, cups) => `<g class="phones">${stroke('M68,160C70,92 128,52 204,50C282,52 334,92 334,160', 25)}${stroke('M68,156C72,94 130,57 204,55C280,57 330,94 333,156', 13, band)}`
  + `${inked('M52,150C70,142 88,152 90,186C92,220 78,232 60,228C36,222 30,160 52,150Z', cups, 10)}${inked('M350,150C332,142 314,152 312,186C310,220 324,232 342,228C366,222 372,160 350,150Z', cups, 10)}</g>`;
/** The star has a pair of its own for when there is music (js/main.js). `at` puts it on its head. */
const own = (at = '') => `<g class="own" transform="${at}">${phones('c3', 'c2')}</g>`;

/** A pad with a spiral, and something written on it: 190 wide and 176 high. */
export const notepad = `${inked('M10,14L176,6L186,132C160,138 150,146 138,168L18,172Z', 'c2', 10)}${inked('M138,168C140,148 152,136 186,132Z', 'piped', 6)}${inked('M10,14L176,6L178,34L11,42Z', 'c1', 8)}`
  + `${stroke('M36,70C56,60 60,80 82,68C100,60 112,76 150,64M36,100C60,90 72,110 96,98C116,90 130,104 156,96M38,130C58,122 70,138 104,128', 10)}`
  + [34, 64, 94, 124, 154].map((x, i) => `${stroke(`M${x},${30 - i * 1.4}V${-6 - i * 1.4}`, 11)}${stroke(`M${x},${29 - i * 1.4}V${-5 - i * 1.4}`, 4, 'glove')}`).join('');

/** The DJ. Seen from the waist up, behind the decks. */
const cupcake = () => {
  const cup = 'M84,226L112,344C114,352 286,352 288,344L316,226Z';
  const swirl = 'M206,20C236,24 250,46 242,66C278,70 292,96 280,120C318,124 336,152 326,184C348,196 346,236 318,244C290,258 110,258 82,244C54,236 52,196 74,184C64,152 82,124 118,120C108,94 126,70 160,66C158,44 176,20 206,20Z';
  const all = name('clip');
  return {
    id: 'cupcake', name: 'DJ Crumb',
    body: clip(all, swirl) + paperCase(cup, 226, 350, 'M104,230L128,360M124,230L143,360M144,230L157,360M163,230L172,360M181,230L186,360M200,230V360M219,230L214,360M237,230L228,360M256,230L243,360M276,230L257,360M296,230L272,360', 12)
      + inked(swirl, 'whip', 12) + shade(all, 178, 140, 156, 150)
      + `<g clip-path="url(#${all})">${stroke('M128,124C170,140 240,136 284,116M92,192C86,190 82,188 76,184M310,190C318,188 324,186 330,182M166,70C190,80 222,78 246,64', 7, 'whip2')}</g>`
      + rods([[108, 150, -40, 1], [296, 150, 50, 5], [142, 98, 20, 4], [256, 92, -30, 6], [100, 222, 10, 2], [304, 222, -20, 3]])
      + stroke('M92,168C96,152 104,142 116,138', 10, 'shine')
      + inked(oval(206, 14, 24, 23), 'c1', 10) + stroke('M208,-6C210,-22 220,-32 232,-36', 7) + stroke('M193,8C195,2 199,0 204,-2', 6, 'shine'),
    eyes: [[164, 164], [240, 162]], eye: [33, 38], brow: 48, lid: 'whip2',
    mouth: [202, 222], mouthSize: 0.7,
    cheeks: [[114, 206], [290, 204]],
    arms: [[86, 262], [314, 260]],
    front: `<g class="shades">${shades}</g>`
      + phones('c2', 'c1'),
    hat: [200, 40, 0],
  };
};

/** The alarm: a rooster with a clock for a belly. */
const rooster = () => {
  const belly = oval(200, 246, 102, 98), head = 'M200,44C244,44 262,82 260,122C258,156 236,176 200,176C164,176 142,156 140,122C138,82 156,44 200,44Z';
  const all = name('clip');
  const bell = side => `<g transform="${side ? 'translate(400 0) scale(-1 1)' : ''}"><g class="loudly">${stroke('M58,98L38,80M42,130L14,124M84,80L76,54', 9)}</g><g class="bell">${stroke('M118,182L132,198', 13)}${inked('M70,170C56,136 90,102 128,118C140,124 146,134 144,142L84,182C78,182 72,178 70,170Z', 'c2', 11)}${stroke('M82,158C80,140 92,128 108,128', 8, 'shine')}</g></g>`;
  return {
    id: 'rooster', name: 'Cock-a-doodle',
    back: ['M270,300C330,310 384,268 380,206C362,214 352,214 344,222C346,198 338,184 326,172C318,196 296,210 286,232Z'].map(d => inked(d, 'c6', 11)).join('')
      + stroke('M300,280C330,274 352,252 360,234M296,250C312,240 322,222 326,204', 7, 'c3') + bell(0) + bell(1),
    body: clip(all, belly) + inked(belly, 'c1', 13) + shade(all, 180, 226, 100, 98) + inked(oval(200, 246, 74, 72), 'cream', 8)
      + stroke('M200,186V196M200,296V306M140,246H150M250,246H260', 8) + `<g class="hands">${stroke('M200,246V206M200,246L226,262', 10)}</g>` + flat(oval(200, 246, 8), 'ink')
      + inked('M152,66C136,40 150,20 168,30C166,4 194,-8 204,18C218,-6 246,8 238,34C256,26 268,46 250,68C230,54 172,54 152,66Z', 'red', 11)
      + inked(head, 'cream', 12) + stroke('M156,104C158,82 168,68 182,62', 9, 'shine'),
    eyes: [[176, 98], [226, 96]], eye: [23, 28], brow: 38, lid: 'cream',
    mouth: [200, 140], mouthSize: 0.001,
    cheeks: [[156, 138], [246, 136]],
    front: `<g class="beak"><g class="beak-low">${inked('M178,140C186,166 216,166 224,140C212,148 190,148 178,140Z', 'c5', 9)}</g>${inked('M170,138C176,118 190,108 201,108C214,108 228,118 232,138C216,146 188,146 170,138Z', 'c5', 9)}${inked('M186,170C180,186 184,204 194,202C200,202 202,192 201,182C202,194 206,204 214,200C224,196 220,178 214,168Z', 'red', 8)}</g>`
      + `<g class="beak-open">${inked('M170,138C172,184 188,212 201,212C216,212 230,184 232,138Z', 'c5', 9)}${flat('M181,140C184,180 193,198 201,198C210,198 219,180 221,140Z', 'mouth')}${flat(oval(201, 182, 12, 13), 'tongue')}${inked('M160,138C168,112 186,100 201,100C217,100 236,112 242,138C222,150 180,150 160,138Z', 'c5', 9)}</g>`,
    hips: [[164, 334], [236, 334]], shoe: 'c5', hat: [200, 40, 0],
  };
};

/** One of the twins. */
const cherry = () => {
  const fruit = 'M200,96C222,72 330,76 334,196C336,282 272,338 200,338C128,338 64,282 66,196C70,76 178,72 200,96Z', all = name('clip');
  return {
    id: 'cherry', name: 'Twin',
    body: stroke('M200,112C210,40 260,-20 340,-60', 13) + clip(all, fruit) + inked(fruit, 'red', 13) + shade(all, 178, 180, 146, 150) + stroke('M96,176C102,142 122,124 146,118', 13, 'shine'),
    eyes: [[162, 178], [240, 176]], eye: [36, 44], brow: 56, lid: 'red', mouth: [202, 256], mouthSize: 1, cheeks: [[110, 242], [292, 240]],
    arms: [[78, 262], [324, 260]], hips: [[158, 330], [244, 330]], shoe: 'c4', hat: [200, 80, 0],
  };
};

/** Who holds up a warning. */
const lemon = () => {
  const fruit = 'M196,70C206,54 226,54 232,72C300,92 338,146 338,204C338,280 282,336 214,342C204,356 184,354 180,342C110,332 62,276 62,204C62,142 120,86 196,70Z', all = name('clip');
  return {
    id: 'lemon', name: 'Pip',
    body: clip(all, fruit) + inked(fruit, 'c2', 15) + shade(all, 178, 180, 140, 142) + inked('M214,66C228,28 268,14 306,24C300,58 262,82 214,66Z', 'c4', 12) + stroke('M98,190C104,150 124,128 150,116', 14, 'shine'),
    eyes: [[158, 184], [242, 182]], eye: [40, 50], brow: 64, lid: 'c2', mouth: [202, 272], mouthSize: 1.1, cheeks: [[106, 252], [298, 250]], hat: [200, 80, 0],
  };
};

export const stars = { doughnut, icecream, jelly };
export const friends = { cupcake, rooster, cherry, lemon };
