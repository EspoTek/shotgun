// An alarm is ringing. Whatever else is going on, this is what the driver needs: the time, and a way to stop it.
import { Lights } from './lights.js';
import { fit } from './text.js';
import { grid } from './grid.js';
import { h } from './page.js';
import { icon } from './icon.js';
import { rule } from './talk.js';
import { shifty } from './shifty.js';
import { signWidth } from './letters.js';

export const alarm = {
  name: 'alarm',

  key: ({ alarm: { label } }) => `alarm ${label}`,

  build(page, state) {
    const { cols } = grid;
    const panel = h('div.panel');
    const perch = h('i.perch');
    const { size, lines } = fit(
      state.alarm.label,
      document.documentElement.dataset.orient === 'landscape' ? cols - 30 : cols,
      4,
      grid.shape === 'split' ? [2, 1] : [3, 2, 1],
    );
    page.el.append(
      rule('⏺', 'alarm'),
      h('div.stage', {}, panel, h(`p.label.x${size}`, {}, lines.join('\n')), perch),
      h('button.stop', { do: 'stopAlarm' }, h('span', {}, icon('alarm', 16), h('b.x3', {}, 'STOP'))),
    );
    page.tick = () => {
      const now = car.time();
      panel.replaceChildren();
      new Lights(panel, signWidth(now) + 2, 9).sign(now);
    };
    page.tick();
    page.up = () => shifty.go(perch, 'startled');
    return () => {};
  },
};
