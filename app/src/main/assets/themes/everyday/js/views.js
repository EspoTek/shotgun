// The pictures: the views there are to choose from, the small things that stand in them, and how the nearest hill lies in each scene.
//
// A view has two ridges behind the nearest hill. `points` are [how far along, how high], both 0 to 1. `things` stand on the second one:
// [name, how far along the screen, how big]. They are set out twice, for a wide screen and for an upright one, on the side the sun isn't, so that nothing
// tall stands before its word. With the sun on the left all of it is mirrored (css/view.css).
// A thing is drawn from the middle of its foot at 0,0 upwards, in pixels of a screen 480 high. Its colours are classes in view.css.

export const views = {
  country: {
    range: { points: [[0, .42], [.13, .95], [.3, .5], [.46, .74], [.66, .3], [.85, .6], [1, .4]] },
    hill: { points: [[0, .6], [.09, .85], [.26, .4], [.4, .7], [.58, .35], [.8, .7], [1, .45]] },
    wide: [['gum', .055, 1.1], ['gum', .115, .75], ['poplar', .325, .85], ['poplar', .35, 1.05], ['house', .4, 1.05]],
    upright: [['gum', .07, 1], ['house', .25, .85]],
  },
  seaside: {
    range: { points: [[0, .2], [.1, .5], [.2, .7], [.32, .6], [.44, .2], [.6, .1], [1, .1]] },
    hill: { points: [[0, .42], [.25, .46], [.5, .4], [.75, .46], [1, .42]] },
    wide: [['lighthouse', .17, .95], ['boat', .43, 1.1]],
    upright: [['lighthouse', .12, .9]],
  },
  mountains: {
    range: { sharp: true, snow: true, tall: 1.12, points: [[0, .34], [.13, .98], [.2, .72], [.27, .84], [.43, .3], [.56, .74], [.63, .56], [.7, .62], [.84, .24], [1, .5]] },
    hill: { points: [[0, .5], [.16, .85], [.38, .4], [.6, .7], [.8, .35], [1, .5]] },
    wide: [['pine', .04, .9], ['pine', .075, 1.25], ['pine', .115, .8], ['pine', .34, 1.05], ['cabin', .4, 1.05]],
    upright: [['pine', .05, 1], ['cabin', .23, .85]],
  },
  town: {
    range: { sharp: true, points: [[0, .3], [.06, .3], [.061, .62], [.12, .62], [.121, .44], [.2, .44], [.201, .9], [.25, .9], [.251, .55], [.33, .55], [.331, .36], [.44, .36], [.441, .72], [.5, .72], [.501, .4], [.62, .4], [.621, .3], [1, .3]] },
    hill: { points: [[0, .4], [.3, .5], [.6, .36], [.8, .44], [1, .36]] },
    wide: [['terrace', .06, 1], ['shop', .155, 1], ['church', .33, .95], ['terrace', .425, 1]],
    upright: [['terrace', .1, .9], ['round', .24, 1]],
  },
};

/** [width, height, drawing] */
export const things = {
  gum: [44, 52, '<path class="trunk" d="M-2 0l1-26h3l1 26z"/><path class="leaf" d="M-13-19c-7 0-10-7-6-12-2-7 6-13 12-10 4-7 16-6 18 2 8 0 11 9 6 14-2 6-10 8-14 5-5 4-12 4-16 1z"/><path class="leaf lit" d="M-6-30c-2-5 4-9 9-7 3-3 9-1 9 3-5 0-6 3-9 3-3 3-7 3-9 1z"/>'],
  round: [30, 40, '<path class="trunk" d="M-1.5 0h3v-16h-3z"/><circle class="leaf" cy="-23" r="13"/>'],
  poplar: [18, 52, '<path class="trunk" d="M-1 0v-10h2.5v10z"/><path class="leaf" d="M.2-5c-10 0-9-28 0-45 9 17 10 45 0 45z"/>'],
  pine: [30, 50, '<path class="trunk" d="M-1.5 0v-8h3v8z"/><path class="leaf" d="M0-48l8 16h-4l7 13h-4l7 13h-28l7-13h-4l7-13h-4z"/>'],
  house: [50, 40, '<path class="wall" d="M-19 0v-17h38v17z"/><path class="roof" d="M-24-16l9-13h30l9 13z"/><path class="roof" d="M8-26v-9h5v9z"/><path class="pane" d="M-13-4v-8h8v8zM6-4v-8h8v8z"/><path class="roof" d="M-2.5 0v-12h6v12z"/>'],
  cabin: [46, 42, '<path class="wall" d="M-16 0v-15h32v15z"/><path class="roof" d="M-22-12l22-22 22 22h-6l-16-15-16 15z"/><path class="wall" d="M-14-14l14-14 14 14z"/><path class="pane" d="M-10-3v-8h8v8z"/><path class="roof" d="M4 0v-11h6v11z"/>'],
  lighthouse: [220, 74, '<path class="beam" d="M4-51l76-12v23zM-4-51l-76-12v23z"/><path class="wall" d="M-8 0l3-44h10l3 44z"/><path class="stripe" d="M-7.3-10l.7-10h13.2l.7 10zM-6-28l.7-9h10.6l.7 9z"/><path class="lamp" d="M-4-45v-10h8v10z"/><path class="stripe" d="M-6-54l6-8 6 8zM-7-44h14v-2.5h-14z"/>'],
  boat: [40, 44, '<path class="sail" d="M-1-9v-30c-10 8-15 20-16 30zM2-9v-26c7 8 11 17 12 26z"/><path class="stripe" d="M-19-7h36c-2 6-5 9-9 9h-19c-4 0-7-4-8-9z"/>'],
  terrace: [64, 58, '<path class="crop0" d="M-30 0v-32h20v32z"/><path class="crop2" d="M-10 0v-38h20v38z"/><path class="crop3" d="M10 0v-30h20v30z"/><path class="roof" d="M-32-32l12-12 12 12zM-12-38l12-12 12 12zM8-30l12-12 12 12z"/><path class="pane" d="M-24-13v-10h7v10zM-4-17v-11h8v11zM17-12v-9h7v9z"/>'],
  shop: [56, 52, '<path class="crop4" d="M-24 0v-40h48v40z"/><path class="roof" d="M-26-40h52v-4h-52z"/><path class="stripe" d="M-24-16h48v-5h-48z"/><path class="pane" d="M-19-27v-8h9v8zM-4.5-27v-8h9v8zM10-27v-8h9v8zM-19-2v-11h22v11z"/>'],
  church: [54, 88, '<path class="wall" d="M-6 0v-26h28v26zM-20 0v-46h16v46z"/><path class="roof" d="M-22-46l10-34 10 34zM-6-26l14-13 14 13z"/><path class="pane" d="M-15-26v-10q3-5 6 0v10zM3-6v-11q3-4 6 0v11z"/>'],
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
