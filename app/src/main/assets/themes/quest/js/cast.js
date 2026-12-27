// Who is in it: the party of four, the bard, the toll troll and the alarm. All are made of ovals, limbs and shapes, so that they can be
// drawn at any size on the same pixels. A figure stands on 0,0, is about 56 high and looks to the right; up is minus.
import { Pen } from './paint.js';

// --- faces

const EYES = {
  open: (p, x, y) => { p.oval(x, y, 1.7, 2.7, 'k'); p.dot(x - 0.5, y - 1.3, 'w'); },
  wide: (p, x, y) => { p.oval(x, y, 3.2, 3.8, 'k'); p.oval(x, y, 3.2 - 0.9 / p.size, 3.8 - 0.9 / p.size, 'w'); p.oval(x + 0.8, y, 1.4, 1.9, 'k'); },
  happy: (p, x, y) => { p.limb(x - 2.2, y + 1, x, y - 1.2, 1, 1, 'k'); p.limb(x, y - 1.2, x + 2.2, y + 1, 1, 1, 'k'); },
  shut: (p, x, y) => { p.limb(x - 2.2, y, x, y + 1.3, 1, 1, 'k'); p.limb(x, y + 1.3, x + 2.2, y, 1, 1, 'k'); },
  dizzy: (p, x, y) => { p.limb(x - 2, y - 2, x + 2, y + 2, 1, 1, 'k'); p.limb(x - 2, y + 2, x + 2, y - 2, 1, 1, 'k'); },
};
const MOUTHS = {
  smile: (p, x, y) => { p.limb(x - 2.5, y - 0.5, x, y + 1, 1, 1, 'k'); p.limb(x, y + 1, x + 2.5, y - 0.5, 1, 1, 'k'); },
  // Flat above and round below: the same mouth the other way up would be a wail.
  open: (p, x, y) => { p.shape([x - 3.6, y - 1.4, x + 3.6, y - 1.4, x + 2.8, y + 1.6, x + 1, y + 3.4, x - 1, y + 3.4, x - 2.8, y + 1.6], 'k'); p.oval(x, y + 2, 1.7, 1.2, 'r'); },
  small: (p, x, y) => p.oval(x, y + 0.4, 1.3, 1.5, 'k'),
  flat: (p, x, y) => p.limb(x - 2.2, y, x + 2.2, y, 1, 1, 'k'),
  sad: (p, x, y) => { p.limb(x - 2.5, y + 1.2, x, y - 0.4, 1, 1, 'k'); p.limb(x, y - 0.4, x + 2.5, y + 1.2, 1, 1, 'k'); },
};
const face = (p, { eyes = 'open', mouth = 'smile' }, at) => {
  EYES[eyes](p, at.eyes[0], at.eyes[2]);
  EYES[eyes](p, at.eyes[1], at.eyes[2]);
  MOUTHS[mouth](p, at.mouth[0], at.mouth[1]);
};

// --- heads: the neck is at 0,0

