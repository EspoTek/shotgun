// The colour behind everything: each scene has its own (css/layout.css). On the phone a new one opens from the star.
import { arrive } from './frame.js';

const el = document.getElementById('sky');

export const sky = (is, { x, y }) => {
  const before = el.lastElementChild;
  if (before?.dataset.is === is) return;
  const next = document.createElement('div');
  next.className = 'sky';
  next.dataset.is = is;
  // At most two: the one that opens, and the one it opens over.
  while (el.childElementCount > 1) el.firstElementChild.remove();
  if (car.still) el.replaceChildren(next); else el.append(next);
  if (!before) return;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  arrive(next, { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] }, { duration: 340, easing: 'cubic-bezier(.5,0,.5,1)' });
};
