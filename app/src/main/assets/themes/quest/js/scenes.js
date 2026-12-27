// The pictures: one for each phase, put together from the land (js/worlds.js), the cast and the props. Each is drawn once, whole, and stays as it is.
// `room` is the part of the sheet that no box covers: { x, y, w, h }. Everything is placed by it, so that a scene suits every screen.
// At home something hangs over it: `under` is where that ends, and `lists` is the small board that hangs a little lower. While a command goes on, `corner` is the button at its top left. What a scene returns is where those stand who say something: [x, head, feet].
import { chance, Pen } from './paint.js';
import { figure, HEROES } from './cast.js';
import { alarm, fire, gate, lute, pad, puffs, trumpet, wagon } from './props.js';
import { ITEMS } from './items.js';
import { glow, land } from './worlds.js';

const thing = item => ITEMS[item] || ITEMS.star;
/** How far the hat, the plume or the ears are above the ground. */
const tall = hero => (hero === 'wizard' ? 72 : 61);
const others = hero => HEROES.filter(h => h !== hero);
const spark = (p, x, y, r, ink = '*') => { for (let i = -r; i <= r; i++) { p.dot(x + i, y, ink); p.dot(x, y + i, ink); } const s = r >> 1; for (let i = -s; i <= s; i++) { p.dot(x + i, y + i, ink); p.dot(x + i, y - i, ink); } };
const NOTES = { small: ['..##', '..#.', '..#.', '###.', '##..'], large: ['...##.', '...###', '...#.#', '...#..', '...#..', '.###..', '####..', '.##...'] };
const note = (p, x, y, size, ink = 'y') => p.part(() => p.rows(NOTES[size < 0.8 ? 'small' : 'large'].map(row => row.replaceAll('#', ink)), x, y));

/** What holds up a sign: `post` is the board's place. */
const posts = (p, post, floor) => { for (const x of [post.x + 14, post.x + post.w - 20]) p.part(() => p.rect(x, post.y + post.h - 2, 6, floor - 24 - post.y - post.h, 'mnN')); };
const asleep = (p, x, y, size) => { for (const [a, b, big] of [[20, -42, false], [28, -52, true]]) p.part(() => p.rows(big ? ['wwwww', '...w.', '..w..', '.w...', 'wwwww'] : ['wwww', '..w.', '.w..', 'wwww'], x + a * size, y + b * size)); };

/** The party on its way, under a sign if `post` is one. There can be very little room for it, and then the wagon is far off, but whole. */
const travelling = (p, { room, under, hero, world, night, post, media, lists }) => {
  const floor = room.y + room.h, free = floor - under, size = Math.max(0.34, Math.min(1.1, (free - 6) / 67, room.w / 170)), x = Math.min(room.x + room.w * 0.52, lists ? lists.x - 68 * size : p.w), y = floor - 7;
  land(p, world, { horizon: Math.round(floor - Math.min(44, 26 + free * 0.3)), floor, way: floor - 24, deep: 20, night, to: free > 60 ? p.w : 0 });
  if (post) posts(p, post, floor);
  puffs(p, [[-76, -6, 0.9], [-92, -13, 0.7], [-105, -5, 0.5]].map(([a, b, r]) => [x + a * size, y + b * size, r * size]), 'wwc', 'm');
  wagon(p, x, y, { party: [hero, null, ...others(hero).slice(1)], night, size, phones: Boolean(media && media.playing) });
  return {};
};

/** The bard, who sings as long as the song plays, and sleeps when it doesn't. */
const bard = (p, x, y, size, playing, narrow) => {
  const about = { size, flip: true };
  if (!playing) { figure(p, 'fox', x, y, { ...about, sit: true, eyes: 'shut', mouth: 'small' }); asleep(p, x - 46 * size, y, size); return; }
  figure(p, 'fox', x, y, { ...about, pose: 'lute', eyes: 'happy', mouth: 'open' }, b => lute(p, b.X(3), b.Y(-15), size, true));
  note(p, x - 32 * size, y - 46 * size, size);
  note(p, x - 43 * size, y - 58 * size, size, 'u');
  if (!narrow) note(p, x + 23 * size, y - 56 * size, size, 'i');
};

/**
 * Nothing is asked. The party has made camp beside the road: the wagon, the hero, a fire, and the bard when there is a song.
 * With directions to follow, or without room for a camp, they are on their way.
 */
