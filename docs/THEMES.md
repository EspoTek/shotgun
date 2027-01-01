# Making a theme

A theme is a web page. The app keeps no look of its own: everything you see in the car and on the
phone, apart from the settings, is drawn by the theme with HTML, CSS and JavaScript. The app tells
the page what is going on (`car.state`), and the page tells the app what was tapped (`car.do`).

## The folder

```
my-theme/
  theme.json      what it is called, what it can be set to
  index.html      the page
  …               any css, js, fonts, pictures and sounds it uses, by relative address
```

A theme for the phone is that folder as a `.zip` (Settings > Themes > Add). In this repo the
built-in ones are in `app/src/main/assets/themes/`.

### theme.json

```json
{
  "api": 1,
  "id": "my-theme",
  "name": "My Theme",
  "say": ["mine", "the good one"],
  "about": "One line about it.",
  "author": "You",
  "background": "#101418",
  "swatch": ["#101418", "#ff8800", "#ffffff"],
  "internet": [],
  "sounds": { "listening": "sounds/listening.wav", "heard": "sounds/heard.wav", "done": "sounds/done.wav", "message": "sounds/message.wav" },
  "knobs": []
}
```

| Key | |
|---|---|
| `api` | `1`. Needed. |
| `id` | The folder's name: `a-z`, `0-9` and single `-`, but not `settings` or `blank`. Needed. |
| `name` | What the app calls it, and what is said to choose it: "set theme my theme". No other theme on the phone can have the same. Needed. |
| `say` | Other names it answers to when spoken. |
| `about`, `author` | For the list of themes. |
| `background` | A colour, `#rgb` or `#rrggbb`, shown for the instant before the page has drawn. Needed. |
| `swatch` | Two to five colours that stand for it in a list. Needed. |
| `internet` | Hosts the page may load from. Without any, all its files have to be in its own folder. It is no wall: see below. |
| `sounds` | What a command sounds like, and a new message, for a driver who doesn't look. See below. |
| `knobs` | What the owner can set without touching the code. See below. |

A theme is told what the driver says, their messages, where they go and what plays. The app can't stop one from sending that out:
`internet` limits what a page loads, not all that it can reach. So add a theme only from someone you trust.

### Sounds

The app plays these itself, at the right moment and on the right channel of the car. Each is a file of the theme's own, .wav, .ogg or .mp3, and each can be left out: then there is silence.

| | |
|---|---|
| `listening` | The microphone is open for a fresh command. Not after a question: whoever was asked knows that it is their turn, and a quick "yes" would be lost under it. |
| `heard` | The driver has said that this was all. At the press of the button, before the last words are understood. |
| `working` | It is still being done: after four seconds, and every four from then on. Very soft. Not while Gemini has the word. |
| `done` | What they asked for is done, and nobody says so: a song that begins, directions, another theme. With a song it plays over its start. |
| `message` | A new message has come up on the car's screen. In the car only, like the message. |
| `connected` | The car is there and plays what it is sent: as a drive starts, and when a link that dropped is back. |

There is none for what fails, as that is always said. Keep them under half a second or so (`connected` can take one), and `listening` quieter than a voice: the microphone hears it too. In the car they come about half a second late.

### Knobs

Each knob gets a control in the app's settings, and reaches the page three ways: `car.state.theme.knobs.<id>`,
the CSS variable `--knob-<id>` on `<html>`, and (for `choice` and `switch`) the attribute `data-knob-<id>`
on `<html>`, so that CSS alone can act on it.

```json
"knobs": [
  { "id": "accent", "type": "color",  "label": "Accent", "default": "#ff8800" },
  { "id": "size",   "type": "range",  "label": "Text size", "default": 100, "min": 80, "max": 140, "step": 5, "unit": "%" },
  { "id": "font",   "type": "choice", "label": "Font", "default": "round", "options": [ {"value": "round", "label": "Round"}, {"value": "serif", "label": "Serif"} ] },
  { "id": "clock",  "type": "switch", "label": "Show the clock", "default": true },
  { "id": "motto",  "type": "text",   "label": "Motto", "default": "Drive safe", "max": 40 },
  { "id": "photo",  "type": "image",  "label": "Background photo" }
]
```

