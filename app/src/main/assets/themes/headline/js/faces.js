// The letters to choose from, and how loud they can be.
//
// narrow, wide   how far they go, in percent (css/type.css says the same)
// ideal          the width at which they look best: lines are broken so as to come close to it
// legible        how narrow small words may get
// cap            how tall a capital is, in ems
// weights        from the quietest to the loudest
export const FACES = {
  elastic: { family: 'Headline Elastic', narrow: 50,   wide: 150, ideal: 78, legible: 63, cap: .675, weights: [250, 420, 580, 740, 900] },
  plain:   { family: 'Headline Plain', narrow: 62.5, wide: 125, ideal: 80, legible: 66, cap: .686, weights: [250, 420, 580, 740, 900] },
  wood:    { family: 'Headline Wood', narrow: 50,   wide: 200, ideal: 70, legible: 62, cap: .7,   weights: [200, 380, 560, 740, 900] },
  serif:   { family: 'Headline Serif', narrow: 50,   wide: 150, ideal: 80, legible: 62, cap: .71,  weights: [250, 400, 550, 720, 900] },
};

/**
 * The letters as the owner has them set. `weight` is how heavy they are, and `lightest` how light they may get to become narrow
 * enough for a tall space.
 */
export function face({ face: name, loud }) {
  const chosen = FACES[name];
  const weight = chosen.weights[loud - 1];
  return { ...chosen, weight, lightest: Math.max(200, weight * .5), gap: [.16, .14, .12, .1, .085][loud - 1] };
}

/** The same letters for small words: the heaviest would run together, and the lightest fade away. */
export const small = letters => ({ ...letters, weight: Math.min(640, Math.max(480, letters.weight)), lightest: 480 });
/** The same letters, but never thin: for a word that has to be found at a glance. */
export const firm = letters => ({ ...letters, weight: Math.max(500, letters.weight), lightest: 480 });
