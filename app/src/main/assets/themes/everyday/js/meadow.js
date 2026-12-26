// The flowers that come up along the bottom of the screen when something went well.

const flowers = {
  daisy: `<g transform="translate(0 -74)">${Array.from({ length: 9 }, (_, i) => `<ellipse class="petal" transform="rotate(${i * 40})" cy="-13" rx="5.6" ry="11"/>`).join('')}<circle class="heart" r="7.5"/></g>`,
  tulip: '<path class="petal" d="M-15-88q7 1 9 8q2-9 6-12q4 3 6 12q2-7 9-8c2 20-3 32-15 32s-17-12-15-32z"/>',
  wattle: `<g transform="translate(0 -72)">${[[0, -16], [-11, -9], [11, -9], [-13, 4], [13, 4], [0, -3], [-6, 12], [7, 12]].map(([x, y]) => `<circle class="petal" cx="${x}" cy="${y}" r="6.8"/>`).join('')}</g>`,
  poppy: '<g transform="translate(0 -72)"><path class="petal" d="M-20-6c-1-13 9-19 20-14c11-5 21 1 20 14c-1 12-10 17-20 15c-10 2-19-3-20-15z"/><circle class="seed" r="6"/></g>',
};
// [which, how far along, how tall, its crop]. Set out by hand, high at the sides and low in the middle.
const bed = [['tulip', 5, .92, 2], ['daisy', 13.5, 1.12, 0], ['poppy', 23, .84, 4], ['wattle', 33, .68, 0], ['daisy', 44, .6, 1], ['tulip', 56, .6, 4], ['poppy', 67, .7, 2], ['wattle', 77, .86, 0], ['daisy', 87, 1.04, 4], ['tulip', 95.5, .9, 1]];

document.getElementById('meadow').innerHTML = bed.map(([name, along, tall, crop], i) => {
  const lean = [-3, 4, -1, 2][i % 4];
  return `<svg viewBox="-24 -100 48 100" style="left:${along}%;--tall:${tall};--crop:var(--crop-${crop});rotate:${lean}deg"><path class="stem" d="M0 2Q${lean} -30 0-66"/><path class="blade" d="M0-6Q-14-14-17-34Q-3-28 0-6zM0-14Q12-20 16-38Q3-34 0-14z"/>${flowers[name]}</svg>`;
}).join('');