const idle = (p, how) => {
  const { room, under, hero, world, night, media, post, lists } = how, floor = room.y + room.h, free = floor - under, narrow = room.w < 250;
  // The wagon with its luggage is 66 high and stands a little back, so it takes 73. How wide they all are depends on who is there.
  const size = Math.min(1.36, free / 73, room.w / (narrow ? media ? 206 : 172 : media ? 286 : 250));
  if (post || size < (narrow ? 0.5 : 0.6)) return travelling(p, how);

  // From left to right. In a narrow picture there is only the front of the wagon, and no fire.
  const left = room.x, right = room.x + room.w, parked = left + (narrow ? media ? 40 : 60 : 76) * size, stands = parked + (narrow ? 86 : 94) * size, sings = right - (narrow ? 22 : 40) * size;
  const burns = narrow || world === 'city' ? null : media ? stands + (sings - stands) * 0.52 : sings + 8 * size, low = Boolean(media && !media.playing);
  const horizon = Math.round(floor - 30 - 19 * size), heads = floor - 72 * size;
  land(p, world, {
    horizon, floor, night, way: horizon + 9, deep: Math.max(12, Math.round(13 * size)), clouds: under + 12, house: narrow || horizon - 18 < under ? null : media ? stands + (sings - stands) * 0.62 : stands + 34 * size,
    light: heads - under > 24 ? [Math.round(left + room.w * (lists && (narrow || !media) ? 0.36 : narrow ? 0.72 : 0.8)), Math.round(Math.max(under + 17, heads - 34))] : null,
  });
  if (burns && night) glow(p, burns, floor - 5, (low ? 40 : 78) * size, (low ? 9 : 19) * size);
  wagon(p, parked, floor - 7, { party: others(hero), night, size });
  if (burns) fire(p, burns, floor - 3, size * 0.9, low);
  figure(p, hero, stands, floor - 3, { pose: 'proud', size, phones: Boolean(media && media.playing) });
  if (media) bard(p, sings, floor - 3, size, media.playing, narrow);
  return { hero: [stands + 6 * size, floor - 62 * size, floor - 1], bard: media && media.playing ? [sings - 6 * size, floor - 60 * size, floor - 1] : null };
};

/** What you say, coming in from `x`, `y`. When the answers take the whole screen, there is only that. */
const waves = (p, { x = p.w + 20, y = p.h * 0.4 }) => {
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
    const ring = Math.hypot(i - x, (j - y) * 1.15) / 26;
    p.dot(i, j, '4321'[Math.min(3, Math.floor(ring * 0.42 + (Math.floor(ring) % 2) * 0.55))]);
  }
};

/** All ears: the hero, close by, with a trumpet to hear with. */
const listening = (p, { room, hero, corner }) => {
  const floor = room.y + room.h, right = corner.x + corner.w, most = Math.min(2.1, room.h / 72, room.w / 118);
  // Under the button in the corner, or right of it: where they can be the largest.
  const under = Math.min(most, (floor - corner.y - corner.h) / (tall(hero) - 14)), beside = Math.min(most, (room.x + room.w - right) / 100), size = Math.max(under, beside);
  const x = under < beside ? right + 27 * size : room.x + 32 * size, y = floor + 14 * size;
  waves(p, { x: Math.min(room.x + room.w + 20, x + 202 * size), y: y - 44 * size });
  // It goes to the ear, so the hero looks the other way.
  figure(p, hero, x, y, { size, flip: true, pose: 'ear', eyes: 'wide', mouth: 'small' }, b => trumpet(p, b.X(-13), b.Y(-38), size * 0.92));
};

