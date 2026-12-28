// A made-up car, for a theme opened in a browser. shotgun.js loads this when there is no app behind it.
// ?scene=listening&night=off&surface=phone picks how it starts; the preview page sends the same by postMessage.
window.shotgunMock = (location, manifest) => {
  'use strict';
  const ask = new URLSearchParams(location.search);
  const id = location.pathname.split('/').filter(Boolean).at(-2) || 'theme';
  const bridge = { onmessage: null, postMessage: m => heard(JSON.parse(m)) };
  const tell = m => setTimeout(() => bridge.onmessage && bridge.onmessage({ data: JSON.stringify(m) }), 0);

  const app = pkg => `/_app/${pkg}.png`;
  const NEWPIPE = { app: 'NewPipe', appIcon: app('org.schabi.newpipe.debug') };
  const WHATSAPP = { app: 'WhatsApp', appIcon: app('com.whatsapp') };
  const MAPS = { app: 'Google Maps', appIcon: app('com.google.android.apps.maps') };
  const BIBLE = { app: 'Bible', appIcon: app('com.sirma.mobile.bible.android') };
  const GEMINI = { app: 'Gemini', appIcon: app('com.google.android.apps.bard') };
  const T3 = { app: 'T3 Code', appIcon: app('com.t3tools.t3code') };
  const NONE = { app: null, appIcon: null };
  const command = (kind, label, from, subject = '') => ({ kind, label, ...from, subject });

  const song = { ...NEWPIPE, title: 'Sultans of Swing', artist: 'Dire Straits', art: '/_art/sultans.svg', playing: true, position: 61000, duration: 348000, at: Date.now() };
  const quiet = { phase: 'idle', heard: '', prompt: null, text: '', options: [], command: null };
  const ago = minutes => Date.now() - minutes * 60000;

  const base = {
    surface: ask.get('surface') || 'car',
    night: ask.get('night') !== 'off',
    voice: quiet,
    media: song,
    nav: null,
    alarm: null,
    message: null,
    phone: { battery: 65, charging: false, clock24: false },
    warnings: [],
    theme: { id, name: id, knobs: Object.fromEntries(manifest.map(k => [k.id, k.default === undefined ? null : k.default])) },
    themes: [
      { id: 'tui', name: 'Terminal', about: 'Green on black, and a tapir.', swatch: ['#000000', '#28fe14', '#ffc107'] },
      { id: 'everyday', name: 'Everyday', about: 'Calm and clear.', swatch: ['#f4efe6', '#2f5d50', '#e2a15b'] },
      { id: 'sprinkles', name: 'Sprinkle Party', about: 'For the back seat.', swatch: ['#ff5fa2', '#ffd23f', '#3ec9ff', '#8bff8b'] },
    ],
    shortcuts: [
      { id: 'music', icon: 'music', label: 'Music', say: 'play' },
      { id: 'message', icon: 'message', label: 'Message', say: 'send a message' },
      { id: 'navigate', icon: 'navigate', label: 'Directions', say: 'navigate' },
      { id: 'bible', icon: 'bible', label: 'Bible', say: 'play a Bible verse' },
      { id: 'note', icon: 'note', label: 'Note', say: 'take a note' },
      { id: 'gemini', icon: 'gemini', label: 'Gemini', say: 'Gemini' },
    ],
    recent: [
      { kind: 'music', label: 'Music', subject: 'Sultans of Swing', text: 'Sultans of Swing', ok: true, at: ago(2) },
      { kind: 'message', label: 'WhatsApp to Mum', subject: 'Mum', text: "I'm running ten minutes late", ok: true, at: ago(14) },
      { kind: 'note', label: 'Note', subject: 'Ring the plumber on Monday', text: 'Ring the plumber on Monday', ok: true, at: ago(31) },
      { kind: 'gemini', label: 'Gemini', subject: '', text: "Gemini didn't listen.", ok: false, at: ago(45) },
      { kind: 'navigate', label: 'Google Maps', subject: 'Bunnings', text: 'Bunnings', ok: true, at: ago(70) },
    ],
  };

  const SEND = "WhatsApp to Mum: I'm running ten minutes late. Send it?";
  const LONG = 'Remember to ring the plumber on Monday about the hot water, and ask whether the part he ordered last time was ever returned, because the shop has rung twice and says it is still on our account, and also find out if he can do the gutters at the back while he is here.';
  const NOTE = 'Ring the plumber on Monday';
  const PLAYLISTS = ['Road trip', 'Sunday morning', 'Kids in the back', 'Dad rock', 'Christmas', 'More'];
  /** What each scene changes. */
  const scenes = {
    idle: {},
    fresh: { media: null, recent: [], warnings: [] },
    paused: { media: { ...song, playing: false, art: null } },
    hearing: { voice: { ...quiet, phase: 'listening' } },
    listening: { voice: { ...quiet, phase: 'listening', heard: 'play sultans of' } },
    working: { voice: { ...quiet, phase: 'working', heard: 'play sultans of swing', text: 'Finding Sultans of Swing…', command: command('music', 'Music', NEWPIPE, 'Sultans of Swing') } },
    done: { voice: { ...quiet, phase: 'done', heard: 'play sultans of swing', text: 'Sultans of Swing', command: command('music', 'Music', NEWPIPE, 'Sultans of Swing') } },
    question: { voice: { ...quiet, phase: 'speaking', heard: "tell mum i'm running ten minutes late", prompt: SEND, text: SEND, options: ['Yes', 'No'], command: command('message', 'WhatsApp to Mum', WHATSAPP, 'Mum') } },
    asking: { voice: { ...quiet, phase: 'listening', prompt: SEND, text: SEND, options: ['Yes', 'No'], command: command('message', 'WhatsApp to Mum', WHATSAPP, 'Mum') } },
    where: { voice: { ...quiet, phase: 'listening', prompt: 'Where to?', text: 'Where to?', command: command('navigate', 'Google Maps', MAPS) } },
    sent: { voice: { ...quiet, phase: 'done', text: 'Sent.', command: command('message', 'WhatsApp to Mum', WHATSAPP, 'Mum') } },
    noted: { voice: { ...quiet, phase: 'speaking', heard: NOTE.toLowerCase(), text: `Saved: ${NOTE}`, command: command('note', 'Note', NONE, NOTE) } },
    saved: { voice: { ...quiet, phase: 'done', heard: NOTE.toLowerCase(), text: `Saved: ${NOTE}`, command: command('note', 'Note', NONE, NOTE) } },
    failed: { voice: { ...quiet, phase: 'failed', heard: 'play sultans of swing', text: "NewPipe didn't play Sultans of Swing.", command: command('music', 'Music', NEWPIPE, 'Sultans of Swing') } },
    unheard: { voice: { ...quiet, phase: 'failed', text: "I didn't catch that." } },
    bible: { voice: { ...quiet, phase: 'working', heard: 'play john 3 16', text: 'Finding John 3:16…', command: command('bible', 'Bible', BIBLE, 'John 3:16') } },
    gemini: { voice: { ...quiet, phase: 'working', heard: 'gemini turn on the lights', text: 'Listening…', command: command('gemini', 'Gemini', GEMINI, '') } },
    thread: { voice: { ...quiet, phase: 'done', text: 'T3 thread started: fix the login page', command: command('thread', 'T3', T3, 'fix the login page') } },
    themes: { voice: { ...quiet, phase: 'listening', prompt: 'Which theme?', text: 'Which theme?', options: ['Terminal', 'Everyday', 'Sprinkle Party'], command: command('theme', 'Theme', NONE) } },
    alarm: { alarm: { label: 'Get up' } },
    songs: { voice: { ...quiet, phase: 'listening', prompt: 'Which one?', text: 'Which one?', options: ['Play all of it', 'Dire Straits - Sultans Of Swing', 'Toto - Africa', 'Smooth Jazz Saxophone Music - Cool Cafe…', 'Daft Punk - Harder, Better, Faster, Stronger', 'More'], command: command('music', 'Playlist', NEWPIPE, 'Road trip') } },
    calling: { voice: { ...quiet, phase: 'speaking', heard: 'call mum', text: 'Calling Mum.', command: command('call', 'Call', NONE, 'Mum') } },
    letter: { message: { app: 'WhatsApp', appIcon: '/_app/com.whatsapp.png', from: 'Mum', text: 'Can you pick up milk on the way home?' } },
    letters: { nav: { ...MAPS, title: '400 m', text: 'Turn right onto Smith Street' }, message: { app: 'Telegram', appIcon: '/_app/org.telegram.messenger.png', from: 'Aunt Philippa in The Whole Extended Family Christmas Lunch', text: 'We’re doing it at ours this year after all, so bring a salad, folding chairs if you have any, and something for the kids to do in the afternoon because the pool is still green and the…' } },
    nav: { nav: { ...MAPS, title: '400 m', text: 'Turn right onto Smith Street' } },
    low: { phone: { battery: 14, charging: false, clock24: false } },
    charging: { phone: { battery: 100, charging: true, clock24: false } },
    warning: { warnings: ['Shizuku is off, so there is no sound, no map and no messages in the car.'] },
    long: {
      media: { ...song, title: 'Symphony No. 9 in D minor, Op. 125 "Choral": IV. Presto – Allegro assai (Live at the Philharmonie, 1989)', artist: 'Berliner Philharmoniker, Herbert von Karajan & the Vienna Singverein', art: null },
      voice: { ...quiet, phase: 'speaking', heard: `take a note ${LONG.toLowerCase()}`, text: `Saved: ${LONG}`, command: command('note', 'Note', NONE, LONG) },
    },
  };

  let state = null;
  let timers = [];
  let level = null;
  const later = (ms, f) => timers.push(setTimeout(f, ms));
  const put = change => {
    state = { ...state, ...change };
    tell({ state });
    clearInterval(level);
    if (state.voice.phase === 'listening') {
      let t = 0;
      level = setInterval(() => { t += 0.05; tell({ level: Math.max(0, Math.min(1, 0.35 + 0.35 * Math.sin(t * 9) * Math.sin(t * 2.3) + 0.25 * (Math.random() - 0.3))) }); }, 50);
    }
  };
  const stop = () => { timers.forEach(clearTimeout); timers = []; };
  const voice = change => put({ voice: { ...state.voice, ...change } });
  const scene = name => {
    if (!scenes[name]) throw new Error(`There is no scene "${name}". There are: ${Object.keys(scenes).join(', ')}`);
    stop();
    put({ ...base, night: state ? state.night : base.night, theme: state ? state.theme : base.theme, ...scenes[name] });
  };

  // --- a conversation, roughly as the app has it

  const finish = (phase, text, change = {}) => {
    voice({ phase, text, options: [], prompt: null, ...change });
    const c = state.voice.command;
    if (c) put({ recent: [{ kind: c.kind, label: c.label, subject: c.subject, text, ok: phase === 'done', at: Date.now() }, ...state.recent].slice(0, 20) });
    later(3200, () => put({ voice: quiet }));
  };
  const listen = (words, then, about = {}) => {
    voice({ ...quiet, phase: 'listening', ...about });
    const said = words.split(' ');
    said.forEach((_, i) => later(900 + i * 260, () => voice({ heard: said.slice(0, i + 1).join(' ') })));
    later(1700 + said.length * 260, then);
  };
  const question = (prompt, options, command, answer, then) => {
    voice({ phase: 'speaking', prompt, text: prompt, options, command });
    onAnswer = then;
    later(1900, () => listen(answer, () => then(answer), { prompt, text: prompt, options, command }));
  };
  let onAnswer = null;
  const run = said => {
    stop();
    onAnswer = null;
    const s = said.toLowerCase();
    const play = what => { voice({ phase: 'working', heard: said, text: `Finding ${what}…`, prompt: null, options: [], command: command('music', 'Music', NEWPIPE, what) }); later(2200, () => { put({ media: { ...song, title: what, position: 0, at: Date.now() } }); finish('done', what); }); };
    if (/playlists/.test(s)) question('Which playlist?', PLAYLISTS, command('music', 'Playlist', NEWPIPE), 'road trip', a => { stop(); play(a); });
    else if (/theme|mode/.test(s)) {
      const c = command('theme', 'Theme', NONE);
      question('Which theme?', state.themes.map(t => t.name), c, 'sprinkle party', a => { stop(); change(state.themes.find(t => t.name.toLowerCase() === a.toLowerCase()).id); });
    } else if (/message|tell|whatsapp/.test(s)) {
      question(SEND, ['Yes', 'No'], command('message', 'WhatsApp to Mum', WHATSAPP, 'Mum'), 'yes', a => { stop(); if (/^y/i.test(a)) { voice({ phase: 'working', text: "I'm running ten minutes late", prompt: null, options: [] }); later(1200, () => finish('done', 'Sent.')); } else finish('failed', 'Not sent.'); });
    } else if (/navigate|direction/.test(s)) {
      question('Where to?', [], command('navigate', 'Google Maps', MAPS), 'bunnings', a => { stop(); put({ nav: { ...MAPS, title: '400 m', text: 'Turn right onto Smith Street' } }); finish('done', a, { command: command('navigate', 'Google Maps', MAPS, a) }); });
    } else if (/bible|john/.test(s)) {
      voice({ phase: 'working', text: 'Finding John 3:16…', command: command('bible', 'Bible', BIBLE, 'John 3:16') });
      later(2000, () => { put({ media: { ...BIBLE, title: 'John 3:16', artist: 'YouVersion', art: null, playing: true, position: 0, duration: 14000, at: Date.now() } }); finish('done', 'John 3:16'); });
    } else if (/note/.test(s)) {
      question("What's the note?", [], command('note', 'Note', NONE), 'ring the plumber on monday', a => { stop(); finish('done', `Saved: ${a}`, { command: command('note', 'Note', NONE, a) }); });
    } else if (/gemini/.test(s)) {
      voice({ phase: 'working', text: 'Listening…', command: command('gemini', 'Gemini', GEMINI) });
      later(2200, () => voice({ text: 'Speaking…' }));
      later(4500, () => finish('done', ''));
    } else if (/^play$/.test(s)) question('What should I play?', [], command('music', 'Music', NEWPIPE), 'sultans of swing', a => { stop(); play('Sultans of Swing'); });
    else if (/^play/.test(s)) play(said.replace(/^play /i, ''));
    else { voice({ phase: 'failed', heard: said, text: "Sorry, I can't do that." }); later(3200, () => put({ voice: quiet })); }
  };
  const change = to => {
    tell({ leaving: 350 });
    if (window.parent !== window) window.parent.postMessage({ theme: to }, '*');
    later(350, () => { if (window.parent === window) location.href = `/t/${to}/index.html`; });
  };

  const actions = {
    listen: () => { stop(); listen('play sultans of swing', () => run('play Sultans of Swing')); },
    finish: () => { stop(); run(state.voice.heard || 'mumble'); },
    cancel: () => { stop(); put({ voice: quiet }); },
    answer: a => { stop(); if (onAnswer) onAnswer(a); },
    say: run,
    theme: change,
    media: what => put({ media: state.media && { ...state.media, position: what === 'toggle' ? window.car.played : 0, at: Date.now(), playing: what === 'toggle' ? !state.media.playing : true } }),
    stopAlarm: () => put({ alarm: null }),
    leave: () => console.log('off the car’s screen'),
    map: () => console.log('to the map'),
    dismiss: () => put({ message: null }),
    settings: () => console.log('the settings open'),
  };
  const heard = m => {
    if (m.hello) return scene(ask.get('scene') || 'idle');
    if (m.ready) { document.documentElement.dataset.mockReady = 'on'; if (window.parent !== window) window.parent.postMessage({ ready: id }, '*'); return; }
    const act = actions[m.do];
    console.log('car.do', m.do, m.arg);
    if (!act) return tell({ reply: m.id, error: `The app can't "${m.do}". It can: ${Object.keys(actions).join(', ')}` });
    act(m.arg);
    if (m.id) tell({ reply: m.id, error: null });
  };

  window.mockCar = {
    scenes: Object.keys(scenes), scene,
    night: on => put({ night: on }),
    knob: (key, value) => put({ theme: { ...state.theme, knobs: { ...state.theme.knobs, [key]: value } } }),
    put,
  };
  addEventListener('message', e => {
    if (e.data.scene) scene(e.data.scene);
    if ('night' in e.data) window.mockCar.night(e.data.night);
    if (e.data.do) heard({ do: e.data.do, arg: e.data.arg, id: 0 });
    if (e.data.knob) window.mockCar.knob(e.data.knob, e.data.value);
  });
  return bridge;
};