const HEADS = {
  knight(p, how) {
    p.part(() => { p.oval(-5, -30, 5, 5, 'orR'); p.oval(-11, -28, 5.5, 5, 'orR'); p.oval(-16, -22, 4.5, 6, 'orR'); });
    p.part(() => p.oval(0, -14, 15, 14, 'wadD'));
    p.part(() => p.oval(4.5, -11, 9.5, 8, 'sssS'));
    p.part(() => p.shape([-8, -23, 13, -23, 16, -18, 15, -16, -9, -16], 'wad'));
    p.dot(-6, -20, 'D'); p.dot(1, -20, 'D'); p.dot(8, -20, 'D');
    p.oval(-0.5, -7.5, 1.6, 1, 'i'); p.oval(10.5, -7.5, 1.4, 1, 'i');
    face(p, how, { eyes: [2, 8.5, -11.5], mouth: [5.5, -6.5] });
  },
  wizard(p, how) {
    p.part(() => p.oval(1, -12, 11.5, 10.5, 'sssS'));
    p.part(() => { p.oval(3, -2, 10, 9, 'wwca'); p.shape([-5, 0, 11, 0, 5, 14], 'wca'); });
    face(p, how, { eyes: [0, 7.5, -13], mouth: [4, -3] });
    p.part(() => { p.oval(0, -7, 4.6, 2.4, 'wwc'); p.oval(8, -7, 4.6, 2.4, 'wwc'); }, 'a');
    p.part(() => p.oval(5, -9.5, 2.8, 2.4, 'isS'), 'S');
    p.part(() => p.shape([-14, -19, 15, -19, 6, -34, 0, -43, -12, -46, -7, -36], 'vvpP'));
    p.part(() => p.oval(0, -18.5, 20, 4.2, 'vpP'));
    p.shape([-12.5, -21, 13.5, -21, 11.5, -25, -11, -25], 'yyY');
    p.rows(['..y..', '..y..', 'yyyyy', '.yyy.', '.y.y.'], 1, -31);
  },
  badger(p, how) {
    p.part(() => { p.oval(-10, -24, 4.5, 4.5, 'dD'); p.oval(9, -25, 4.5, 4.5, 'dD'); });
    p.oval(-10, -24, 2, 2, 'w'); p.oval(9, -25, 2, 2, 'w');
    p.part(() => { p.oval(0, -13, 15.5, 12.5, 'wwwca'); p.oval(9, -8, 8.5, 6.5, 'wwca'); });
    p.shape([-9, -23, -3, -25, 1, -14, 0, -6, -5, -5, -9, -11], 'dDD');
    p.shape([6, -25, 10, -24, 13, -15, 12, -10, 7, -9, 6, -14], 'dDD');
    p.part(() => p.oval(16, -11, 2.8, 2.2, 'k'), '');
    p.dot(15.5, -12, 'w');
    if ((how.eyes || 'open') === 'open') { for (const x of [-3, 9]) { p.oval(x, -13, 2.3, 2.8, 'w'); p.oval(x + 0.4, -12.8, 1.4, 1.9, 'k'); } MOUTHS[how.mouth || 'smile'](p, 9, -5.5); }
    else { p.oval(-3, -13, 3, 3, 'w'); p.oval(9, -13, 3, 3, 'w'); face(p, how, { eyes: [-3, 9, -13], mouth: [9, -5.5] }); }
  },
  dog(p, how) {
    p.part(() => p.oval(0, -13, 14.5, 13, 'ymmn'));
    p.oval(4, -21, 4, 4.5, 'w');
    p.part(() => p.oval(-12.5, -11, 5, 10.5, 'nnN'));
    p.part(() => p.oval(12, -16, 4, 9, 'nnN'));
    p.part(() => p.oval(7.5, -7.5, 8, 6, 'wwcm'), 'n');
    p.part(() => p.oval(11.5, -11, 3, 2.2, 'k'), '');
    p.dot(10.5, -12, 'w');
    face(p, how, { eyes: [-1, 7, -15], mouth: [8.5, -6] });
  },
  fox(p, how) {
    p.part(() => { p.shape([-14, -18, -13, -34, -3, -24], 'oO'); p.shape([4, -25, 11, -34, 14, -18], 'oO'); });
    p.shape([-12, -22, -11.5, -30, -6, -24], 'N'); p.shape([7, -25, 10.5, -30, 12, -22], 'N');
    p.part(() => { p.oval(0, -13, 15, 12, 'oooO'); p.shape([4, -15, 21, -7, 6, -1], 'oO'); });
    p.oval(-5, -6.5, 8, 5, 'wwc'); p.shape([4, -7, 20, -6.5, 6, -2], 'wc');
    p.part(() => p.oval(20.5, -8, 2.2, 2, 'k'), '');
    face(p, how, { eyes: [-2, 8, -14], mouth: [6, -4] });
    p.part(() => p.limb(-8, -29, -22, -40, 3, 5, 'orR'));
    p.part(() => { p.oval(-1, -25, 13, 6, 'tTT'); p.oval(-5, -28, 9, 5, 'ttT'); });
  },
};

/** Where each has ears, and how high the hat or the hair is between them: headphones go from [x, y] over `top` to [x, y] on the far side. */
const EARS = { knight: [-9, -12, -30, 14, -14], wizard: [-12, -11, -34, 13, -12], badger: [-13, -13, -28, 13, -15], dog: [-13, -13, -28, 13, -15] };
const phones = (p, who) => {
  const [x, y, top, X, Y] = EARS[who], middle = (x + X) / 2;
  p.part(() => p.oval(X + 0.5, Y, 2.6, 5, 'rR'));
  p.part(() => { p.limb(x - 1, y - 2, x - 1, top + 8, 3, 3, 'wad'); p.limb(x - 1, top + 8, middle - 5, top, 3, 3, 'wad'); p.limb(middle - 5, top, middle + 5, top, 3, 3, 'wad'); p.limb(middle + 5, top, X, top + 8, 3, 3, 'wad'); p.limb(X, top + 8, X + 0.5, Y - 4, 3, 3, 'wad'); });
  p.part(() => p.oval(x, y, 4.6, 6.4, 'orR'));
  p.oval(x - 0.5, y, 1.8, 3, 'R');
};
/** A head, with headphones on if it is to have them. */
const top = (p, who, how) => { HEADS[who](p, how); if (how.phones) phones(p, who); };

// --- bodies

