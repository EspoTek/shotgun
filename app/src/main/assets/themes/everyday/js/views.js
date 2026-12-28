// The pictures: the views there are to choose from, and how the nearest hill lies in each scene.
//
// A view has two ridges behind the nearest hill. `points` are [how far along, how high], both 0 to 1. With the sun on the left all of it is mirrored (css/view.css).

export const views = {
  country: {
    range: { points: [[0, .42], [.13, .95], [.3, .5], [.46, .74], [.66, .3], [.85, .6], [1, .4]] },
    hill: { points: [[0, .6], [.09, .85], [.26, .4], [.4, .7], [.58, .35], [.8, .7], [1, .45]] },
  },
  seaside: {
    range: { points: [[0, .2], [.1, .5], [.2, .7], [.32, .6], [.44, .2], [.6, .1], [1, .1]] },
    hill: { points: [[0, .42], [.25, .46], [.5, .4], [.75, .46], [1, .42]] },
  },
  mountains: {
    range: { sharp: true, snow: true, tall: 1.12, points: [[0, .34], [.13, .98], [.2, .72], [.27, .84], [.43, .3], [.56, .74], [.63, .56], [.7, .62], [.84, .24], [1, .5]] },
    hill: { points: [[0, .5], [.16, .85], [.38, .4], [.6, .7], [.8, .35], [1, .5]] },
  },
  town: {
    range: { sharp: true, points: [[0, .3], [.06, .3], [.061, .62], [.12, .62], [.121, .44], [.2, .44], [.201, .9], [.25, .9], [.251, .55], [.33, .55], [.331, .36], [.44, .36], [.441, .72], [.5, .72], [.501, .4], [.62, .4], [.621, .3], [1, .3]] },
    hill: { points: [[0, .4], [.3, .5], [.6, .36], [.8, .44], [1, .36]] },
  },
};

/** The car, from the middle of its foot. */
export const car = '<svg viewBox="0 0 48 24"><path class="beam" d="M46 11l58-12c5 9 5 21 0 29z"/><path class="paint" d="M2.5 18.5c-1-.3-1.5-1-1.5-2v-4c0-2 1-3.2 3-3.6l7-1.3 5-5.2c1-1 2.2-1.6 3.7-1.6h9.6c1.5 0 2.7.5 3.7 1.6l4.7 5.2 5.6 1.3c2 .5 3.2 1.8 3.2 3.8v3.8c0 1-.5 1.7-1.5 2z"/><path class="glass" d="M14 8l3.6-3.9c.5-.5 1-.7 1.7-.7h3.7v4.6zM25 8v-4.6h4c.7 0 1.3.2 1.8.7l3.6 3.9z"/><path class="lights" d="M44.5 10.6l2.2.6c.5.7.7 1.6.7 2.6h-2.9z"/><g class="wheels"><circle cx="12" cy="18.5" r="4.8"/><circle cx="36" cy="18.5" r="4.8"/></g><g class="hubs"><circle cx="12" cy="18.5" r="1.9"/><circle cx="36" cy="18.5" r="1.9"/></g></svg>';

/**
 * How the nearest hill lies in each scene, and where the car is on it. Each says what is going on without a word:
 * it has stopped where the land opens like an ear, it is climbing, it leaps over the top, it is stuck in a dip.
 * `ridge` is [how far along the screen, how high above the foot of the land, in parts of its height], always as many points, so that on the phone one can turn into another.
 * The car is `at` a place along the screen, `up` in the air by so many of its own pixels, and leans by `tilt` degrees more than the ground does.
 */
export const wide = {
  home: { ridge: [[0, .03], [.2, .042], [.38, .03], [.56, .04], [.76, .024], [.9, .026], [1, .036]] },
  listening: { ridge: [[0, .045], [.14, .092], [.3, .09], [.52, .025], [.76, -.005], [.92, .055], [1, .115]], car: { at: .25, lights: true } },
  working: { ridge: [[0, -.02], [.16, .0], [.3, .05], [.45, .125], [.6, .16], [.8, .135], [1, .1]], car: { at: .345, lights: true } },
  speaking: { ridge: [[0, .05], [.18, .06], [.36, .048], [.54, .04], [.72, .05], [.88, .06], [1, .05]], car: { at: .2 } },
  done: { ridge: [[0, .0], [.13, .075], [.25, .125], [.37, .075], [.54, .012], [.8, .0], [1, .03]], car: { at: .25, up: 9, tilt: -9 } },
  failed: { ridge: [[0, .15], [.1, .075], [.22, .008], [.34, .03], [.5, .115], [.72, .08], [1, .05]], car: { at: .2 } },
  alarm: { ridge: [[0, .06], [.18, .045], [.36, .02], [.5, .01], [.64, .02], [.82, .045], [1, .06]] },
  more: { ridge: [[0, .02], [.2, .03], [.38, .02], [.56, .025], [.76, .02], [.9, .024], [1, .03]] },
};
/** The same for an upright screen, where the sun is in the middle and the car beside it. */
export const upright = {
  ...wide,
  listening: { ridge: [[0, .05], [.12, .055], [.26, .035], [.5, -.012], [.74, .02], [.9, .06], [1, .08]], car: { at: .17, lights: true } },
  working: { ridge: [[0, -.005], [.1, .008], [.26, .04], [.42, .06], [.62, .062], [.82, .046], [1, .03]], car: { at: .185 } },
  speaking: { ridge: [[0, .02], [.18, .025], [.36, .018], [.54, .012], [.72, .02], [.88, .026], [1, .02]], car: { at: .18 } },
  done: { ridge: [[0, .02], [.09, .045], [.19, .06], [.32, .035], [.54, .0], [.8, .0], [1, .025]], car: { at: .19, up: 7, tilt: -9 } },
  failed: { ridge: [[0, .06], [.08, .025], [.2, -.012], [.34, .0], [.52, .045], [.74, .035], [1, .02]], car: { at: .185 } },
};
