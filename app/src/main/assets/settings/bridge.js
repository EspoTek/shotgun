// Talks to the app: phone/SettingsPage.kt, whose names for things these are. In a browser there is no app, and mock.js plays it.

const app = window.settingsBridge || (await import('./mock.js')).bridge;
const waiting = new Map();
const hearing = {};
let asked = 0;

/** Asks the app to do something. Resolves with its answer, or rejects with the reason, which is for the owner to read. */
export const ask = (name, arg = null) => new Promise((resolve, reject) => {
  const id = ++asked;
  waiting.set(id, { resolve, reject });
  app.postMessage(JSON.stringify({ id, do: name, arg }));
});

/** Hears what the app says by itself. Each kind has one listener. */
export const on = (kind, listener) => { hearing[kind] = listener; };

/** Once everything listens. */
export const start = () => app.postMessage(JSON.stringify({ hello: 1 }));

app.onmessage = e => {
  const message = JSON.parse(e.data);
  if ('reply' in message) {
    const { resolve, reject } = waiting.get(message.reply);
    waiting.delete(message.reply);
    if (message.error == null) resolve(message.value); else reject(new Error(message.error));
    return;
  }
  for (const kind of Object.keys(message)) hearing[kind](message[kind]);
};
