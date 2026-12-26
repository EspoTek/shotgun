// The few words that are the theme's own. Everything else on screen comes from the car.

export const dressing = 'Dress up as…';
export const quiet = 'I’m all ears!';
export const nothing = 'All done!';
export const title = names => (names.length ? `${names[0]}’s party!` : 'Sprinkle Party!');
const all = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0]);
export const birthday = names => `Happy birthday${names.length ? ` ${all(names)}` : ''}!`;

const cheers = ['Hooray', 'High five', 'Yippee', 'Woo-hoo', 'Nice one', 'You rock'];
/** A shout-out for one of the children, and only the name for where that is too long. Which it is goes by what was done, so it stays the same while that is shown. */
export const cheer = (names, done) => {
  const n = [...done].reduce((sum, letter) => sum + letter.codePointAt(0), 0), what = cheers[n % cheers.length], name = names[n % names.length];
  return names.length ? [`${what}, ${name}!`, `${name}!`] : [`${what}!`];
};

export const names = text => text.split(',').map(n => n.trim()).filter(Boolean);
