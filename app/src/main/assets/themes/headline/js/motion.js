// What moves, and only on the phone: when the picture changes, its colour spreads from the dot, once, and the headline opens out.
// In the car the next picture is simply there.
const { car } = window;
const $ = id => document.getElementById(id);

/** Before the change: the old colour stays on top, with a hole in it that grows from the dot. */
export function flood() {
  if (car.still) return;
  const dot = $('dot').getBoundingClientRect();
  const [x, y] = dot.width ? [dot.left + dot.width / 2, dot.top + dot.height / 2] : [innerWidth / 2, innerHeight / 2];
  const old = $('flood');
  old.style.background = getComputedStyle(document.body).backgroundColor;
  old.style.setProperty('--at', `${x}px ${y}px`);
  old.hidden = false;
  old.getAnimations().forEach(a => a.cancel());
  const hole = old.animate([{ '--hole': `${dot.width / 2}px` }, { '--hole': `${Math.hypot(innerWidth, innerHeight)}px` }], { duration: 340, easing: 'cubic-bezier(.4,0,.6,1)' });
  hole.onfinish = () => { old.hidden = true; };
}

/** After it: the letters go from narrow to as wide as they are. */
export function unfold() {
  if (car.still) return;
  for (const line of document.querySelectorAll('#headline .line')) {
    line.animate([{ fontStretch: '50%', opacity: 0 }, { opacity: 1, offset: .5 }, {}], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}

/** A word gives when it is touched. */
export function press(el) {
  if (!car.still) el.animate([{ transform: 'scale(.95)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
}
