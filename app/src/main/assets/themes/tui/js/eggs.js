// Things worth finding. Each says two words in lights, of eight letters at most, over a picture of its own (posters.js), when what was
// said or is playing calls for it. `heard` and `song` are looked for in the driver's words and in the title and artist.

const EGGS = [
  { heard: /\b(shifty|tapir|good boy|good tapir)\b/i, lights: ['GOOD', 'TAPIR'], behind: 'confetti', says: 'oh, you' },
  { heard: /\borphin(y|ey|ee)\b/i, lights: ['ORPHINY', 'ORPHINY'], behind: 'fireworks', says: 'you called?' },
  { heard: /\bsudo\b/i, lights: ['NICE', 'TRY'], behind: 'code', says: 'you’re not root' },
  { heard: /open the pod bay doors/i, lights: ['SORRY', 'DAVE'], behind: 'eye', says: 'I can’t do that' },
  { heard: /\b(hello|hi|hey) there\b/i, lights: ['GENERAL', 'KENOBI'], behind: 'stars', says: '…' },
  { heard: /\b(do a flip|roll over)\b/i, lights: ['TA', 'DAA'], behind: 'curtain', pose: 'belly', says: 'ta-daa' },
  { heard: /good ?night/i, lights: ['NIGHT', 'NIGHT'], behind: 'stars', pose: 'asleep' },
  { song: /eye of the tiger/i, lights: ['EYE OF', 'TAPIR'], behind: 'eye' },
  { song: /lion sleeps tonight/i, lights: ['TAPIR', 'SLEEPS'], behind: 'aurora', pose: 'asleep' },
  { song: /thunderstruck|ac\/dc|acdc|\bthunder\b|riders on the storm/i, lights: ['THUNDER', 'TAPIR'], behind: 'storm', pose: 'startled' },
  { song: /\bafrica\b|\brain\b|umbrella|stormy/i, lights: ['BLESS', 'RAINS'], behind: 'rain' },
  { song: /starman|space oddity|bowie|rocket ?man|life on mars|interstellar/i, lights: ['GROUND', 'CONTROL'], behind: 'warp' },
  { song: /never gonna give you up|rick astley/i, lights: ['NEVER', 'GONNA'], behind: 'curtain' },
  { song: /let it (go|snow)|jingle bell|white christmas|mariah carey/i, lights: ['SNOWED', 'IN'], behind: 'snow' },
  { song: /pinball wizard/i, lights: ['WIZARD', 'JACKPOT'], behind: 'confetti' },
  { song: /enter sandman/i, lights: ['ENTER', 'TAPIR'], behind: 'stars' },
  { song: /matrix|spybreak|clubbed to death/i, lights: ['WAKE UP', 'NEO'], behind: 'code' },
  { song: /the final countdown/i, lights: ['FINAL', 'COUNT'], behind: 'fireworks' },
  { song: /baby shark/i, lights: ['BABY', 'TAPIR'], behind: 'rain' },
  { song: /disco|stayin.? alive|bee gees|daft punk/i, lights: ['TAPIR', 'FEVER'], behind: 'burst' },
];

/** The one for an outcome, or null: nearly always. */
export function eggFor({ heard, command }, media) {
  const song = command?.kind === 'music' ? `${command.subject} ${media ? `${media.title} ${media.artist}` : ''}` : '';
  return EGGS.find((egg) => egg.heard?.test(heard) || (song && egg.song?.test(song))) ?? null;
}

/** What Shifty has in lights beside him when nothing needs you: ORPHINY, as in t3tui, but for a few days. */
export function signFor(now) {
  const [month, day] = [now.getMonth() + 1, now.getDate()];
  if (month === 1 && day === 1) return String(now.getFullYear());
  if (month === 4 && day === 27) return 'MY DAY'; // World Tapir Day
  return 'ORPHINY';
}

/** He has been tapped more than enough. */
export const POKED = { lights: ['ORPHINY', 'ORPHINY'], behind: 'fireworks' };
