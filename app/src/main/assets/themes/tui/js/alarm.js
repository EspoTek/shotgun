// An alarm is ringing. Whatever else is going on, this is what the driver needs: what it is for, and a way to stop it.
import { grid } from './grid.js';
import { h } from './page.js';
import { icon } from './icon.js';
import { shifty } from './shifty.js';
import { write } from './text.js';

export const alarm = {
  name: 'scene',

  key: ({ alarm: { label } }) => `alarm ${label}`,

  build(page, { alarm: { label } }) {
    page.el.classList.add('alarm', 'choices');
    page.el.style.setProperty('--bar', 1.5);
    const words = h('p');
    write(words, label, { cols: grid.cols - 1, rows: 6, sizes: [3, 2, 1.5] });
    const perch = h('i.perch');
    page.el.append(h('div.top', {}, words), perch, h('div.bar', {}, h('button.key.solid.go', { do: 'stopAlarm' }, h('span.again', {}, icon('alarm'), h('b.x3', {}, 'stop')))));
    page.up = () => shifty.go(perch, 'startled');
    return () => {};
  },
};