/** What each wears: coat, sleeves, hands, legs, boots, and the cape if there is one. */
const WEARS = {
  knight: { coat: 'ubbB', sleeve: 'wadD', hand: 'ad', leg: 'dD', boot: 'dD', cape: 'rrR' },
  wizard: { coat: 'vpPP', sleeve: 'vpP', hand: 'sS', leg: 'P', boot: 'nN', robe: true },
  badger: { coat: 'lggG', sleeve: 'lgG', hand: 'dD', leg: 'nN', boot: 'nN', cape: 'yYY' },
  dog: { coat: 'orrR', sleeve: 'orR', hand: 'wm', leg: 'mn', boot: 'nN' },
  fox: { coat: 'ttTT', sleeve: 'wwc', hand: 'oO', leg: 'N', boot: 'yY' },
};
export const HEROES = ['knight', 'wizard', 'badger', 'dog'];

/** Where the two hands are, and the elbow if it isn't just halfway: [hand x, y, elbow x, y]. The far arm is behind the body, the near one before it. */
const POSES = {
  stand: { far: [11, -13], near: [-12, -12] },
  proud: { far: [14, -20], near: [-9, -14] },
  cheer: { far: [23, -51, 18, -32], near: [-23, -51, -18, -32] },
  hold: { far: [14, -59, 22, -38], near: [-14, -59, -22, -38] },
  wave: { far: [24, -46, 18, -28], near: [-12, -12] },
  ear: { far: [11, -13], near: [-22, -33] },
  lute: { far: [18, -26], near: [-1, -15] },
};

/**
 * Someone of the cast. `how` is { pose, eyes, mouth, sit, phones }; `held` draws what is in their hands, before the near arm.
 */
export const figure = (paper, who, x, y, how = {}, held = null) => {
  const p = new Pen(paper, x, y, how.size || 1, how.flip), wear = WEARS[who], pose = POSES[how.pose || 'stand'];
  const down = how.sit ? 7 : 0;
  const b = p.at(0, down);
  const arm = (from, [x, y, ...elbow]) => {
    const bend = elbow.length ? elbow : [(from[0] + x) / 2 + Math.sign(from[0]) * 2.5, (from[1] + y) / 2 + 2];
    b.part(() => { b.limb(...from, ...bend, 6, 5.5, wear.sleeve); b.limb(...bend, x, y, 5.5, 5, wear.sleeve); });
    b.part(() => b.oval(x, y, 3.2, 3.1, wear.hand));
  };
  if (wear.cape) b.part(() => b.shape(how.sit ? [-8, -26, 6, -26, 8, -12, -13, -11] : [-8, -26, 6, -26, 9, -6, -17, -4], wear.cape));
  arm([7, -22], pose.far);
  if (!how.sit && !wear.robe) {
    for (const at of [4.5, -4.5]) { p.part(() => p.rect(at - 3, -9, 6, 7, wear.leg)); p.part(() => { p.oval(at + 1, -2, 5, 3, wear.boot); p.rect(at - 4, -2, 10, 2, wear.boot[wear.boot.length - 1]); }); }
  } else if (!how.sit) p.part(() => { p.oval(5, -1.5, 5, 2.5, wear.boot); p.oval(-5, -1.5, 5, 2.5, wear.boot); });
  b.part(() => { b.shape(wear.robe ? [-8, -26, 8, -26, 13, -2, -13, -2] : [-8, -26, 8, -26, 11, -7, -11, -7], wear.coat); b.oval(0, -24, 8.5, 4, wear.coat); });
  if (who === 'knight') { b.rect(-9, -13, 18, 2, 'N'); b.part(() => b.rect(-2, -14, 5, 4, 'yY')); }
  if (who === 'badger') { b.limb(-8, -24, 9, -10, 2.4, 2.4, 'nN'); }
  if (who === 'dog') { b.part(() => { b.shape([-8, -28, 10, -28, 3, -19], 'ub'); }); }
  if (who === 'fox') { b.rect(-10, -13, 20, 2, 'N'); }
  // Sitting down, the soles of the boots come first.
  if (how.sit) for (const side of [-1, 1]) { p.part(() => p.limb(side * 5, -3, side * 9, -2.5, 6, 6, wear.leg)); p.part(() => p.oval(side * 11 + 0.5, -4, 3.9, 5, wear.boot)); p.oval(side * 11 + 1, -4, 1.8, 3, wear.boot[wear.boot.length - 1]); }
  top(b.at(0, -25), who, how);
  if (held) held(b);
  arm([-8, -22], pose.near);
  return p;
};

/** Only the head, for a window or a picture in a frame. */
export const head = (paper, who, x, y, how = {}) => top(new Pen(paper, x, y, how.size || 1, how.flip), who, how);
