// Words of any length in a box of one size: as big as they go, and cut only when they are as small as is still read.

/**
 * `el` holds the words, `box` is what they must fit; `most` and `least` are px. `size` is the owner's wish: below 1
 * they are that much smaller than would fit, above 1 they may grow past `most`.
 */
export const fit = (el, box, most, least, size) => {
  const style = getComputedStyle(box), high = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  box.classList.remove('clamped');
  const others = [...box.children].filter(c => c !== el && c.tagName !== 'svg' && !c.classList.contains('puffs') && c.offsetHeight).reduce((sum, c) => sum + c.offsetHeight + parseFloat(style.rowGap || 0), 0);
  const room = high - others;
  const fits = px => { el.style.fontSize = `${px}px`; return el.scrollHeight <= room + 2 && el.scrollWidth <= el.clientWidth + 1; };
  // A word is broken only when it is too long for the smallest letters there are.
  el.style.overflowWrap = 'normal';
  if (!fits(least)) el.style.overflowWrap = 'anywhere';
  let low = least, up = most * Math.max(1, size);
  if (!fits(least)) { box.style.setProperty('--lines', Math.max(1, Math.floor(room / (least * 1.06)))); box.classList.add('clamped'); return; }
  while (up - low > 1) { const middle = (low + up) / 2; if (fits(middle)) low = middle; else up = middle; }
  fits(Math.max(least, low * Math.min(1, size)));
};

/** One line, as big as goes in its width. False when it is cut even at `least`. */
export const narrow = (el, most, least) => {
  el.style.fontSize = `${most}px`;
  // To the fraction of a pixel: a tenth too wide is enough for an ellipsis.
  const words = document.createRange();
  words.selectNodeContents(el);
  const share = (el.clientWidth - 0.5) / words.getBoundingClientRect().width;
  if (share < 1) el.style.fontSize = `${Math.max(least, Math.floor(most * share * 10) / 10)}px`;
  return most * share >= least;
};
