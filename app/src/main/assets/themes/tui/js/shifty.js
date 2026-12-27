// Shifty himself: where he is and the pose he is in.
//
// Pages leave a .perch for him, and he takes up the pose they ask for there. In the car he is simply in his new place;
// on the phone he walks to it, and can be played with.
import { HEIGHT, PAD, WIDTH, paint } from './pose.js';
import { chirp } from './sound.js';
import { grid } from './grid.js';
import { paintThings } from './things.js';

const WALK_MS = 300;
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
  // As a pinball machine that was pushed too hard.
  tilt: { over: true, legs: 5, ears: 'back' },
  belly: { over: true, legs: 1, eye: 'shut' },
  puzzled: { ears: 'up' },
  worried: { ears: 'back' },
  startled: { legs: 4, ears: 'up', snout: 3 },
};

/** A canvas with him on it, `pixel` px to each of his. */
class Tapir {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.context = canvas.getContext('2d');
  }

  show(pose) {
    paint(this.context, pose);
  }

  /** Puts him with his left side at `x` and his feet on `ground`, or as many of his `shown` rows from the top down as there is room for. */
  place(x, ground, pixel, shown = HEIGHT - PAD.top) {
    this.at = { x: x - PAD.left * pixel, y: ground - (PAD.top + shown) * pixel, pixel };
    Object.assign(this.canvas.style, {
      width: `${WIDTH * pixel}px`,
      height: `${HEIGHT * pixel}px`,
      left: `${this.at.x}px`,
      top: `${this.at.y}px`,
      clipPath: `inset(0 0 ${(HEIGHT - PAD.top - shown) * pixel}px)`,
    });
  }
}

class Shifty extends Tapir {
  constructor(canvas) {
    super(canvas);
    this.at = null;
    this.herd = [];
    this.pokes = [];
    this.things = {};
  }

  /** With what he has on or holds over him. */
  show(pose) {
    super.show(pose);
    paintThings(this.context, this.things, pose);
  }

  /** Goes to a perch and takes up a pose there, or out of sight without one. `things` is { phones } or { pad }: js/things.js. */
  go(perch, pose, things = {}) {
    this.things = things;
    this.quiet();
    this.stop();
    this.herd.splice(0).forEach((calf) => calf.canvas.remove());
    this.pose = pose;
    const from = this.at;
    this.canvas.hidden = !perch?.getClientRects().length;
    if (this.canvas.hidden) return (this.at = null);
    const box = perch.getBoundingClientRect();
    // His pixels are whole ones of the screen's.
    const [wide, shown] = ['--pixel', '--shown'].map((name) => parseFloat(getComputedStyle(perch).getPropertyValue(name)));
    const pixel = Math.max(1, Math.round(wide * grid.cw * devicePixelRatio)) / devicePixelRatio;
    this.place(box.left, box.bottom, pixel, shown);
    if (document.documentElement.dataset.knobShifty === 'everywhere') this.follow(Number(perch.dataset.calves ?? 0), box.bottom);
    if (from && !car.still) this.walk(from);
    else this.show(POSES[pose]);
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

  /** The little ones, before him. */
  follow(many, ground) {
    const pixel = this.at.pixel / 4;
    for (let i = 0; i < many; i++) {
      const calf = new Tapir(document.createElement('canvas'));
      calf.canvas.className = 'calf';
      calf.place(this.at.x + PAD.left * this.at.pixel - (i + 1) * WIDTH * pixel, ground, pixel);
      calf.show({ legs: [3, 6, 1][i % 3], eye: 'ahead', ears: i % 2 ? 'up' : null });
      this.canvas.parentElement.append(calf.canvas);
      this.herd.push(calf);
    }
  }

  /** A few words over his back, for `ms`, or for as long as he is there when that is 0. */
  say(words, ms = 0) {
    this.quiet();
    if (!this.at || document.documentElement.dataset.knobShifty === 'egg') return;
    const { x, y, pixel } = this.at;
    this.quip = document.createElement('p');
    this.quip.className = 'quip';
    this.quip.textContent = words;
    // Ending where he does: to his left there are nearly always words of another kind.
    const wide = (words.length + 1) * grid.cw;
    const { lean, down } = POSES[this.pose];
    const top = PAD.top + (lean === 'up' ? -8 : down ? 2 : -1);
    this.quip.style.left = `${Math.max(4, Math.min(innerWidth - wide - 4, x + (WIDTH - PAD.right) * pixel - wide))}px`;
    this.quip.style.top = `${Math.max(2, y + top * pixel - grid.ch)}px`;
    this.canvas.parentElement.append(this.quip);
    if (ms) this.hush = setTimeout(() => this.quiet(), ms);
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

  /** Tapped. He puts up with it, then he likes it. Returns true when he has had enough and wants to say something in lights. */
  poke() {
    const now = Date.now();
    this.pokes = [...this.pokes.filter((at) => now - at < 6000), now];
    const times = this.pokes.length;
    chirp(times);
    if (times >= 9) {
      this.pokes = [];
      return true;
    }
    this.stop();
    const [pose, words, ms] = this.pose === 'asleep' && times === 1 ? ['stand', 'hm? wha', 1400] : times >= 5 ? ['belly', some(['ooh', 'left a bit', 'don’t stop']), 2500] : ['puzzled', ['eek', 'boop', '…yes?', 'that’s my snout'][times - 1], 1300];
    this.show(POSES[pose]);
    this.say(words, ms);
    this.later = setTimeout(() => this.show(POSES[this.pose]), ms);
    return false;
  }
}

/** The one on the bar under a song, who gets to the end as it does. */
export class Small extends Tapir {
  constructor(track) {
    super(document.createElement('canvas'));
    this.track = track;
    this.canvas.className = 'small';
    this.pixel = Math.max(1, Math.round((grid.ch / HEIGHT) * devicePixelRatio)) / devicePixelRatio;
    this.canvas.style.width = `${WIDTH * this.pixel}px`;
    track.append(this.canvas);
  }

  at(part, playing) {
    // Going right, so turned round.
    this.canvas.style.transform = `translateX(${Math.max(0, part * this.track.clientWidth - (WIDTH * this.pixel) / 2)}px) scaleX(-1)`;
    this.show(playing ? { legs: 3, eye: 'ahead' } : { down: true, eye: 'shut' });
  }
}

export const shifty = new Shifty(document.getElementById('shifty'));
