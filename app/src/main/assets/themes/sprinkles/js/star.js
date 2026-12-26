// The star of the show: which figure it is, where it stands, and in what pose.
import { animate, Spring } from './frame.js';
import { stars } from './figures.js';
import { hats } from './hats.js';
import { poses } from './poses.js';
import { Puppet } from './puppet.js';

/** How far it is from the top of its drawing to the ground, for each px of width. */
const TALL = 1.02;

export class Star {
  constructor(el) {
    this.el = el;
    this.x = new Spring(innerWidth / 2, 170, 20);
    this.y = new Spring(innerHeight * 2.4, 170, 20);
    this.wide = new Spring(200, 200, 22);
    this.tick = dt => this.frame(dt);
  }

  choose(id, hat) {
    this.puppet = new Puppet(this.el, stars[id](), hats[hat]());
    if (this.name) this.act(this.name);
  }

  /** Stand on the floor of a box: { x (its middle), top, floor, width }. How large it is there depends on the pose. */
  stand(box) {
    if (Math.hypot(box.x - this.x.to, box.floor - this.y.to) > 60) this.puppet.kick({ lift: 260, tall: 0.9 });
    this.box = box;
    this.shown = true;
    this.size();
  }
  size() {
    const { x, top, floor, width } = this.box, { up = 0, ears = 0 } = poses[this.name] || {};
    // Ears take room, and so does the air under its feet.
    this.x.to = x;
    this.y.to = floor;
    this.wide.to = Math.round(Math.min(width * TALL * (ears ? 0.84 : 1), (floor - top) * 0.92 / (1 + up / 330)));
    animate(this.tick);
  }
  /** Down through the floor. */
  leave() { this.y.to = innerHeight + this.wide.to * 1.5; this.shown = false; animate(this.tick); }

  act(name) { this.name = name; this.puppet.pose(poses[name]); if (this.box) this.size(); }
  /** How well the driver is heard, 0 to 1, in the four steps the car is told it in. */
  hear(level) { this.puppet.hear(Math.round(level * 4)); }
  /** Under a finger. */
  tickle() { this.puppet.kick({ wide: 2.4, tall: -2.8, lift: 160 }); }

  /** Where a place on its drawing (400 wide) is on the page. */
  point(x, y) { const w = this.wide.to; return { x: this.x.to - w / 2 + x / 400 * w, y: this.y.to - w * TALL + y / 400 * w }; }
  get middle() { return this.point(200, 200); }

  frame(dt) {
    let more = this.x.tick(dt);
    more = this.y.tick(dt) || more;
    more = this.wide.tick(dt) || more;
    const w = this.wide.v, x = this.x.v - w / 2, y = this.y.v - w * TALL;
    this.el.style.width = `${w.toFixed(1)}px`;
    // On whole pixels once it stands still, or it is blurred.
    this.el.style.transform = more ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    this.el.style.visibility = this.shown || more ? '' : 'hidden';
    return more;
  }
}
