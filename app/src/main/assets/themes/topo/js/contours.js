// Lines of equal height through a grid of heights (marching squares), joined up into whole lines.

/**
 * `heights` has `across` places to a row, `step` pixels apart. Gives, for every multiple of `every`, the lines at that height:
 * a Map from the height to a list of lines, each a flat list x, y, x, y, … One that comes back to where it began is closed (`line.closed`).
 * Lines under `lowest`, which has to be one of those multiples, are left out.
 */
export function contours(heights, across, step, every, lowest = -Infinity) {
  const down = heights.length / across;
  const pieces = new Map();     // height -> Map from a side of a square to the sides it is joined to
  const join = (level, a, b) => {
    let sides = pieces.get(level);
    if (!sides) pieces.set(level, sides = new Map());
    const from = sides.get(a), to = sides.get(b);
    if (from === undefined) sides.set(a, [b]); else from.push(b);
    if (to === undefined) sides.set(b, [a]); else to.push(a);
  };
  for (let y = 0; y < down - 1; y++) {
    for (let x = 0; x < across - 1; x++) {
      const at = y * across + x;
      const a = heights[at], b = heights[at + 1], c = heights[at + across + 1], d = heights[at + across];
      const most = Math.max(a, b, c, d);
      for (let level = Math.max(lowest, Math.ceil(Math.min(a, b, c, d) / every) * every); level < most; level += every) {
        // Sides are numbered by the place they start at: twice that for the one going right, and one more for the one going down.
        const top = at * 2, left = top + 1, right = left + 2, foot = (at + across) * 2;
        const kind = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
        switch (kind) {
          case 1: case 14: join(level, left, foot); break;
          case 2: case 13: join(level, foot, right); break;
          case 3: case 12: join(level, left, right); break;
          case 4: case 11: join(level, top, right); break;
          case 6: case 9: join(level, top, foot); break;
          case 7: case 8: join(level, left, top); break;
          // Two corners across from each other: the middle says which way the lines pass.
          case 5: case 10: {
            const high = (a + b + c + d) / 4 > level;
            if (high === (kind === 5)) { join(level, left, top); join(level, foot, right); } else { join(level, left, foot); join(level, top, right); }
          }
        }
      }
    }
  }
  const lines = new Map();
  for (const [level, sides] of pieces) {
    const point = side => {
      const at = side >> 1, isDown = side & 1, other = isDown ? at + across : at + 1;
      const f = (level - heights[at]) / (heights[other] - heights[at]);
      return [(at % across + (isDown ? 0 : f)) * step, (Math.floor(at / across) + (isDown ? f : 0)) * step];
    };
    const follow = start => {
      const line = [...point(start)];
      let last = -1, side = start;
      for (;;) {
        const joined = sides.get(side);
        sides.delete(side);
        const next = joined.find(s => s !== last && sides.has(s));
        if (next === undefined) { line.closed = joined.includes(start) && line.length > 6; return line; }
        line.push(...point(next));
        last = side;
        side = next;
      }
    };
    const found = [];
    // Those that end at the edge first, from their end. What is left goes round.
    for (const [side, joined] of [...sides]) if (joined.length === 1 && sides.has(side)) found.push(follow(side));
    for (const side of [...sides.keys()]) if (sides.has(side)) found.push(follow(side));
    lines.set(level, found);
  }
  return lines;
}

/** Puts a line in the path, rounded at its corners. */
export function run(path, line) {
  const { length } = line;
  if (length < 4) return;
  if (line.closed) {
    path.moveTo((line[length - 2] + line[0]) / 2, (line[length - 1] + line[1]) / 2);
    for (let i = 0; i < length - 2; i += 2) path.quadraticCurveTo(line[i], line[i + 1], (line[i] + line[i + 2]) / 2, (line[i + 1] + line[i + 3]) / 2);
    path.quadraticCurveTo(line[length - 2], line[length - 1], (line[length - 2] + line[0]) / 2, (line[length - 1] + line[1]) / 2);
    path.closePath();
    return;
  }
  path.moveTo(line[0], line[1]);
  for (let i = 2; i < length - 2; i += 2) path.quadraticCurveTo(line[i], line[i + 1], (line[i] + line[i + 2]) / 2, (line[i + 1] + line[i + 3]) / 2);
  path.lineTo(line[length - 2], line[length - 1]);
}
