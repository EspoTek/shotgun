// Words of any length in a box of one size: as big as they go, and cut only when they are as small as is still read.

/**
 * `el` holds the words, `box` is what they must fit; `most` and `least` are in --u. The owner's wish for the size
 * makes them smaller than would fit, or lets them grow past `most`.
 */
export const fit = (el, box, most, least) => {
  const u = unit(), size = car.state.theme.knobs.size / 100, style = getComputedStyle(box), room = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  el.classList.remove('cut');
  const fits = px => { el.style.fontSize = `${px}px`; return el.scrollHeight <= room + 2 && el.scrollWidth <= el.clientWidth + 1; };
  // A word is broken only when it is too long for the smallest letters there are.
  el.style.overflowWrap = 'normal';
  if (!fits(least * u)) el.style.overflowWrap = 'anywhere';
  let low = least * u, up = most * u * Math.max(1, size);
  if (!fits(low)) { el.style.setProperty('--lines', Math.max(1, Math.floor(room / (low * 1.1)))); el.classList.add('cut'); return; }
  while (up - low > 1) { const middle = (low + up) / 2; if (fits(middle)) low = middle; else up = middle; }
  fits(Math.max(least * u, low * Math.min(1, size)));
};

/** One line, as big as goes in its width. False when it is cut even at `least`. */
export const narrow = (el, most, least) => {
  const words = document.createRange(), wide = () => words.getBoundingClientRect().width;
  words.selectNodeContents(el);
  let px = most;
  el.style.fontSize = `${px}px`;
  // To the fraction of a pixel: a tenth too wide is enough for an ellipsis. And letters don't shrink evenly, so it looks again.
  const room = el.clientWidth - 0.5;
  while (wide() > room && px > least) { px = Math.max(least, Math.min(px - 0.25, px * room / wide())); el.style.fontSize = `${px}px`; }
  return wide() <= room;
};

/** How many px one --u is (css/layout.css). */
export const unit = () => parseFloat(getComputedStyle(document.body).getPropertyValue('--u'));
