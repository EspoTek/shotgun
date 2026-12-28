// The stars, and what they hold. Each figure is a body with places for a face, ears, arms, legs and a hat; puppet.js
// brings it to life. All are drawn on a sheet 400 wide with the ground at 400.
import { inked, flat, stroke, oval, rods, shade, clip, name } from './ink.js';

const doughnut = () => {
  const ring = 'M201,46C288,43 347,106 346,191C345,276 283,336 199,336C116,336 53,275 54,192C55,109 114,49 201,46Z';
  const icing = 'M201,59C274,57 333,109 334,181C334,206 324,222 324,240C324,262 312,280 298,276C284,272 288,250 274,250C260,250 266,300 244,304C222,307 226,272 208,272C190,272 196,318 172,316C148,314 156,268 138,266C122,264 124,290 108,284C92,278 98,256 90,240C80,222 66,208 66,182C67,110 128,61 201,59Z';
  const all = name('clip');
  return {
    id: 'doughnut',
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
    id: 'icecream',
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
    id: 'jelly',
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
    hat: [246, 88, 16],
  };
};

/** The headphones it has on while there is music (js/main.js), for a head that is widest at 160 and has its top at 50. `at` puts them on others. */
const own = (at = '') => `<g class="own" transform="${at}">${stroke('M68,160C70,92 128,52 204,50C282,52 334,92 334,160', 25)}${stroke('M68,156C72,94 130,57 204,55C280,57 330,94 333,156', 13, 'c3')}`
  + `${inked('M52,150C70,142 88,152 90,186C92,220 78,232 60,228C36,222 30,160 52,150Z', 'c2', 10)}${inked('M350,150C332,142 314,152 312,186C310,220 324,232 342,228C366,222 372,160 350,150Z', 'c2', 10)}</g>`;

/** A pad with a spiral, and something written on it: 190 wide and 176 high. */
export const notepad = `${inked('M10,14L176,6L186,132C160,138 150,146 138,168L18,172Z', 'c2', 10)}${inked('M138,168C140,148 152,136 186,132Z', 'piped', 6)}${inked('M10,14L176,6L178,34L11,42Z', 'c1', 8)}`
  + `${stroke('M36,70C56,60 60,80 82,68C100,60 112,76 150,64M36,100C60,90 72,110 96,98C116,90 130,104 156,96M38,130C58,122 70,138 104,128', 10)}`
  + [34, 64, 94, 124, 154].map((x, i) => `${stroke(`M${x},${30 - i * 1.4}V${-6 - i * 1.4}`, 11)}${stroke(`M${x},${29 - i * 1.4}V${-5 - i * 1.4}`, 4, 'glove')}`).join('');

/** An alarm clock with both its bells going, about 0,0 and 220 wide. */
export const alarmClock = (() => {
  const all = name('clip'), face = oval(0, 0, 84, 82);
  const bell = side => `<g transform="scale(${side} 1)">${stroke('M34,-70L44,-90', 11)}${inked('M22,-96C26,-126 66,-132 88,-104C96,-94 98,-84 94,-76Z', 'c2', 9)}${stroke('M42,-106C50,-112 60,-112 68,-106', 7, 'shine')}${stroke('M100,-122L116,-138M112,-96L134,-102', 9)}${stroke('M52,66L66,88', 13)}</g>`;
  return `${bell(-1)}${bell(1)}${clip(all, face)}${inked(face, 'c1', 12)}${shade(all, -14, -14, 82, 80)}${inked(oval(0, 0, 62, 60), 'eye', 7)}`
    + `<g class="hands">${stroke('M0,-47V-41M0,41V47M-49,0H-43M43,0H49', 8, 'pupil')}${stroke('M0,0V-34M0,0L24,14', 10, 'pupil')}${flat(oval(0, 0, 8), 'pupil')}</g>`;
})();

export const stars = { doughnut, icecream, jelly };
