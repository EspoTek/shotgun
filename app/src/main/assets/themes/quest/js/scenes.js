// The pictures: one for each phase, with one figure in it. Each is drawn once, whole, and stays as it is.
// `room` is the part of the sheet that is left for it: { x, y, w, h }. Everything is placed by it, so that a scene suits every screen.
// `corner` is the button at its top left, if there is one. What a scene returns is where the mouth is of who says something: [x, y].
import { Pen } from './paint.js';
import { figure } from './cast.js';
import { alarm, gate, pad, trumpet, wagon } from './props.js';
import { ITEMS } from './items.js';
import { land } from './worlds.js';

/** How far the hat, the plume or the ears are above the ground. */
const tall = hero => (hero === 'wizard' ? 72 : 63);
/** How large somebody can be who is this wide and high, and where the middle of them is. That is under the button in the corner or right of it: where they can be the largest. */
const space = ({ room, corner }, wide, high, most) => {
  const floor = room.y + room.h, middle = room.x + room.w / 2, left = corner ? corner.x + corner.w : room.x, low = corner ? corner.y + corner.h : room.y;
  const under = Math.min(most, (floor - low) / high, room.w / wide), beside = Math.min(most, room.h / high, (room.x + room.w - left) / wide);
  return { floor, size: Math.max(under, beside), x: Math.round(under >= beside ? middle : Math.max(middle, left + wide / 2 * beside)) };
};

/** The hero by the road, with what they wear and hold: headphones, a note or a message. */
const standing = (p, how) => {
  const { hero, world, night, phones, holds } = how, { size, x, floor } = space(how, 54, tall(hero) + 4, 2.4), horizon = Math.round(floor - 26 - 16 * size), y = floor - 4;
  land(p, world, { horizon, night, way: horizon + 9, deep: Math.round(9 + 7 * size) });
  const held = { note: b => pad(b, 17, -17), message: b => b.paper.light(() => b.rows(ITEMS.message, 18, -20)) }[holds];
  figure(p, hero, x, y, { pose: 'proud', size, phones }, held && (b => { held(b); b.part(() => b.oval(12, -17, 3.2, 2.6, hero === 'knight' ? 'ad' : 'sS')); }));
  return [x + 12 * size, y - 32 * size];
};

/** Nothing is asked. When something is wrong, that has the hero's place, and there is only the land. */
const idle = (p, how) => {
  if (!how.alone) return standing(p, how);
  const floor = how.room.y + how.room.h;
  land(p, how.world, { horizon: floor - 50, night: how.night, way: floor - 41, deep: 20 });
  return null;
};

/** What you say, coming in from `x`, `y`. When the answers take the whole screen, there is only that. */
const waves = (p, { x = p.w + 20, y = p.h * 0.4 }) => {
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) p.dot(i, j, '32'[Math.floor(Math.hypot(i - x, j - y) / 38) % 2]);
};

/** All ears: the hero, close by, with a trumpet to hear with. */
const listening = (p, { room, hero, corner }) => {
  const floor = room.y + room.h, right = corner.x + corner.w, most = Math.min(2.1, room.h / 72, room.w / 118);
  if (most < 0.6) return waves(p, {}); // Six answers leave a hero no room.
  const under = Math.min(most, (floor - corner.y - corner.h) / (tall(hero) - 14)), beside = Math.min(most, (room.x + room.w - right) / 100), size = Math.max(under, beside);
  const x = under < beside ? right + 27 * size : room.x + 32 * size, y = floor + 14 * size;
  waves(p, { x: x + 88 * size, y: y - 44 * size });
  // It goes to the ear, so the hero looks the other way.
  figure(p, hero, x, y, { size, flip: true, pose: 'ear', eyes: 'wide', mouth: 'small' }, b => trumpet(p, b.X(-13), b.Y(-38), size * 0.92));
};

/** Under way: the hero at the wheel of the wagon, and a sun that goes down. */
const working = (p, how) => {
  const { hero, world, night } = how, { size, x, floor } = space(how, 138, 74, 1.7), horizon = Math.round(floor - 38 * size);
  land(p, world, { horizon, way: floor - 24, deep: 20, low: [Math.round(x + 34 * size), horizon - 6, 50 * size] });
  wagon(p, x, floor - 9, { size, driver: hero, night });
};

/** Somebody wants to know something: a troll keeps the road, and the bar stays down until he has an answer. */
const asking = (p, how) => {
  const { world, night, room } = how, { size, x, floor } = space(how, 90, 99, 1.5), hut = Math.round(Math.min(room.x + room.w - 46 * size, x + 24 * size));
  land(p, world, { horizon: Math.round(floor - 46), way: floor - 27, deep: 22, night });
  gate(p, hut, floor - 9, { size, reach: Math.min(90 * size, hut - 40 * size - room.x - 4) });
  return [hut, floor];
};

/** Done: the hero holds up what it was about. */
const done = (p, how) => {
  // Over a tall hat, that is higher.
  const { hero, item } = how, high = hero === 'wizard' ? 94 : 80, { size, x, floor } = space(how, 80, high + 25, 1.5), y = floor - 3, top = y - high * size;
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) p.dot(i, j, '12'[Math.floor(Math.atan2(j - top, i - x) / Math.PI * 9 + 18.5) % 2]);
  p.oval(x, floor + 22, how.room.w * 0.62, 38, '3');
  p.part(() => p.oval(x, top, 21 * size, 21 * size, '*'), 'Y');
  figure(p, hero, x, y, { size, pose: 'hold', eyes: 'happy', mouth: 'open' });
  if (item === 'note') pad(new Pen(p, x, top + 15 * size, size * 1.3), 0, 0, true); else p.light(() => p.rows(ITEMS[item] || ITEMS.star, x - 12, top - 12));
};

/** It went wrong: the sky is grey, and the hero has to sit down for a moment. */
const failed = (p, how) => {
  const { hero, world } = how, { size, x, floor } = space(how, 60, tall(hero) - 1, 2.2), horizon = Math.round(floor - 26 - 14 * size);
  land(p, world, { horizon, way: horizon + 9, deep: Math.round(9 + 7 * size) });
  figure(p, hero, x, floor - 4, { size, sit: true, eyes: 'dizzy', mouth: 'sad' });
};

/** Something rings: it appears, as things do. */
const ringing = (p, { room }) => {
  const floor = room.y + room.h, size = Math.min(1.9, room.h / 106, room.w / 112), x = room.x + room.w * 0.5, y = Math.round(floor - (room.h - 98 * size) / 2), my = y - 40 * size;
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) p.dot(i, j, '23'[Math.floor(Math.atan2(j - my, i - x) / Math.PI * 9 + 18.5) % 2]);
  alarm(p, x, y, size);
};

/** Behind More there is nothing but a page. */
const page = p => p.rect(0, 0, p.w, p.h, 'E');

export const SCENES = { idle, telling: standing, waves, listening, working, asking, done, failed, ringing, page };
