// What the story says about it. The plain fact is always told first, and larger; these are the line under it.
// A capitalised word is a thing in the game. {A} is the app, {S} who or what it was about, {Y} the hero.

const WORKING = {
  music: '{Y} used PLAY!', message: '{Y} whistled for a PIGEON.', call: '{Y} blew the HORN.', navigate: '{Y} unfolded the MAP. All of it.', bible: '{Y} opened the OLD BOOK.', note: '{Y} sharpened the QUILL.',
  thread: '{Y} cast SUMMON CODER!', gemini: '{Y} gazed into the ORB.', alarm: '{Y} wound up the CLOCK.', theme: '{Y} rummaged in the WARDROBE.',
};
const DONE = {
  music: '{Y} used PLAY! It’s super effective.', message: '{S} gained 1 LETTER!', call: 'The HORN was heard afar!', navigate: 'A new QUEST is on the MAP!', bible: 'The party’s WISDOM rose!', note: 'The NOTE was put in the BAG.',
  thread: 'A CODER joined the party!', gemini: 'The ORB has spoken.', alarm: 'The CLOCK is armed. And legged.', theme: '{Y} changed outfits!',
};
const FAILED = {
  music: '{A} fled…', message: 'The PIGEON would rather not.', call: 'The HORN is full of bees.', navigate: 'The MAP is upside down.', bible: 'The OLD BOOK stayed shut.', note: 'The QUILL snapped.',
  thread: 'The CODER is at lunch.', gemini: 'The ORB is cloudy.', alarm: 'The CLOCK bit back.', theme: 'The WARDROBE is stuck.',
};
const SAID = { note: 'The NOTE was put in the BAG.' };

/** What the story makes of this moment, or '' if there is nothing to add. */
export const wit = ({ phase, prompt, heard, options, command }, { silly, name }) => {
  const kind = command && command.kind;
  const asks = options.length === 2 && options.some(o => /^yes$/i.test(o));
  const line = {
    listening: prompt ? (asks ? 'The TROLL is waiting.' : 'Speak up, {Y}!') : heard ? '' : 'The party is all ears.',
    working: WORKING[kind] || '{Y} is up to something…',
    speaking: prompt ? (asks ? 'A TROLL blocks the way!' : 'The TROLL would like to know.') : SAID[kind] || DONE[kind] || '',
    done: DONE[kind] || '{Y} did it!',
    failed: kind ? FAILED[kind] : '{Y} tripped over the words.',
  }[phase] || '';
  if (silly === 'none' || (silly === 'some' && phase !== 'done' && phase !== 'failed')) return '';
  const app = command && command.app, subject = command && command.subject;
  if ((line.includes('{A}') && !app) || (line.includes('{S}') && !subject)) return phase === 'failed' ? 'But nothing happened!' : '{Y} did it!'.replace('{Y}', name);
  return line.replace('{Y}', name).replace('{A}', app).replace('{S}', subject);
};

export const prompt = ({ silly, name }) => (silly === 'none' ? 'Tap and talk' : `What will ${name} do?`);
export const appeared = ({ silly }) => (silly === 'none' ? '' : 'A wild ALARM appeared!');
export const unwritten = ({ silly }) => (silly === 'none' ? 'Nothing yet.' : 'Every legend starts somewhere.');
