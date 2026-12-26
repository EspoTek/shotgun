// The colours. Each scene is printed in two inks, a dark one and a bright one. By day the bright one is the paper and the dark one the
// type; at night it is the other way round, and both are seen in less light. So the scene keeps its colour, and nobody is dazzled.
const SCENES = ['idle', 'listening', 'working', 'speaking', 'done', 'failed', 'alarm'];

const PALETTES = {
  //            idle                    listening               working                 speaking                done                    failed                  alarm
  signal:    ['#0f1a7a', '#96adff', '#6a1d00', '#ff9a26', '#5c0852', '#ffaef2', '#004c5e', '#4be6fa', '#1d4900', '#a6f03f', '#1b1416', '#ff5d55', '#8a0030', '#ffe536'],
  ink:       ['#17309c', '#ffbccd', '#6c1a00', '#ff9d42', '#0f3546', '#ffdc3d', '#570f73', '#8fdcff', '#064c2c', '#74e79b', '#141414', '#ff5347', '#97081f', '#fff3c4'],
  seventies: ['#2c1c12', '#f7cb45', '#5e1b00', '#fc9447', '#5e1244', '#f7b0cd', '#0c3c50', '#8ed0e6', '#2c4206', '#a9ce4e', '#1c1310', '#f2614b', '#8c0f2e', '#fff0c4'],
  lido:      ['#064259', '#8ee9ef', '#573800', '#ffd03c', '#730c3e', '#ffa8ce', '#1a2790', '#a6baff', '#0b4a22', '#7fe077', '#2a1822', '#ff6d55', '#a30d20', '#ffe9d6'],
  slate:     ['#22292e', '#dbe0dd', '#523000', '#efb040', '#3e2359', '#c9a9ee', '#06404c', '#7cc6d3', '#264810', '#aed97a', '#2b1210', '#ec7f6c', '#7a0f26', '#ffe0a8'],
};

// How much light a colour gives, 0 to 1: at night a bright ink gives no more than NIGHT, and a dark one no more than DARK. The one can
// still be read on the other: that is at least 5.5 to 1. An alarm may be louder.
const NIGHT = .48, DARK = .036, ALARM = .62;
const rgb = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
export const light = hex => { const [r, g, b] = rgb(hex); return .2126 * r + .7152 * g + .0722 * b; };
/** The same colour, with so many times the light. */
const dimmed = (hex, times) => `#${rgb(hex).map(c => Math.round((c * times) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('')}`;
/** A colour, or several that go together, as they are seen at night. */
export const atNight = (colours, most = NIGHT) => { const times = Math.min(1, most / Math.max(...colours.map(light))); return colours.map(c => dimmed(c, times)); };

/** The two inks of a scene. */
export function inks(palette, scene, night) {
  const at = SCENES.indexOf(scene) * 2;
  if (at < 0) throw new Error(`There are no colours for a scene "${scene}"`);
  const [dark, bright] = PALETTES[palette].slice(at, at + 2);
  return night ? { dark: atNight([dark], DARK)[0], bright: atNight([bright], scene === 'alarm' ? ALARM : NIGHT)[0] } : { dark, bright };
}
