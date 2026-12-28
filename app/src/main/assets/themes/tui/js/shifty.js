// Shifty himself: where he is and the pose he is in.
//
// Pages leave a .perch for him, and he takes up the pose they ask for there, as large as it has room for. In the car he is
// simply in his new place; on the phone he walks to it, and can be played with.
import { HEIGHT, PAD, WIDTH, paint, tall } from './pose.js';
import { chirp } from './sound.js';
import { grid } from './grid.js';
import { paintThings, tallInPhones } from './things.js';

const WALK_MS = 300;
/** How wide he is, and as much of him as there is on a .near perch: his head, down to the chin. */
const WIDE = WIDTH - PAD.left - PAD.right;
const NEAR = { wide: 17, shown: 14 };
const some = (list) => list[Math.floor(Math.random() * list.length)];

const POSES = {
  stand: {},
  rest: { down: true },
  asleep: { down: true, eye: 'shut' },
  // All ears, and his snout up to catch it.
  listen: { ears: 'up', snout: 3, eye: 'ahead' },
  forage: { lean: 'low', legs: 3, eye: 'ahead' },
  speak: { snout: 1, eye: 'ahead' },
  cheer: { lean: 'up', legs: 4, ears: 'up', snout: 3, eye: 'ahead' },
  tilt: { over: true, legs: 5, ears: 'back' },
  belly: { over: true, legs: 1, eye: 'shut' },
  puzzled: { ears: 'up' },
  worried: { ears: 'back' },
  startled: { legs: 4, ears: 'up', snout: 3 },
};

class Shifty {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.context = canvas.getContext('2d');
    this.at = null;
    this.pokes = [];
    this.things = {};
  }

  /** With what he has on or holds. */
  show(pose) {
    paint(this.context, pose);
    paintThings(this.context, this.things, pose);
  }

  /** Goes to a perch and takes up a pose there, or out of sight without one. `things` is { phones } or { pad }: js/things.js. */
  go(perch, pose, things = {}) {
    this.things = things;
    this.quiet();
    this.stop();
    this.pose = pose;
    const from = this.at;
    this.canvas.hidden = !perch?.getClientRects().length;
    if (this.canvas.hidden) return (this.at = null);
    // Lying down he is one size, whether the music is on or not.
    const high = things.phones || POSES[pose].down ? tallInPhones(POSES[pose]) : tall(POSES[pose]);
    this.place(perch, high);
    if (from && !car.still) this.walk(from);
    else this.show(POSES[pose]);
  }

  /** In the right-hand corner of his perch, `high` of his pixels in all. They are whole ones of the screen's. */
  place(perch, high) {
    const box = perch.getBoundingClientRect();
    const near = perch.classList.contains('near');
    const [wide, shown] = near ? [NEAR.wide, NEAR.shown] : [WIDE, HEIGHT - PAD.top];
    const held = this.things.pad ? 3 : 0; // what sticks out before him
    const most = Math.min(box.width / (wide + held), box.height / (high - (HEIGHT - PAD.top - shown)));
    const pixel = Math.max(1, Math.floor(most * devicePixelRatio)) / devicePixelRatio;
    this.at = { x: box.right - (wide + PAD.left) * pixel, y: box.bottom - (PAD.top + shown) * pixel, pixel };
    Object.assign(this.canvas.style, {
      width: `${WIDTH * pixel}px`,
      height: `${HEIGHT * pixel}px`,
      left: `${this.at.x}px`,
      top: `${this.at.y}px`,
      clipPath: `inset(0 0 ${(HEIGHT - PAD.top - shown) * pixel}px)`,
    });
  }

  /** Where the end of his snout is on the page, or what he holds before it. */
  get snout() {
    const { x, y, pixel } = this.at;
    const up = (POSES[this.pose].snout ?? 0) * 2;
    return { x: x + (PAD.left - (this.things.pad ? 3 : 0)) * pixel, y: y + (PAD.top + 10 - up) * pixel };
  }

  /** From where he was to where he is, a few steps. He turns round to go right: he was drawn facing left. */
  walk({ x, y, pixel }) {
    const { at } = this;
    const [dx, dy, scale] = [x - at.x + ((pixel - at.pixel) * WIDTH) / 2, y - at.y + ((pixel - at.pixel) * HEIGHT) / 2, pixel / at.pixel];
    if (Math.abs(dx) + Math.abs(dy) < 4 && scale === 1) return this.show(POSES[this.pose]);
    const way = dx < -8 ? -1 : 1;
    let step = 0;
    const trot = () => this.show({ legs: step++ % 8, eye: 'ahead' });
    trot();
    this.beat = setInterval(trot, 60);
    this.trip = this.canvas.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${scale * way}, ${scale})` }, { transform: `scale(${way}, 1)` }], { duration: WALK_MS, easing: 'steps(8)' });
    this.trip.onfinish = () => {
      this.stop();
      this.show(POSES[this.pose]);
    };
  }

  stop() {
    clearInterval(this.beat);
    clearTimeout(this.later);
    this.trip?.cancel();
  }

  /** A few words over his back, for `ms`. */
  say(words, ms) {
    this.quiet();
    const { x, y, pixel } = this.at;
    this.quip = document.createElement('p');
    this.quip.className = 'quip';
    this.quip.textContent = words;
    // Ending where he does: to his left there are nearly always words of another kind.
    const wide = (words.length + 1) * grid.cw;
    const top = PAD.top + (POSES[this.pose].down ? 2 : -1);
    this.quip.style.left = `${Math.max(4, Math.min(innerWidth - wide - 4, x + (WIDTH - PAD.right) * pixel - wide))}px`;
    this.quip.style.top = `${Math.max(2, y + top * pixel - grid.ch)}px`;
    this.canvas.parentElement.append(this.quip);
    this.hush = setTimeout(() => this.quiet(), ms);
  }

  quiet() {
    clearTimeout(this.hush);
    this.quip?.remove();
    this.quip = null;
  }

  // --- on the phone

  has(x, y) {
    if (!this.at) return false;
    const { x: left, y: top, pixel } = this.at;
    return x > left + PAD.left * pixel && x < left + WIDTH * pixel && y > top + PAD.top * pixel && y < top + HEIGHT * pixel;
  }

  /** His eye goes to a touch. It is one pixel tall, so it looks ahead or back. */
  look(x) {
    if (this.at && this.pose === 'rest') this.show({ ...POSES.rest, eye: x < this.at.x + (PAD.left + 7) * this.at.pixel ? 'ahead' : 'back' });
  }

  /** Tapped. He puts up with it, then he likes it. */
  poke() {
    const now = Date.now();
    this.pokes = [...this.pokes.filter((at) => now - at < 6000), now];
    const times = this.pokes.length;
    chirp(times);
    this.stop();
    const [pose, words, ms] = this.pose === 'asleep' && times === 1 ? ['stand', 'hm? wha', 1400] : times >= 5 ? ['belly', some(['ooh', 'left a bit', 'don’t stop']), 2500] : ['puzzled', ['eek', 'boop', '…yes?', 'that’s my snout'][times - 1], 1300];
    this.show(POSES[pose]);
    this.say(words, ms);
    this.later = setTimeout(() => this.show(POSES[this.pose]), ms);
  }
}

export const shifty = new Shifty(document.getElementById('shifty'));