/** Under way: the wagon at full tilt, with what it is after on its roof, dust behind it, and somebody up there who likes that. */
const working = (p, { room, hero, world, night, item }) => {
  const floor = room.y + room.h, size = Math.min(1.45, room.h / 97, room.w / 150), x = room.x + room.w * 0.54, horizon = Math.round(floor - 40 * size);
  land(p, world, { horizon, floor, way: floor - 24, deep: 20, low: [Math.round(x + 34 * size), horizon - 6, 50 * size] });
  for (const [y, from, long] of [[-62, 0.1, 40], [-49, 0.42, 34], [-36, 0, 52], [-24, 0.5, 26]]) p.rect(from * (x - 70 * size), floor + y * size, long * size, 2, 'Z');
  // Nobody likes it up there more than a dog. Whoever has the tallest hat doesn't.
  const up = hero === 'dog' ? 'badger' : 'dog', rest = others(hero).filter(who => who !== up);
  figure(p, up, x - 30 * size, floor - 57 * size, { size: size * 0.78, sit: true, pose: 'cheer', eyes: 'happy', mouth: 'open' });
  wagon(p, x, floor - 9, { size, party: [hero, null, ...rest], mouth: 'open', night, item: item && thing(item) });
  puffs(p, [[-78, -11, 1.15], [-93, -19, 0.9], [-104, -9, 0.75], [-117, -17, 0.5]].map(([a, b, s]) => [x + a * size, floor + b * size * 0.8, s * size]), 'wwwc', 'm');
};

/** Somebody wants to know something: a troll keeps the road, and the bar stays down until he has an answer. Without a question it is up, and he only tells. */
const speaking = (p, { room, hero, world, night, asked, item, corner }) => {
  const floor = room.y + room.h, size = Math.min(1.5, room.h / 97, room.w / 150), hut = Math.round(room.x + room.w - 46 * size);
  land(p, world, { horizon: Math.round(floor - 46), floor, way: floor - 27, deep: 22, night, to: room.x + room.w });
  // The hero stands behind the bar, as one does.
  const left = floor - tall(hero) * size < corner.y + corner.h ? corner.x + corner.w : room.x, waits = Math.min(hut - 66 * size, Math.max(left + 20 * size, hut - 104 * size));
  const him = () => figure(p, hero, waits, floor - (asked ? 11 : 4), { size: size * 0.95, pose: asked ? 'stand' : 'proud', mouth: asked ? 'small' : 'smile' }, !asked && item === 'note' ? b => { pad(b, 17, -17); b.part(() => b.oval(13, -18, 3.2, 2.6, 'ad')); } : null);
  if (asked) him();
  gate(p, hut, floor - 9, { size, down: asked, reach: Math.min(hut - 40 * size - room.x + 4, 100 * size), flip: true, item: item && thing(item) });
  if (!asked) him();
  return { troll: [hut - 2 * size, room.y, floor - 8] };
};

/** Done: the hero has the thing, and the party is beside itself. */
const done = (p, { room, hero, item }) => {
  // It is held up high: over a tall hat, that is higher.
  const high = hero === 'wizard' ? 94 : 80, floor = room.y + room.h, size = Math.min(1.4, room.h / (high + 26), room.w / 140);
  const x = Math.round(room.x + room.w / 2), y = floor - 6, top = y - high * size;
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
    p.dot(i, j, '12'[Math.floor(Math.atan2(j - top, i - x) / Math.PI * 12 + 24.5) % 2]);
  }
  p.part(() => { p.oval(x, top, 22 * size, 22 * size, '*'); p.oval(x, top, 22 * size - 2, 22 * size - 2, '4'); }, 'Y');
  p.oval(x, floor + 22, room.w * 0.62, 38, '3');
  const crowd = others(hero), wide = Math.min(room.w / 2 - 22 * size, 118);
  const near = room.w > 230 ? wide * 0.52 : wide * 0.92;
  if (room.w > 150) { figure(p, crowd[0], x - near, y - 8, { size: size * 0.8, pose: 'cheer', eyes: 'happy', mouth: 'open' }); figure(p, crowd[1], x + near, y - 8, { size: size * 0.8, pose: 'cheer', eyes: 'happy', mouth: 'open', flip: true }); }
  if (room.w > 230) { figure(p, crowd[2], x - wide, y - 1, { size: size * 0.86, pose: 'wave', eyes: 'happy', mouth: 'open' }); figure(p, 'fox', x + wide, y - 1, { size: size * 0.86, pose: 'wave', eyes: 'happy', mouth: 'open', flip: true }); }
  figure(p, hero, x, y, { size, pose: 'hold', eyes: 'happy', mouth: 'open' });
  if (item === 'note') pad(new Pen(p, x, top + 15 * size, size * 1.3), 0, 0, true); else p.light(() => p.rows(thing(item), x - 12, top - 12));
  for (const [a, b, r] of [[-29, -8, 4], [29, -13, 3], [-31, 12, 2], [30, 10, 4]]) p.part(() => spark(p, Math.round(x + a * size), Math.round(top + b * size), r), 'Y');
};

