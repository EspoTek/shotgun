// The words on a map: names, and how high the contour lines are. Each has paper round it, so that no line runs through a letter,
// and keeps off what is there already: `map.taken` is a list of boxes, [left, top, right, bottom].
import { ink } from './inks.js';
import { along, calm, long } from './paths.js';

const face = (size, isWater = false, weight = 700) => `${isWater ? 'italic ' : ''}${weight} ${size}px ${getComputedStyle(document.documentElement).fontFamily}`;

export function word(pen, text, x, y, { colour = ink('ink'), size, turn = 0, weight, edge = size * .3 }) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.font = face(size, false, weight);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.lineJoin = 'round';
  pen.lineWidth = edge;
  pen.strokeStyle = ink('halo');
  pen.strokeText(text, 0, 0);
  pen.fillStyle = colour;
  pen.fillText(text, 0, 0);
  pen.restore();
}

const isFree = ({ taken, width, height }, x, y, { edge = 26, room = 8 } = {}) => x > edge && y > edge && x < width - edge && y < height - edge && !taken.some(([l, t, r, b]) => x > l - room && x < r + room && y > t - room && y < b + room);

/** On some of the thicker contour lines, `most` of them, how high they are. */
export function nameHeights(map, lines, every, most) {
  const { pen, size, taken } = map, colour = ink('relief');
  let n = 0;
  for (const [metres, list] of [...lines].sort((a, b) => a[0] - b[0])) {
    if (metres % (every * 5) || metres <= 0) continue;
    for (const line of list) {
      if (n >= most) return;
      // The first stretch that is nearly straight, and not too steep to read.
      for (let i = 24; i < line.length - 24; i += 12) {
        const [ax, ay, x, y, bx, by] = [line[i - 10], line[i - 9], line[i], line[i + 1], line[i + 10], line[i + 11]];
        const bend = Math.sin(Math.atan2(y - ay, x - ax) - Math.atan2(by - y, bx - x)), turn = Math.atan((by - ay) / (bx - ax));
        if (Math.abs(bend) > .18 || Math.abs(turn) > .9 || !isFree(map, x, y, { room: 19 * size })) continue;
        word(pen, String(metres), x, y, { colour, size: 13 * size, turn, edge: 5 * size });
        taken.push([x - 20, y - 20, x + 20, y + 20]);
        n++;
        break;
      }
    }
  }
}

/** The numbers of the squares, along the foot and the right: what a grid reference is read from. They count up to the east and to the north. */
export function nameSquares(map, { across, down }, band) {
  const { pen, width, height, size, taken, land } = map, colour = ink('grid'), first = 20 + land.seed % 60;
  const put = (n, x, y) => {
    if (!isFree(map, x, y, { edge: 14 * size }) || !isFree({ ...map, taken: map.keep }, x, y, { edge: 0, room: 17 * size })) return;     // who walks there is wider than the walk
    word(pen, String(n), x, y, { colour, size: 14 * size, edge: 5 * size });
    taken.push([x - 10 * size, y - 8 * size, x + 10 * size, y + 8 * size]);
  };
  across.forEach((x, n) => put(first + n, x, height - band - 10 * size));
  down.forEach((y, n) => put(first + 12 - n, width - band - 13 * size, y));
}

/** What the summit is called and how high it is, under what stands on it, which reaches `away` pixels from it. */
export function nameSummit({ pen, land, at: [x, y], size, clear, taken }, names, away) {
  const text = names[land.day % names.length], top = y + away + 15 * size, half = text.length * 5.6 * size;
  if (clear.some(([l, t, r, b]) => x + half > l && x - half < r && top + 26 * size > t && top - 10 * size < b)) return;
  word(pen, text, x, top, { size: 19 * size });
  word(pen, String(Math.round(land.summit)), x, top + 19 * size, { size: 15 * size });
  taken.push([x - half, top - 12 * size, x + half, top + 30 * size]);
}

/** How high the lesser tops are, each with a dot where it was measured: `most` of them, the highest first. */
export function nameSpots(map, most) {
  const { pen, size, taken, land, at: [sx, sy], ground: { heights, across, step } } = map, tops = [], around = 7;
  for (let at = around * across; at < heights.length - around * across; at++) {
    const high = heights[at], i = at % across;
    if (i < around || i >= across - around || high < land.foot + (land.top - land.foot) * .16) continue;
    if ([1, across, 3 + across * 3, 3 - across * 3, around, around * across].some(way => heights[at + way] >= high || heights[at - way] > high)) continue;
    tops.push({ high, x: i * step, y: Math.floor(at / across) * step });
  }
  for (const { high, x, y } of tops.sort((a, b) => b.high - a.high)) {
    if (!most) return;
    if (Math.hypot(x - sx, y - sy) < 60 * size || !isFree(map, x, y, { edge: 22 * size, room: 12 * size }) || !isFree(map, x + 22 * size, y, { edge: 30 * size, room: 20 * size })) continue;
    for (const [name, r] of [['halo', 4.4], ['ink', 2.6]]) { pen.fillStyle = ink(name); pen.beginPath(); pen.arc(x, y, r * size, 0, 7); pen.fill(); }
    word(pen, String(Math.round(high)), x + 22 * size, y + size, { size: 14 * size });
    taken.push([x - 6 * size, y - 10 * size, x + 40 * size, y + 10 * size]);
    most--;
  }
}

