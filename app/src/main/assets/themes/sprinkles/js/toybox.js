// The dressing-up box: the other themes, and what was done lately. It covers the home screen, so that home
// itself can stay simple.

const el = document.getElementById('toybox');
let page = 0;

const put = (tag, className, parent, text) => {
  const one = document.createElement(tag);
  one.className = className;
  if (text !== undefined) one.textContent = text;
  parent.append(one);
  return one;
};
const box = (kind, parent) => { const shape = document.createElement('ink-shape'); shape.setAttribute('kind', kind); parent.append(shape); };

/** What was done lately, as stickers. Not every one has a subject. */
export const stickers = (parent, recent) => {
  parent.textContent = '';
  recent.slice(0, 3).forEach(r => {
    const one = put('div', 'sticker', parent);
    box('card', one);
    put('i', '', one).innerHTML = car.icon(r.ok ? r.kind : 'warning');
    put('span', '', one, r.subject || r.text || r.label);
  });
};

export const isOpen = () => 'toybox' in document.body.dataset;

export const draw = (state, act) => {
  el.textContent = '';
  const at = innerWidth > innerHeight ? 6 : innerHeight > 640 ? 6 : 4;         // how many fit
  const others = state.themes.filter(t => t.id !== state.theme.id), pages = Math.max(1, Math.ceil(others.length / at));
  page %= pages;
  const list = put('div', 'themes', el);
  list.style.setProperty('--many', Math.min(3, others.length));
  others.slice(page * at, page * at + at).forEach(theme => {
    const one = put('button', 'bean theme', list);
    box('card', one);
    const sweet = put('i', 'swatch', one), n = theme.swatch.length;
    sweet.style.background = `linear-gradient(105deg, ${theme.swatch.map((c, k) => `${c} ${k / n * 100}% ${(k + 1) / n * 100}%`).join(', ')})`;
    put('span', '', one, theme.name);
    one.onclick = () => act('theme', theme.id);
  });
  stickers(put('div', 'lately', el), state.recent);
  const foot = put('div', 'foot', el);
  const button = (icon, label, does) => { const b = put('button', 'bean', foot); box('bean', b); put('i', '', b).innerHTML = car.icon(icon); put('span', '', b, label); b.onclick = does; };
  if (pages > 1) button('next', 'More', () => { page++; draw(state, act); });
  if (state.surface === 'car') button('car', 'Leave', () => act('leave'));
  foot.hidden = !foot.children.length;
};

export const open = (state, act) => { page = 0; draw(state, act); document.body.dataset.toybox = ''; };
export const close = () => { delete document.body.dataset.toybox; };
