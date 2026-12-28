// The few words that are the theme's own. Everything else on screen comes from the car.

export const quiet = 'I’m all ears!';
export const nothing = 'All done!';

const names = text => text.split(',').map(n => n.trim()).filter(Boolean);
const all = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0]);
/** What the party is called when it says hello, by the knobs. */
export const title = ({ child, birthday }) => {
  const who = names(child);
  if (birthday) return `Happy birthday${who.length ? ` ${all(who)}` : ''}!`;
  return who.length ? `${who[0]}’s party!` : 'Sprinkle Party!';
};
