// What Shifty says once he has been tapped more than enough, on the phone: in lights, in the middle of the screen, then home again.
import { LIGHT_MS, Lights } from './lights.js';
import { grid, lampFor } from './grid.js';
import { h } from './page.js';
import { shifty } from './shifty.js';

export const PARTY_MS = 3000;

export const party = {
  name: 'party',

  key: () => 'party',

  build(page, state, { egg }) {
    const panel = h('div.panel');
    const perch = h('i.perch.out', { 'data-calves': 3 });
    page.el.append(h('div.top', {}, perch), panel);
    page.up = () => {
      const lamp = lampFor(grid.cols, 50);
      const lights = new Lights(panel, Math.floor(grid.cols / lamp), 20, lamp);
      page.draw(LIGHT_MS, (part) => lights.poster(egg.lights, egg.behind, part));
      shifty.go(perch, 'cheer');
    };
    return () => {};
  },
};
