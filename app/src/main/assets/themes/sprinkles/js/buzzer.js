// The big button the star stands on: the way in.
import { inked, paperCase, flat, stroke } from './ink.js';

export const buzzer = el => el.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 224 80" aria-hidden="true">`
  + paperCase('M4,48C8,38 30,36 112,36C194,36 216,38 220,48L208,66C206,76 180,81 112,81C44,81 18,76 16,66Z', 50, 82, 'M16,44L21,82M28,44L32,82M40,44L44,82M52,44L55,82M64,44L66,82M76,44L78,82M88,44L89,82M100,44L101,82M112,44L112,82M124,44L123,82M136,44L135,82M148,44L146,82M160,44L158,82M172,44L169,82M184,44L180,82M196,44L192,82M208,44L203,82', 7) + flat('M8,48C8,38 40,34 112,34C184,34 216,38 216,48C216,60 176,64 112,64C48,64 8,60 8,48Z', 'plate')
  + `<g class="dome">${inked('M26,20C26,6 60,0 112,0C164,0 198,6 198,20V46C198,58 162,62 112,62C62,62 26,58 26,46Z', 'go2', 7)}${flat('M26,18C26,6 60,0 112,0C164,0 198,6 198,18C198,30 162,35 112,35C62,35 26,30 26,18Z', 'go')}${stroke('M44,14C58,8 74,6 92,5', 6, 'shine')}</g>`
  + `<g class="candles">${[[4, 'c3'], [28, 'c2'], [196, 'c4'], [220, 'c6']].map(([x, colour], i) => `<g transform="translate(${x} ${i % 3 ? 54 : 48})">${inked('M-7,0V-44H7V0Z', colour, 6)}${stroke('M-6,-8L6,-16M-6,-24L6,-32', 4, 'glove')}<g class="flame">${inked('M0,-74C10,-62 11,-52 0,-49C-11,-52 -10,-62 0,-74Z', 'c2', 5)}</g></g>`).join('')}</g></svg>`);
