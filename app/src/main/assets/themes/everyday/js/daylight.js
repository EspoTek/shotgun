// The colours of the view: they change through the day, once an hour, and the crops with the season.
// Every colour the theme uses starts here.

/** How a moment of the day is painted. `sun` turns the owner's colour for it: lighter, more vivid, and round the colour wheel. */
const moments = {
  sunrise:   { sky: '#ffc3b0', band: '#ffe3a3', range: '#a99fca', hill: '#7196a8', near: '#2a4a66', ink: '#30213f', cloud: '#fff1e6', car: '#fff6e6', sun: [-0.10, 1.15, -24], low: 1 },
  morning:   { sky: '#c4e8f4', band: '#e6f3dc', range: '#86b3c9', hill: '#7cb084', near: '#1c5558', ink: '#10303c', cloud: '#ffffff', car: '#f04e36', sun: [0, 1, 0], low: .3 },
  midday:    { sky: '#79bfe6', band: '#bfe4ef', range: '#5f97c4', hill: '#6fa768', near: '#1b5650', ink: '#0b2a3d', cloud: '#ffffff', car: '#f04e36', sun: [.06, 1.05, 16], low: 0 },
  afternoon: { sky: '#a5d2dd', band: '#fbe2a4', range: '#8c9fbb', hill: '#93a45a', near: '#2f4f42', ink: '#1c2c38', cloud: '#fffaf0', car: '#f04e36', sun: [-.02, 1.05, -6], low: .35 },
  sunset:    { sky: '#fba48d', band: '#ffd07a', range: '#b8708f', hill: '#7c476f', near: '#3b2751', ink: '#341330', cloud: '#ffe0cf', car: '#fff1dc', sun: [-.15, 1.3, -40], low: 1 },
};
const darkMoments = {
  dusk:      { sky: '#3a4180', band: '#7e5078', range: '#5b4a86', hill: '#33407c', near: '#1f2a58', ink: '#fbeee6', cloud: '#5a5c94', car: '#ffe9cf', sun: [-.03, .95, -22], low: 1 },
  night:     { sky: '#1b3260', band: '#1f3c62', range: '#2a4f7c', hill: '#1c5a63', near: '#10323f', ink: '#eff2ea', cloud: '#3b5680', car: '#ffe9cf', sun: [.02, .6, 0], low: .2 },
};

/** Where each moment falls: 0 is sunrise and 1 is sunset. After dark, 0 is the sunset, or the sunrise to come, and 1 is an hour and a half away from it. */
const day = [[0, moments.sunrise], [.18, moments.morning], [.5, moments.midday], [.8, moments.afternoon], [1, moments.sunset]];
const night = [[0, darkMoments.dusk], [1, darkMoments.night]];

/** What grows in each season: five crops for the fields, by day and after dark, then the trees. `up` and `down` are the sun's hours. */
const seasons = {
  spring: { up: 6.4, down: 18.6, crops: ['#f6dc58', '#a6d174', '#f4b0b7', '#86c7a6', '#c4b6e4'], dark: ['#8d6a12', '#2f7a48', '#9c3f63', '#17706f', '#6349a8'], tree: '#f0a3ad' },
  summer: { up: 5.9, down: 20.4, crops: ['#f6cd58', '#a5c67c', '#f2a672', '#7fbfaa', '#bfaadf'], dark: ['#94690c', '#1f7558', '#a3472f', '#1f69a0', '#7a489a'], tree: '#2f7a5c' },
  autumn: { up: 6.9, down: 18.2, crops: ['#eeb14a', '#bcb862', '#dd8c55', '#8fb39c', '#dc9a98'], dark: ['#9a6209', '#55701f', '#a14220', '#1f6d66', '#8b3f62'], tree: '#d5682f' },
  winter: { up: 7.3, down: 17.2, crops: ['#dfd49c', '#a5cbc1', '#a5bfda', '#c6d3a2', '#d9b8b8'], dark: ['#80691f', '#1c6d70', '#345fa3', '#48743c', '#8a4a78'], tree: '#5f8f87' },
};

// Known by the clock's time zone: the app doesn't say where it is.
const SOUTH = /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Apia|Noumea)|^Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane)|^America\/(Argentina|Buenos_Aires|Santiago|Montevideo|Asuncion|Sao_Paulo|La_Paz|Lima)|^Indian\/(Mauritius|Reunion|Antananarivo)/;
export const isSouth = SOUTH.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
const season = now => ['summer', 'autumn', 'winter', 'spring'][Math.floor(((now.getMonth() + 1) % 12 + (isSouth ? 0 : 6)) % 12 / 3)];

/** An hour leans to the nearer of its two moments: halfway from a blue sky to a red one is grey. */
const lean = t => t * t * (3 - 2 * t);

/** The two moments that `at` lies between, and how much there is of the second. */
const between = (line, at) => {
  const i = Math.max(1, line.findIndex(([when]) => when >= at));
  const [[from, a], [to, b]] = [line[i - 1], line[i]];
  return [a, b, lean(lean(Math.min(1, Math.max(0, (at - from) / (to - from)))))];
};

const chosen = (hour, dark, now, { up, down }) => {
  if (hour !== 'auto') { const one = moments[hour] || darkMoments[hour]; return [one, one, 0]; }
  const time = now.getHours() + .5;     // the whole of an hour has one light, so that nothing changes while somebody looks
  if (!dark) return between(day, Math.min(1, Math.max(0, (time - up) / (down - up))));
  return between(night, Math.min(1, Math.min(Math.abs(time - down), Math.abs(time - up)) / 1.5));
};

const root = document.documentElement;

/** Whether it is dark: as the car says, unless the owner has settled on an hour. */
const isDark = ({ night, theme: { knobs: { hour } } }) => (hour === 'auto' ? night : hour in darkMoments);

export function paint(state) {
  const { knobs } = state.theme;
  const now = new Date();
  const crops = seasons[season(now)];
  const dark = isDark(state);
  const [a, b, t] = chosen(knobs.hour, dark, now, crops);
  const set = (name, value) => root.style.setProperty(`--${name}`, value);
  const mix = (one, two) => `color-mix(in oklab, ${one}, ${two} ${(t * 100).toFixed(1)}%)`;

  for (const name of ['sky', 'band', 'range', 'hill', 'near', 'ink', 'cloud', 'car']) set(name, mix(a[name], b[name]));
  const [light, vivid, turn] = a.sun.map((v, i) => v + (b.sun[i] - v) * t);
  // Only warm colours redden towards evening: a blue sun stays blue. A white one stays white, and none is lost in the dark.
  const warm = 'max(0, cos((h - 70) * 1deg))';
  set('sun', `oklch(from ${knobs.sun} max(${dark ? .64 : .4}, l + ${light} * min(1, c * 9)) calc(c * ${vivid}) calc(h + ${turn} * ${warm}))`);
  set('low', a.low + (b.low - a.low) * t);
  // Crops take a little of the light they stand in.
  crops[dark ? 'dark' : 'crops'].forEach((crop, i) => set(`crop-${i}`, `color-mix(in oklab, ${crop}, var(--${dark ? 'near' : 'band'}) 12%)`));
  set('tree', dark ? `oklch(from ${crops.tree} .34 calc(c * .5) h)` : `color-mix(in oklab, ${crops.tree}, var(--hill) 18%)`);
  root.dataset.light = dark ? 'dark' : 'light';
}
