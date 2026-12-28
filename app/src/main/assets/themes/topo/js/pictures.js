// The drawings that stand on the map: the fire, the trig point, a compass, a flag, a hazard mark, a pencil. All in the inks of css/inks.css.
const { car } = window;

const draw = (size, inside, box = `0 0 ${size} ${size}`) => `<svg viewBox="${box}">${inside}</svg>`;
/** One of the app's icons inside a drawing. */
const icon = (name, x, y, size, kind = 'mic') => car.icon(name).replace('<svg ', `<svg class="${kind}" x="${x}" y="${y}" width="${size}" height="${size}" `);

const FIRE = 'M84 4C88 30 128 46 130 88C131 116 110 134 80 134C50 134 29 116 30 88C31 66 46 58 46 38C58 44 64 54 65 64C74 48 68 24 84 4Z';
const LOGS = '<g class="log"><rect x="22" y="126" width="116" height="16" rx="7" transform="rotate(11 80 134)"/><rect x="22" y="126" width="116" height="16" rx="7" transform="rotate(-11 80 134)"/></g>';

/** The camp fire. The light in it is the mark that shows the driver is heard (data-meter), and a layer of its own, so that nothing round it is painted again. */
export const fire = () => `${draw(160, `<path class="halo" d="${FIRE}"/>${LOGS.replace('"log"', '"halo"')}<path class="fire" d="${FIRE}"/>`)}
  <div class="light" data-meter><svg viewBox="36 12 88 118"><path d="M82 34C90 54 116 68 116 96C116 116 100 128 80 128C60 128 44 116 44 96C44 82 52 76 56 66C62 70 66 74 68 80C76 68 76 50 82 34Z"/></svg></div>
  ${draw(160, LOGS + icon('mic', 47, 60, 66))}`;

/** A trig point as maps mark it: a triangle. The light in it does what the one in the fire does. */
export const trig = () => `${draw(160, '<path class="halo" d="M80 8L154 144H6Z"/><path class="stone" d="M80 8L154 144H6Z" stroke="var(--ink)" stroke-width="8" stroke-linejoin="round"/><path class="line" d="M80 28L138 136H22Z"/>')}
  <div class="light peak" data-meter><svg viewBox="26 34 108 98"><path d="M80 46L126 132H34Z"/></svg></div>
  ${draw(160, icon('mic', 49, 70, 62))}`;

/** Headphones for either of them, while music plays. The tip of the flame, or of the triangle, sticks out over the band. */
export const phones = low => {
  const band = `M24 ${84 + low}C24 ${34 + low} 46 ${16 + low} 80 ${16 + low}S136 ${34 + low} 136 ${84 + low}`, cups = [12, 126].map(x => `<rect x="${x}" y="${72 + low}" width="22" height="42" rx="9"/>`).join('');
  return draw(160, `<g class="phones round"><path d="${band}"/>${cups}</g><g class="phones"><path d="${band}"/>${cups}</g>`);
};

/** A leaf of the notebook one takes along on a walk, written on in pencil: 100 wide and 112 high, from 0,0. */
const leaf = done => `<rect class="under" x="4" y="5" width="100" height="112" rx="5"/><rect class="leaf" width="100" height="112" rx="5"/><path class="ruled" d="M8 38H92M8 58H92M8 78H92M8 98H92"/>
  <path class="wire" d="M14-7V12M32-7V12M50-7V12M68-7V12M86-7V12"/><path class="written" d="M14 34q7-9 13-1t13-1 12 1 13-2 12 1 9-2M14 54q6-8 12-1t14-1 12 0 11-1M14 74q8-8 14-1t12-1${done ? '' : ' 13 1 13-1 12 1M14 94q6-8 13-1t12-1'}"/>${done ? '<path class="ticked" d="M46 82L60 98L92 58"/>' : ''}`;
/** It lies on the map while the note is read out. */
export const notebook = () => draw(200, `<g class="notebook" transform="translate(34 26) rotate(-7 50 56) scale(1.32)">${leaf(false)}</g>`);

/** A walker's compass. Its needle points where `bearing` says, in degrees. By night its marks shine, as the paint on a real one does. */
export function compass(bearing) {
  const marks = Array.from({ length: 12 }, (_, n) => (n ? `<path class="tick" d="M0-186V-160" transform="rotate(${n * 30})"/>` : '<text class="point" y="-154">N</text>')).join('');
  return draw(400, `<circle class="bezel" r="198"/>${marks}<circle class="floor" r="142"/>
    <g transform="rotate(${bearing})"><g class="needle"><path class="south" d="M0 134L30 0H-30Z"/><path class="north" d="M0-134L30 0H-30Z"/><circle class="hub" r="18"/></g></g>`, '-200 -200 400 400');
}

/** A flag, or a leaf of the notebook for one, with its foot in the middle of the drawing: that is where the summit is. */
export const flag = isNote => draw(200, `<rect class="pole" x="95" y="-104" width="9" height="214" rx="4"/><circle class="pole" cx="99.5" cy="-106" r="9"/>
  ${isNote ? `<g class="hoist notebook" transform="translate(108 -92) rotate(3) scale(1.12)">${leaf(true)}</g>` : `<g class="hoist"><path class="cloth" d="M104-94C134-108 160-82 190-92C204-96 214-100 222-104V6C210 12 200 14 190 16C160 26 134 0 104 14Z"/><path class="fold" d="M150-94C160-90 170-88 180-90V18C168 20 158 14 150 12Z"/><path class="tickmark" d="M132-42L156-16L198-68"/></g>`}`);

export const hazard = () => draw(400, `<path class="sign" d="M200 14L386 200L200 386L14 200Z"/><path class="edge" d="M200 40L360 200L200 360L40 200Z"/>${icon('alarm', 104, 100, 192, 'bell')}`);

export const pencil = () => `<div class="pencil"><svg viewBox="0 0 400 56" preserveAspectRatio="none"><path class="bare" d="M4 28L74 2V54Z"/><path class="lead" d="M4 28L26 20V36Z"/>
  <path class="lit" d="M74 2C66 8 66 14 72 19H400V2Z"/><path class="side" d="M72 19C64 26 64 32 72 37H400V19Z"/><path class="shaded" d="M72 37C66 43 66 48 74 54H400V37Z"/></svg></div>`;

export const barrier = () => '<div class="post"></div><div class="post"></div><div class="bar"></div>';
