// Shifty: a Malayan tapir (dark head, shoulders and legs, a white saddle over the back and rump) facing left.
// The pixels are t3tui's own (src/ui/tapir-pixels.ts there), unchanged. shifty.js moves parts of them about.
//
// One character per pixel; '.' is transparent.
export const PIXELS = [
  '...........SS.....SSSS.......',
  '.......S..SppS...SSSSSSS.....',
  '......SpS.SppS.SSSSSSSSSSS...',
  '......hhhhhhhhhhSSSSSSSSSS...',
  '...hhhDDDDDDDDDDSSSSSSSSSSS..',
  '..hDDDDDDDDDDDDDhSSSSSSSSSS..',
  '.hDDDDDDDDDDDDhDDSSSSSSSSSSS.',
  '.DDDDDEkDDDDDDhDDSSSSSSSSSSSD',
  'hDDDDDDDDDDDDhDDDSSSSSSSSSSD.',
  'kDDDDDDDDDDDDDDDDSSSSSSSSSs..',
  'DDDdDDDDDDDDDDDDDSSSSSSSSsD..',
  'dDd.dddddDDDDDDDDSSSsSSssDD..',
  '.d.......DDDddddsssssssDDD...',
  '.........hDD.ddd..ddd.hDDD...',
  '.........hDD.ddd..ddd.hDD....',
  '........DhDD.ddd..ddd.hDD....',
  '........DDs..sss..sdd.Dsss...',
];

// The eye: a glint and a pupil side by side on one row. As drawn, the pupil is at the back, so he is glancing over
// his shoulder.
export const EYE = { x: 6, y: 7 };

// Fixed greys whatever the phosphor: a mascot is artwork.
export const COLOURS = {
  D: '#585858', // body
  d: '#3a3a3a', // body in shadow (far legs, under the jaw)
  h: '#767676', // body, lit
  k: '#1c1c1c', // pupil, nostril
  S: '#e4e4e4', // saddle, ear rims
  s: '#b2b2b2', // saddle in shadow, toes
  p: '#d78787', // inside of the ear
  E: '#ffffff', // glint in the eye
};