/** The name of one creek, in blue, along its water. */
export function nameCreek(map, names, streams) {
  const { pen, size, taken, land } = map;
  for (const { line } of streams) {
    const spots = long(line) > 60 * size && follow(map, names[land.day % names.length], calm(line, 5 * size, 9), 16 * size);     // it follows where the creek goes, not each turn it takes
    if (!spots) continue;
    for (const pass of ['halo', 'water']) for (const { letter, x, y, turn } of spots) {
      pen.save();
      pen.translate(x, y); pen.rotate(turn);
      pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
      if (pass === 'halo') { pen.lineWidth = 4 * size; pen.strokeStyle = ink(pass); pen.strokeText(letter, 0, 0); } else { pen.fillStyle = ink(pass); pen.fillText(letter, 0, 0); }
      pen.restore();
    }
    taken.push(...spots.map(({ x, y }) => [x - 8 * size, y - 8 * size, x + 8 * size, y + 8 * size]));
    return;
  }
}

/** Where each letter comes when a name follows a line, where that is straightest and least steep; null if there is no stretch for it. */
function follow(map, text, line, size) {
  const { pen } = map;
  pen.font = face(size, true);
  const wide = [...text].map(letter => pen.measureText(letter).width + size * .14), all = wide.reduce((a, b) => a + b, 0), length = long(line);
  let best = null;
  // The creek may run to the left: then it is followed upstream, so that no name stands on its head.
  for (const spotAt of [along(line), along([...line].reverse())]) {
    for (let start = size * 1.5; start + all < length - size * 1.5; start += 8) {
      const from = spotAt(start), to = spotAt(start + all), lean = Math.abs(Math.atan2(to.y - from.y, to.x - from.x));
      if (lean > 1.25) continue;
      let far = start, bend = 0, sharpest = 0;
      const letters = [...text].map((letter, i) => {
        const middle = far + wide[i] / 2, { x, y } = spotAt(middle), a = spotAt(middle - 7), b = spotAt(middle + 7), turn = Math.atan2(b.y - a.y, b.x - a.x);
        far += wide[i];
        // It stands beside the water, on the side that is up.
        return { letter, turn, x: x + Math.sin(turn) * size * .72, y: y - Math.cos(turn) * size * .72 };
      });
      for (let i = 1; i < letters.length; i++) {
        const turn = letters[i].turn - letters[i - 1].turn, much = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
        bend += much;
        sharpest = Math.max(sharpest, much);
      }
      const score = bend + lean * .5;
      if (bend < 1.7 && sharpest < .26 && (!best || score < best.score) && letters.every(({ x, y }) => isFree(map, x, y, { room: size * .7 }))) best = { score, letters };
    }
  }
  return best && best.letters;
}

/** A few places, where the ground is flat; by the sea they have the names for that. */
export function namePlaces({ pen, land, width, height, at, size, taken, roll }, names) {
  const left = { places: [...names.places], shore: [...names.shore || []] };
  const isShore = (x, y) => !!land.sea && [0, 1, 2, 3, 4, 5, 6, 7].some(n => land.at(x + Math.cos(n * Math.PI / 4) * 34, y + Math.sin(n * Math.PI / 4) * 34) < 0);
  const most = Math.max(1, Math.round(width * height / 150000 / size));
  for (let tries = 0, n = 0; tries < 160 && n < most; tries++) {
    const x = 60 + roll() * (width - 120), y = 40 + roll() * (height - 80), wx = (x - at[0]) / size, wy = (y - at[1]) / size, high = land.at(wx, wy);
    const tilt = Math.hypot(land.at(wx + 14, wy) - high, land.at(wx, wy + 14) - high) / (land.top - land.foot);
    if (high < 8 || tilt > .035) continue;
    const choice = isShore(wx, wy) ? left.shore : left.places;
    if (!choice.length) continue;
    const [text] = choice.splice(Math.floor(roll() * choice.length), 1), half = text.length * 4.7 * size;
    const [l, t, r, b] = [x - half, y - 12 * size, x + half, y + 12 * size];
    if (l < 16 || r > width - 16 || taken.some(box => l < box[2] + 6 && r > box[0] - 6 && t < box[3] + 6 && b > box[1] - 6)) { choice.push(text); continue; }
    word(pen, text, x, y, { size: 16 * size });
    taken.push([l, t, r, b]);
    n++;
  }
}
