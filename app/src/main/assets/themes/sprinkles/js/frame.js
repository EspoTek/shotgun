// One clock for everything that moves, and it only ever runs on the phone. In the car nothing moves
// (docs/THEMES.md), so there `animate` takes one step so long that every spring is at rest after it: the
// pictures are drawn once, as they end, and on the phone they move towards that.

const moving = new Set();
let last = 0;

/** Before the first state nobody knows yet where this is, and nothing has to move either. */
const still = () => !car.state || car.still;

const step = now => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const f of moving) if (!f(dt)) moving.delete(f);
  if (moving.size) requestAnimationFrame(step);
};

/** Call `f(seconds since the last frame)` on every frame until it returns something false. In the car: once, with Infinity. */
export const animate = f => {
  if (still()) { f(Infinity); return; }
  if (!moving.size) { last = performance.now(); requestAnimationFrame(step); }
  moving.add(f);
};

/** Something new comes into its place, on the phone; in the car it is there. */
export const arrive = (el, frames, options) => { if (!still()) el.animate(frames, { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards', ...options }); };

/** And it goes. */
export const depart = el => {
  if (still()) { el.remove(); return; }
  el.animate({ scale: 0, opacity: 0 }, { duration: 150, easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove();
};

/** A number on a spring. */
export class Spring {
  constructor(value, k = 190, c = 19) { Object.assign(this, { v: value, to: value, speed: 0, k, c }); }
  /** True while there is more to come. */
  tick(dt) {
    if (dt !== Infinity) {
      for (let step = Math.ceil(dt / 0.012), h = dt / step; step > 0; step--) {
        this.speed += (this.k * (this.to - this.v) - this.c * this.speed) * h;
        this.v += this.speed * h;
      }
      if (Math.abs(this.to - this.v) > 0.004 || Math.abs(this.speed) > 0.02) return true;
    }
    this.v = this.to;
    this.speed = 0;
    return false;
  }
}
