// How a figure stands, by what is going on. Each is made to be looked at while it stands still. Only what differs
// from `rest` is written down.
//   up                off the ground, feet and all    lift    the body, with the feet on the ground up to 30
//   tilt              leaning, in degrees             stride  feet apart, toes out
//   wide, tall        squash and stretch
//   eye, glad         eyes open (0 to 1.2), eyes shut in joy (0 or 1)
//   lookX, lookY      -1 to 1        pupil  how big
//   brow, worry       eyebrows up, and turned up in the middle (below 0: cross)
//   mouthW, mouthH, smile (-1 to 1), tongue
//   ears              0 to 1.2
//   handL, handR      [x, y, turn, which hand]: open, hold, thumb, point
//   bendL, bendR      which way the elbows go
//   hat, cock         the hat off the head, and turned on it, in degrees
//   mic               0 to 1.4, in the hand on the right      glass   0 or 1, a magnifying glass before that eye
export const rest = {
  up: 0, lift: 0, stride: 0, tilt: 0, wide: 1, tall: 1,
  eye: 1, glad: 0, lookX: 0, lookY: 0.1, pupil: 1, brow: 0, worry: 0,
  mouthW: 34, mouthH: 27, smile: 0.75, tongue: 1,
  ears: 0,
  handL: [32, 296, 20, 'open'], bendL: -26,
  handR: [352, 258, -14, 'hold'], bendR: 34,
  mic: 1, micTurn: -16, glass: 0, blush: 0.75, hat: 0, cock: 0,
};

