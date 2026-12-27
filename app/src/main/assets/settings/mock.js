// The app, for this page opened in a browser: tools/preview.py serves it at /settings/. Nothing here is real, or kept.
// ?missing shows a phone where nothing is allowed yet, ?set one with the accounts saved, ?offer a .zip opened in another app, ?window=30,16,1 its bars and text size.
const ask = new URLSearchParams(location.search);
const themes = (await (await fetch('/themes.json')).json()).map(manifest => ({ manifest, builtIn: true, knobs: {} }));
const later = (ms = 0) => new Promise(done => setTimeout(done, ms));
const no = why => { throw new Error(why); };
const fresh = theme => Object.fromEntries(theme.manifest.knobs.map(k => [k.id, k.default ?? null]));
themes.forEach(t => { t.knobs = fresh(t); });

const off = ask.has('missing');
let state = {
  themes, theme: (themes.find(t => t.manifest.id === ask.get('theme')) || themes.at(-1)).manifest.id,
  shortcuts: [
    { id: 'music', icon: 'music', label: 'Music', say: 'play' },
    { id: 'message', icon: 'message', label: 'Message', say: 'send a message' },
    { id: 'navigate', icon: 'navigate', label: 'Directions', say: 'navigate' },
    { id: 'bible', icon: 'bible', label: 'Bible', say: 'play a Bible verse' },
    { id: 'note', icon: 'note', label: 'Note', say: 'take a note' },
    { id: 'gemini', icon: 'gemini', label: 'Gemini', say: 'Gemini' },
  ],
  mostShortcuts: 12, overMap: 'bar',
  permits: { nearby: !off, car: !off, microphone: !off, notifications: !off, notificationAccess: !off, overApps: !off, shizuku: off ? 'missing' : ask.get('shizuku') || 'ready' },
  car: { name: ask.has('connected') ? 'Pioneer DMH-Z5350BT' : null, trouble: null, until: off ? null : '18 March 2027', rival: off ? 'AARE' : null, inVpn: off }, hasLinkToken: ask.has('set'), hasT3Webhook: ask.has('set'), version: '1.0',
};

const find = id => state.themes.find(t => t.manifest.id === id);
const change = (id, knobs) => { state = { ...state, themes: state.themes.map(t => (t.manifest.id === id ? { ...t, knobs: { ...t.knobs, ...knobs } } : t)) }; };
const pick = accept => new Promise(done => { const el = document.createElement('input'); el.type = 'file'; el.accept = accept; el.onchange = () => done(el.files[0]); el.click(); });

const does = {
  use: id => { state = { ...state, theme: id }; },
  knob: ({ theme, knob, value }) => change(theme, { [knob]: value }),
  resetKnobs: id => change(id, fresh(find(id))),
  pickPicture: ({ theme, knob }) => { pick('image/*').then(file => { change(theme, { [knob]: URL.createObjectURL(file) }); push(); }); },
  clearPicture: ({ theme, knob }) => change(theme, { [knob]: null }),
  pickTheme: () => { pick('.zip').then(() => tell({ failed: 'A browser can’t add one. The app can.' })); },
  takeOffer: () => no('A browser can’t add one. The app can.'),
  fetchTheme: async address => { await later(1200); no(address.startsWith('https://') ? 'There is no theme there.' : 'The address has to start with “https://”.'); },
  copyTheme: () => no('A browser can’t copy one. The app can.'),
  shareTheme: () => {},
  removeTheme: id => { state = { ...state, themes: state.themes.filter(t => t.manifest.id !== id) }; },
  shortcuts: list => { state = { ...state, shortcuts: list }; },
  overMap: how => { state = { ...state, overMap: how }; },
  allow: what => { if (what in state.permits) state = { ...state, permits: { ...state.permits, [what]: what === 'shizuku' ? 'ready' : true } }; else if (what === 'rival') state = { ...state, car: { ...state.car, rival: null } }; },
  linkToken: value => { state = { ...state, hasLinkToken: value !== '' }; },
  t3Webhook: value => { if (value && !value.startsWith('https://')) no('That isn’t a web address. It has to start with “https://”.'); state = { ...state, hasT3Webhook: value !== '' }; },
  tryLinkToken: async () => { await later(900); return 214; },
  sheet: () => {},
};

const tell = message => bridge.onmessage({ data: JSON.stringify(message) });
const push = () => tell({ now: state });

export const bridge = {
  onmessage: null,
  async postMessage(text) {
    await later();
    const message = JSON.parse(text);
    if (message.hello) {
      const [top, bottom, size] = (ask.get('window') || '0,0,1').split(',').map(Number);
      tell({ window: { top, bottom, text: size } });
      push();
      if (ask.has('offer')) tell({ offer: 'midnight-drive.zip' });
      if (ask.has('open')) tell({ open: ask.get('open') });
      return;
    }
    try {
      const value = await does[message.do](message.arg);
      push();
      tell({ reply: message.id, value: value ?? null, error: null });
    } catch (e) {
      tell({ reply: message.id, value: null, error: e.message });
    }
  },
};