A `range`'s CSS variable carries its unit (`100%`). A `text`'s is a quoted CSS string. An `image` has
no default: until the owner picks one from the phone its value is `null` and its variable `none`; then
the value is an address in the page and the variable is `url(…)`. A `switch` is `"on"` or `"off"` in CSS and in the attribute.

## The page

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="style.css">
<script src="/_sdk/shotgun.js"></script>
```

That script gives the page `car`:

| | |
|---|---|
| `car.state` | Everything there is to show, now. Never changed in place: a new object each time. |
| `car.on('state', (state, before) => …)` | Called at once with the state there is, then on every change. |
| `car.on('level', level => …)` | How loud the driver is, 0 to 1, about 20 times a second while listening. In the car, see below. |
| `car.still` | Whether this is the car, where nothing moves. |
| `car.on('leaving', ms => …)` | Another theme is about to take over: `ms` to make an exit, on the phone. |
| `car.on('touch', ({x, y, kind}) => …)` | A touch anywhere, in page pixels: `tap` or `drag`. |
| `car.do(name, arg)` | Do one of the things below. Returns a promise; it rejects with the reason if it can't be done. |
| `car.icon(name)` | An icon as SVG text, in `currentColor`. |
| `car.time()`, `car.date()` | "7:05", "Saturday 26 December", as the phone is set to write them. |

### The state

```js
{
  surface: 'car',              // or 'phone'
  night: true,                 // the car's (or phone's) dark mode
  voice: {
    phase: 'listening',        // idle | listening | working | speaking | done | failed
    heard: 'play sultans of',  // the driver's words so far; '' until there are any
    prompt: null,              // the question they are answering; null for a fresh command
    text: '',                  // what there is to tell them: progress, the question, the outcome
    options: [],               // answers that can be tapped while a question is open: ['Yes', 'No']
    command: {                 // what was asked for, once it is understood; else null
      kind: 'music',           // music | bible | message | call | navigate | thread | note | alarm | gemini | theme
      label: 'Music',
      app: 'NewPipe', appIcon: '/_app/org.schabi.newpipe.debug.png',   // each can be null
      subject: 'Sultans of Swing'                                       // can be ''
    }
  },
  media: {                     // what is playing, or was; null when there is nothing
    app: 'NewPipe', appIcon: '/_app/….png', title: 'Sultans of Swing', artist: 'Dire Straits',
    art: '/_art/12.png',       // can be null
    playing: true,
    position: 61000, duration: 348000, at: 1798272000000   // ms; it was at `position` at the time `at`. duration can be null
  },
  nav: { app: 'Google Maps', appIcon: '…', title: '400 m', text: 'Turn right onto Smith St' },  // or null
  alarm: { label: 'Alarm' },   // one is ringing; else null
  message: { app: 'WhatsApp', appIcon: '/_app/com.whatsapp.png', from: 'Mum in Family', text: 'Can you get milk?' },   // it has just come in; else null. app and appIcon can be null
  phone: { battery: 81, charging: true, clock24: false },
  warnings: ['Shizuku is off, so there is no sound in the car.'],     // usually []
  theme: { id: 'my-theme', name: 'My Theme', knobs: { accent: '#ff8800' } },
  themes: [ { id: 'tui', name: 'Terminal', about: '…', swatch: ['#000', '#28fe14'] }, … ],
  shortcuts: [ { id: 'music', icon: 'music', label: 'Music', say: 'play' }, … ],   // the owner's buttons, 0 to 12
  recent: [ { kind: 'music', label: 'Music', subject: 'Sultans of Swing', text: 'Sultans of Swing', ok: true, at: 1798272000000 }, … ]  // newest first, at most 20
}
```

`message` is there for 12 seconds at most, and only in the car while `voice` is `idle` and nothing rings, so it can lie over everything. Show who it is from and
what it says, large, and let a tap `dismiss` it: a theme that doesn't show it keeps it from the driver.

How a command goes: `listening` (words arrive in `heard`) → `working` (`command` is known, `text` says what is
happening) → `done` or `failed` for a few seconds → `idle`. When something is missing or has to be agreed to:
`speaking` (the question is read out, `text` and `prompt` are the question) → `listening` with `prompt` set → on.
Outcomes that are read out are `speaking` first too, with `command` set and `prompt` null.
From one phase to the next can take a tenth of a second or half a minute.

`command.app` and its icon are null for alarms, notes and themes, which no other app does. In `recent`, `text` is what it was about (a message's own
words, the note, the song), not "Sent."; for what failed it is the reason. `subject` can be `''` there too, so have something else to show.
After a change of theme the car stays on the page, so that it can be seen.

### What can be done

| `car.do(…)` | |
|---|---|
| `'listen'` | Listen for a command, dropping one that is under way. |
| `'finish'` | That was all: stop listening and act on it. |
| `'cancel'` | Drop it. |
| `'answer', 'Yes'` | Answer the question, as though it was said. |
| `'say', 'play'` | Do a command as though it was said. What a shortcut's button does with its `say`. |
| `'theme', 'party'` | Change to a theme, by id. |
| `'media', 'toggle'` | Or `'next'`, `'previous'`. |
| `'stopAlarm'` | Stop the alarm that is ringing. |
| `'map'` | To the map, which is opened when there is none. In the car only. A tap on anything that shows `nav` in HTML (`data-show="nav"`, `data-text="nav.…"`), or has a `data-nav`, does this by itself. |
| `'dismiss'` | Put the new message away. |
| `'leave'` | The same, for a page's own way out. |
| `'settings'` | Open the app's settings. On the phone only. |

`listen`, `say` and `answer` work only for someone who touches the page: ask for them when it is tapped, and not from a timer or
when the state changes. Without a touch in the last few seconds they are refused. An `answer` counts only for the question that was open as the
finger came down; for any other it does nothing.

### Without JavaScript

The script also fills in ordinary HTML, so a theme can be only a page and a stylesheet.

| Attribute | |
|---|---|
| `data-text="media.title"` | The element's text. `data-or="Nothing"` gives the text for when there is none. |
| `data-show="media"` | Hidden (`hidden`) unless that is something: not null, `''`, `false`, `0` or empty. `!media` turns it round; `voice.phase=listening,working` asks for one of those. |
| `data-src="media.art"` | The element's `src`; hidden while there is none. |
| `data-icon="mic"` | An icon inside the element. A path works too: `data-icon="voice.command.kind"`. |
| `data-do="media" data-arg="toggle"` | A tap does it. With `data-arg-from=".say"`, what to do it with is looked up. |
| `<template data-each="shortcuts">` | Its content once for each one, after it. Inside, a path that starts with a dot is that one's: `data-text=".label"`. |
| `data-time`, `data-date` | The clock, the date. |

`<html>` carries `data-motion` (`on`/`off`), `data-phase`, `data-surface`, `data-night` (`on`/`off`), `data-orient` (`landscape`/`portrait`),
`data-command` (its kind, or `none`) and `data-media` (`playing`/`paused`/`none`), and the variables `--level` and
`--progress` (0 to 1, how far the media is). So
`html[data-phase=listening] .ring { border-color: red }` is all it takes.

### Icons

`mic music message navigate bible note thread gemini alarm theme play pause next previous close check
warning home settings heart star phone car battery charging search clock sun moon party map photo video
people coffee` and every `kind` a command has. An unknown name gives `star`. `battery` has as many bars as the phone's battery is full: draw it again when that changes.

An app's own icon (`appIcon`) is its real one, taken from the phone. Show it unaltered, never a drawing of it.

## How little to show

The driver has a button on the wheel and says what they want, so the screen is for a glance. Most of what could be on it is in the way (the owner, 2026-12-28). Leave things out before making them smaller.

**At home** there is this and nothing else:

1. The button to talk, by far the largest thing.
2. The time, and small beside or under it how full the phone's battery is (`phone.battery`, with the icon `battery`, or `charging` while it is): without a cable it runs down on a drive (the owner, 2026-12-28).
   At 20 or less it is in the theme's colour for trouble.
3. If there is something to play: its title, and a button to play or pause it. In the car (`surface` is `car`), whole or beside the map, previous and next stand on either side of that one
   (the owner, in the car, 2026-12-28). On the phone they are behind More.
4. One quiet button, "More".

That is five buttons at most in the car and three on the phone. **Beside the map** the page is higher than it is wide, and has the same five. Behind More, one tap away and with room to be large, is the rest: the playlists first (`say: 'show my playlists'`), the owner's `shortcuts`, the song with its artist, previous
and next, what was asked for before, and the other themes. Not at home: greetings, the date, the artist, the player's icon, how far the song is, hints and slogans.

**While something is asked for**, one thing is said, large: the driver's words while they talk, then `text`. With it goes whose app it is (its icon with `command.label`, small) and the buttons that this
moment needs: the options, and at most two more. Not the time, not what was said a second time in quotation marks, no second line with a joke in it, no lamps and labels for what isn't happening now.
What isn't needed for a glance is dropped, not greyed out. An outcome has no buttons unless there is something to do about it.

**One picture.** A theme is told by its colours, its letters and one picture: a character, a view, a machine. The picture may stand for what is happening. Nothing is strewn round it: no second character, no
particles, no borders inside borders, no texture behind words. At least a third of the screen is empty.

`tools/shoot.py` counts the buttons of every scene and says where there are too many.

## Nothing moves in the car

Whoever drives must have nothing to watch. In the car (`car.still`, or `html[data-motion=off]`) a page is a still picture that changes only when there is something new to say:
another phase, another word heard, another song. It goes from one picture to the next in one step. No loops, no spinners, no blinking, nothing that slides, bounces, grows, types
itself out, falls, walks or celebrates. Liveliness comes from the pictures: a character that is all ears when it listens and cheers when it's done is as good standing still.

- CSS animations and transitions and `element.animate()` are at their end at once there, whatever a theme asks for. What a script moves is up to the theme: draw how it ends, and don't start a loop.
- One mark, no larger than the microphone's button, may show that the driver is heard, by `level`, which comes in quarters and at most four times a second there. Put `data-meter` on it.
- `--progress` moves on every ten seconds.
- An entrance or an exit is for the phone. In the car the new theme is simply there. The one exception isn't the theme's: when the car first shows Shotgun, the app rides in for two seconds, in the theme's `background` and `swatch`.
- On the phone things may move, for a reason and briefly: in answer to a touch, or from one phase to the next. Not all the time, and nothing for its own sake.

`tools/shoot.py` looks at every scene in the car for three seconds and says what `MOVES`. That has to be nothing.

## What it has to cope with

- **The car.** 888 × 456 on the owner's Pioneer: its 800 × 480 pixels are 14% wider than they are high, so the app makes the page 912 wide and squeezes it, and a circle is one. It keeps a black edge of 12 round the page, because a car can hide a little of the picture. A small, coarse screen at arm's length.
  Nothing that matters under 22 px, what matters most over 40 px. Buttons at least 76 × 76 px with 12 px between them.
  Other cars are wider and finer: 1280 × 720 at 1 to 1.5. Lay out with grid, flex, `vh`/`vw` and `clamp()`, not fixed pixels.
- **Beside the map.** While there are directions the page has only the left of the screen: 352 × 456 on the owner's car. It is the same page, so it has to lay itself out again on `resize`,
  and `nav` is null, because the map is right there. This is what is seen for most of a drive: talking and the music come first.
- **The phone.** Upright, about 393 × 851, with a status bar over the top: keep clear with `env(safe-area-inset-top)`.
- **Someone is driving.** One glance has to say what is going on, so each phase looks different from across the
  room, not only in its words. Nothing to read that isn't needed. No scrolling for anything that matters.
- **Only taps are certain.** Drags arrive a little late in the car. No hover, no long press, no double tap, no keyboard.
- **Sun and night.** `night` changes while driving. High contrast in both; no large white areas at night.
- **It is filmed.** Every frame that changes is encoded and sent to the car. Keep canvases small, and once idle for 20 seconds settle to at most one small change a second.
- **Words of any length.** A song title of 90 letters and a note of 300 both happen. Cut or shrink, never overflow.
- **Sound** of the page's own (Web Audio) works, but not while `phase` is `listening` or `speaking`: the microphone would hear it. Keep it short, and
  only when something happens. What goes with a command belongs in `sounds` instead: the car takes a page's sound for music, and drops it while anything is read out.
- **`appIcon`, `art`, `media`, `nav`** can be missing at any time.

## Trying it on a computer

`uv run tools/preview.py` opens the themes in a browser, with a made-up car behind them: buttons for every phase,
day and night, the car's size and the phone's. `uv run tools/shoot.py my-theme` takes pictures of every scene.
A page opened that way finds no app, so `shotgun.js` loads `mock.js` instead. `?scene=listening` starts in one.
The made-up car does `listen`, `say` and `answer` without a tap too.