export const poses = {
  // Ready when you are: the microphone held out, and a wave.
  home: { tilt: -2, lookX: 0.15, handL: [20, 176, -14, 'open'], bendL: -40, micTurn: -10 },
  // There is music on.
  dance: { tilt: 9, lift: 14, stride: 10, eye: 1.04, lookX: 0.3, lookY: -0.1, brow: 10, mouthW: 42, mouthH: 32, smile: 1, handL: [62, 330, 30, 'open'], bendL: -46, handR: [388, 72, 14, 'point'], bendR: 34, mic: 0, blush: 1 },
  // All ears, and the microphone held out to you.
  listening: { lift: 8, tilt: 6, eye: 1.16, pupil: 1.14, lookX: 0.6, lookY: 0, brow: 16, mouthW: 13, mouthH: 13, smile: 0, tongue: 0, ears: 1.06, handL: [16, 92, 62, 'open'], bendL: -46, handR: [292, 316, -8, 'hold'], bendR: 74, mic: 1.3, micTurn: 2 },
  // Looking for it, very closely.
  working: { lift: 6, tilt: -5, eye: 0.72, lookX: 0.8, lookY: 0, brow: 2, worry: -0.7, mouthW: 15, mouthH: 7, smile: 0.2, tongue: 0, handL: [128, 296, 150, 'point'], bendL: -60, bendR: 66, mic: 0, glass: 1 },
  // A question for you, through the microphone.
  speaking: { lift: 6, tilt: -4, eye: 1.04, lookX: 0.7, brow: 14, mouthW: 38, mouthH: 34, smile: 0.5, handL: [14, 190, 40, 'open'], bendL: -40, handR: [286, 322, -34, 'hold'], bendR: 70, mic: 1.15, micTurn: -20 },
  // The note is written down, and read out.
  noting: { lift: 6, tilt: -4, eye: 1.04, lookX: 0.7, brow: 14, mouthW: 38, mouthH: 34, smile: 0.5, handL: [46, 326, 10, 'hold'], bendL: -40, handR: [286, 322, -34, 'hold'], bendR: 70, mic: 1.15, micTurn: -20 },
  // It worked!
  done: { up: 34, lift: 18, stride: 26, tilt: 5, wide: 0.97, tall: 1.05, glad: 1, brow: 14, mouthW: 47, mouthH: 40, smile: 1, handL: [20, 84, 24, 'open'], bendL: -44, handR: [384, 76, -24, 'open'], bendR: 44, mic: 0, blush: 1, hat: 16, cock: 10 },
  // It didn't: down on its bottom with a bump, and the hat all askew.
  failed: { lift: -44, stride: 58, tilt: -4, wide: 1.07, tall: 0.92, eye: 1.12, pupil: 0.6, lookX: 0.3, lookY: 0.35, brow: 12, worry: 1, mouthW: 32, mouthH: 17, smile: -0.85, tongue: 0, handL: [84, 224, 128, 'open'], bendL: -58, handR: [318, 224, -128, 'open'], bendR: 58, mic: 0, blush: 0.4, hat: -6, cock: 58 },
  // Hello: arms up under its own name.
  grand: { lift: 10, eye: 1.18, pupil: 1.1, lookY: -0.1, brow: 20, mouthW: 50, mouthH: 44, smile: 0.95, handL: [6, 66, -8, 'open'], bendL: -52, handR: [394, 66, 8, 'open'], bendR: 52, mic: 0, blush: 1, hat: 8, cock: 5 },
  // What was done, one for each kind (js/gags.js).
  surfing: { up: 66, tilt: -7, lift: 0, stride: 24, eye: 1.08, lookX: 0.9, lookY: -0.1, brow: 16, mouthW: 46, mouthH: 38, smile: 1, handL: [2, 176, 74, 'open'], bendL: 20, handR: [396, 210, -58, 'open'], bendR: -10, mic: 0, blush: 1, hat: 12, cock: -26 },
  reading: { lift: 8, eye: 0.86, pupil: 1.12, lookX: 0, lookY: 0.95, brow: 16, mouthW: 26, mouthH: 20, smile: 0.7, handL: [60, 292, 60, 'hold'], bendL: -46, handR: [342, 292, -60, 'hold'], bendR: 46, mic: 0, blush: 1 },
  driving: { tilt: -7, lift: 10, eye: 1.08, lookX: 0.9, lookY: 0, brow: 12, mouthW: 44, mouthH: 36, smile: 1, handL: [150, 262, 30, 'hold'], bendL: -20, handR: [290, 234, -30, 'hold'], bendR: 20, mic: 0, blush: 1, hat: 12, cock: -30 },
  proud: { tilt: 5, lift: 10, eye: 1, lookX: 0.4, lookY: 0.2, brow: 12, mouthW: 44, mouthH: 36, smile: 1, handL: [22, 176, 8, 'thumb'], bendL: -46, handR: [378, 300, -30, 'open'], mic: 0, blush: 1 },
  slurping: { tilt: 4, lift: 6, wide: 1.03, tall: 0.98, eye: 1.12, lookX: 0.8, lookY: 0.7, brow: 14, mouthW: 11, mouthH: 12, smile: 0, tongue: 0, handL: [22, 230, 60, 'open'], bendL: -30, handR: [386, 214, -50, 'open'], mic: 0, blush: 1 },
  hushing: { tilt: 7, lift: 6, eye: 0.6, lookX: 0.8, lookY: 0.3, brow: 6, mouthW: 15, mouthH: 8, smile: 0.4, tongue: 0, handL: [30, 290, 20, 'open'], handR: [246, 272, -16, 'point'], bendR: 80, mic: 0, blush: 0.9 },
  aloft: { up: 60, lift: 34, stride: 6, tilt: 4, eye: 1.1, lookX: 0.4, lookY: -0.7, brow: 16, mouthW: 42, mouthH: 34, smile: 1, handL: [46, 112, 10, 'hold'], bendL: -30, handR: [386, 178, -56, 'open'], bendR: 40, mic: 0, blush: 1 },
  // The others' (js/crew.js, and the twins in js/gags.js).
  mixing: { tilt: 5, lift: 6, mouthW: 38, mouthH: 28, smile: 1, handL: [30, 330, 30, 'open'], bendL: -30, handR: [378, 104, 8, 'point'], bendR: 40, mic: 0 },
  slumped: { tilt: -7, lift: -10, eye: 0.34, lookY: 0.7, brow: -4, mouthW: 16, mouthH: 8, smile: -0.2, handL: [30, 330, 30, 'open'], bendL: -30, handR: [352, 322, -20, 'open'], bendR: 40, mic: 0 },
  crowing: { lift: 4, tilt: -6, eye: 1.2, pupil: 0.6, brow: 20, worry: 0.6, stride: 14, mic: 0 },
  sucking: { lift: -6, eye: 0.42, lookY: 0.5, brow: -4, mic: 0 },
  worried: { eye: 1.1, pupil: 0.7, lookX: -0.4, lookY: 0.2, brow: 12, worry: 1, mouthW: 30, mouthH: 17, smile: -0.8, tongue: 0, mic: 0 },
  five: { up: 24, stride: 22, glad: 1, brow: 14, mouthW: 47, mouthH: 40, smile: 1, handL: [30, 300, 20, 'open'], handR: [366, 128, 10, 'open'], mic: 0, blush: 1 },
};