/** It went wrong: rain (or snow, where it snows), a flat tyre, steam, and a hero who sits down for a moment. */
const failed = (p, { room, hero, world, night }) => {
  const floor = room.y + room.h, size = Math.min(1.3, room.h / 96, room.w / 192);
  land(p, world, { horizon: Math.round(floor - 44), floor, way: floor - 26, deep: 22 });
  for (let i = 0; i < 5; i++) { const x = room.x + (i + 0.4) * p.w / 4.6; for (const [a, b, r] of [[0, 0, 22], [20, 3, 17], [-20, 4, 15]]) p.oval(x + a, room.y - 6 + b + (i % 2) * 5, r, r * 0.62, '11'); }
  const x = room.x + 66 * size;
  wagon(p, x, floor - 9, { size, party: others(hero), eyes: 'shut', mouth: 'sad', flat: true, hood: true });
  puffs(p, [[52, -56, 1.05], [61, -70, 0.8], [55, -83, 0.55]].map(([a, b, s]) => [x + a * size, floor + b * size, s * size]), 'wwwa', 'd');
  const sits = x + 98 * size;
  figure(p, hero, sits, floor - 3, { size, sit: true, eyes: 'dizzy', mouth: 'sad' });
  if (world === 'snow') for (let i = 0; i < p.w * p.h / 300; i++) { const deep = i % 3 ? 1 : 2; p.rect(chance(i, 41) * p.w, chance(i, 42) * floor, deep, deep, 'w'); }
  else for (let i = 0; i < p.w * p.h / 260; i++) { const a = Math.floor(chance(i, 41) * p.w), b = Math.floor(chance(i, 42) * floor); for (let j = 0; j < 5; j++) p.dot(a - (j >> 1), b + j, j ? 'u' : 'a'); }
  // Stars go round the head of whoever sat down that hard.
  for (const [a, b] of [[-19, -47], [-8, -56], [8, -57], [20, -49]]) p.light(() => p.part(() => p.rows(['..y..', '.yyy.', 'yyyyy', '.yyy.', '.y.y.'], sits + a * size - 2, floor + b * size - 2)));
};

/** Something rings: it appears, as things do. */
const ringing = (p, { room }) => {
  const floor = room.y + room.h, size = Math.min(1.7, room.h / 110, room.w / 112), x = room.x + room.w * 0.5, y = floor - 8, my = y - 40 * size;
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
    const turn = (Math.atan2(j - my, i - x) / Math.PI * 9 + 18) % 1, far = Math.hypot(i - x, j - my) / 62;
    p.dot(i, j, '4321'[Math.min(3, Math.floor(far + (Math.abs(turn - 0.5) < 0.25 ? 0 : 1)))]);
  }
  p.oval(x, floor + 8, 74 * size, 17 * size, '1');
  alarm(p, x, y, size);
  for (const side of [-1, 1]) for (const r of [12, 20, 28]) for (let a = -0.7; a < 0.7; a += 0.02) p.rect(x + side * (30 + r * Math.cos(a)) * size, y + (-84 + r * Math.sin(a) - r * 0.4) * size, 2, 2, '*');
};

/** The quest log lies on the table of an inn. */
const page = p => {
  for (let y = 0, row = 0; y < p.h; y += 22, row++) {
    p.rect(0, y, p.w, 22, '<'); p.rect(0, y, p.w, 1, '>'); p.rect(0, y + 21, p.w, 1, '|');
    for (let x = Math.floor(chance(row, 51) * 90); x < p.w; x += 96 + Math.floor(chance(row, x) * 40)) { p.rect(x, y, 1, 22, '|'); p.rect(x + 1, y, 1, 21, '>'); for (const at of [5, 16]) p.dot(x + 4, y + at, '|'); }
    for (let i = 0; i < p.w / 40; i++) p.rect(chance(row, i + 60) * p.w, y + 4 + chance(i, row + 70) * 14, 8 + chance(i, row + 80) * 18, 1, ';');
  }
};

export const SCENES = { idle, waves, listening, working, speaking, done, failed, ringing, page };
