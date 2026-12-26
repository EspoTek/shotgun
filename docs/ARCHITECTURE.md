# How Shotgun is put together

Shotgun answers the steering wheel's voice button through **AARE** (github.com/prototux/AARE, the open-source phone
side of Android Auto; source for reading in `../demo/aare`). It understands a fixed list of commands, with no model
involved, and hands each to the app that does it. Everything it shows is a web page: the theme.

```
core/                plain Kotlin: what was said → a Command. Tested without Android.
app/  live/          State and Live: the one state, and what keeps it up to date with the phone
      voice/         Conversation, Dictation, the two microphones, Speaker, FrontActivity
      router/        one file for each thing it can do
      stage/         a theme's page in a WebView: Stage, ThemeServer, Bridge, Actions
      themes/        what is installed, which is in use, its knobs, adding and removing
      car/           the Car App Library service, its screens, the page on the car's surface, the car's microphone
      phone/         MainActivity (the theme on the phone), SettingsActivity (assets/settings), Settings
      notify/        the Shizuku reminder
      assets/        sdk/ (shotgun.js, mock.js), themes/, settings/
tools/               preview.py, shoot.py, sign and install
```

`live/State.kt` is the contract between all of these and the page; `docs/THEMES.md` is its description. Change neither alone.

## The car's screen

AARE hosts Car App Library apps. A `NavigationTemplate` app is given a raw `Surface` (`AppManager.setSurfaceCallback`),
and taps, drags, flings and pinches on it. So:

- `car/CarScreens.kt` **StageScreen**: a `NavigationTemplate` with nothing on it. Its action strip has to be set and the builder
  refuses an empty one, but `ActionStrip`'s private no-argument constructor (its own deserialiser's) makes one, and AARE draws nothing
  for an empty strip. The map action strip holds only `Action.PAN`: AARE sends drags only to an app that offers it, and doesn't draw that button
  on a touch screen except while panning. The first drag puts AARE in pan mode, which shows a close button bottom right: when the
  finger has been still for 300 ms, answer with a template without `Action.PAN` (AARE then leaves pan mode), then one with it again.
- `car/CarDisplay.kt`: the `Surface` → a private `VirtualDisplay` of its size and density → a `Presentation` → a `Stage`. Kept (with no surface)
  for ten minutes after the car lets go, so the next press of the button shows at once. AARE gives a new surface for a new size.
  `onSurfaceDestroyed` must have let go of the surface when it returns.
- Taps and drags become `MotionEvent`s dispatched to the presentation's window, so the page gets ordinary pointer events and clicks. AARE doesn't say
  where a drag is, and after a rest sends every pixel of it: the page hears of one only once it is further than a tap may slip, or it would press something.
- It runs with the phone locked and its screen off: always the case in the car. The page gets 704 × 480 at a density of 1 there, and draws at 60 a second
  (tried on 2026-12-26 with AARE 1.6.0 and a pretend car of the Pioneer's size).
- On the owner's Pioneer DMH-Z5350BT the video is 800 × 480 H.264; AARE's own bar takes 96 dp of the width.

**The voice button.** AARE sends `ACTION_VOICE_COMMAND` to the assistant chosen in its settings: any car app that isn't media or navigation,
so the service has the `IOT` category and *not* `NAVIGATION` (with the `NAVIGATION_TEMPLATES` permission that would make it a navigation app).
It arrives in `Session.onCreateScreen` or `onNewIntent`. While the app isn't on screen AARE first shows the assistant as a bar over whatever
is there, if its screen is a `MessageTemplate`; anything else opens it full screen in the same moment.

- **BarScreen**: a `MessageTemplate` with the same state in words. Used while directions are running (`State.nav`), so that the map stays. AARE closes the bar 9 s
  after its last change unless it is loading, so whatever is going on counts as loading. Its text comes from `Voice`: `heard…`, `text`, or `Listening…`; its title from the command's label.
- `Settings.carView`: `AUTO` as above, `FULL` never the bar, `BAR` always the bar for the voice button. Opened from AARE's launcher it is always StageScreen.
- Pressed again while listening full screen, AARE closes the microphone itself: `read` gives -1, which counts as `finish`,
  or as `cancel` once Gemini is what hears the driver. In the bar it sends Back, which is `cancel`.
  Pressed at any other time: a fresh `listen`.
- Afterwards, when the button opened the app from another screen and the driver hasn't touched it since, `finishCarApp()` once the phase is `idle` again: off the screen,
  back to AARE's. With `Settings.staysOpen`, opened from the launcher, or when it changed to another theme in sight, it stays. A screen's `invalidate()` before it has started is dropped, so do it again in `onStart`.
- When the car goes away AARE closes the microphone first, which looks like "that was all", and the app after it. So whatever still needs the driver by then
  (`listening`, or an open question) is dropped, whether the microphone is open or not.

Only AARE's released build may bind the service in a release build of this app: package `net.prototux.aare`, certificate SHA-256
`63ef0de1db2c09bb7fb25ce7ea4adc3538af423b885278b59df2889c7f18286f`. A debug build takes any host.

## Listening

`Mic` is where the driver is heard. The car's is `CarAudioRecord` (only while AARE shows this app); the phone's an `AudioRecord` with the `MIC` source, never `VOICE_RECOGNITION`,
which is what `VoiceFeed` replaces for everyone. Either way the recording is piped into Android's `SpeechRecognizer` (`EXTRA_AUDIO_SOURCE`, 16 kHz mono). Known about it, each found the hard way:

- When the car's Bluetooth started AARE, Android refuses speech recognition to everything AARE runs ("Microphone permission is needed"). `FrontActivity`, invisible, comes to the front
  while listening, over the lock screen, and that allows it. Android lets it come only with "display over other apps". What is said meanwhile isn't lost: the recording is under way.
- The final result of a stream often comes as the last *partial*, followed by an empty final.
- About once in sixty times it never starts and never says so: start it once more on the same pipe after 3 s.
- It can be done with a lone word before it says what it was, so the recording outlives it: "Gemini, turn on the lights" is passed on to Gemini from the start of the sentence.
- Wait 2–2.5 s of silence (`EXTRA_SPEECH_INPUT_…_SILENCE_LENGTH_MILLIS`), or it cuts people off.

## Doing it

Each of these was made to work on the owner's phone.

- **Music**: NewPipe Debug through a `MediaBrowser` connection and `playFromSearch`. Needs notification access. NewPipe takes up to 30 s when YouTube is difficult.
- **Bible**: the YouVersion app the same way, chapter then seek to the verse, paused at the end of the last.
- **Messages**: the owner's Android Link hub, at the address `androidLinkHub` in `local.properties` gives, on the tailnet. Said back with the full name and agreed to before it is sent, always, and anything but a plain yes is a no.
  So is not being able to say it back, as during a call. With no VPN up nothing is sent to the hub, not even the token. A send without an answer is asked about again under its `send_id`.
  A yes can be tapped too. The page passes that on, and only for a touch on it while the question is open (`stage/Touch.kt`).
- **Directions**: Google Maps or Waze by intent; needs "display over other apps" and the phone unlocked.
- **Alarms**: the Stop button of the ringing alarm's own notification. Never `ACTION_DISMISS_ALARM`: with nothing ringing it switches off the *next* alarm.
- **Gemini**: no app can send it words, so it is opened listening (`showAssist`) and hears the driver's recording as its microphone, by an audio policy that Shizuku runs. `VoiceFeed` holds the one copy of how.
- **Notes**: text files in Documents/Car notes. **Threads**: a T3 webhook.
- **Themes**: "set theme …", by name.

## The page

A `Stage` holds a `WebView` for the theme in use at `https://<id>.shotgun.invalid/`, an address that exists nowhere: `ThemeServer` answers every request itself (`shouldInterceptRequest`). Each theme has its own origin, and so its own storage.

| | |
|---|---|
| `/…` | the theme's files |
| `/_sdk/…` | `assets/sdk/` |
| `/_app/<package>.png` | the app's own launcher icon, from the phone |
| `/_art/<n>.png` | what is playing: its cover |
| `/_knob/<id>?<n>` | the picture chosen for an `image` knob |

Anything else gets 403, except hosts the theme's manifest lists under `internet`, over https. A `Content-Security-Policy` on every page says the same for loads that aren't intercepted.
That limits what a page loads. It isn't a wall: WebRTC and `<link rel=preconnect>` get out all the same (tried in Chromium 158), and WebView has no setting against either. An added theme is trusted with what it is told.
No file or content access, no popups, no navigation away; `shotgunBridge` is given to the app's own origins only (`WebViewCompat.addWebMessageListener`).

What goes over the bridge, as JSON text. To the page: `{"state":{…}}`, `{"level":0.42}`, `{"leaving":350}`, `{"reply":7,"error":null}`. From it: `{"hello":1}` (send the state now),
`{"ready":true}` (it has drawn: cross over to it), `{"id":7,"do":"say","arg":"play"}`. A page that says `ready` too late (3 s) is shown as it is; one that fails to load at all leaves the theme before it up and says so in `voice`.

`listen`, `say` and `answer` are done only for a touch on that page in the last 12 s: a busy page can be that late with a tap. Taps on a page that is fading out are dropped.

Android draws all WebViews of the app in one process, so one page's endless loop stops them all. `stage/Hang.kt` ends that process when a touch has had no answer for ten seconds,
in the settings too. Whatever it died of, the theme in use is loaded again. When its page dies within ten seconds, or hangs, twice in a row, the theme before it comes back instead.

Removing a theme clears its page's IndexedDB. WebView leaves what is in localStorage and the Cache API.

## Words

`CantDo.message` is said to the driver as it is: a short, whole sentence with a way out where there is one. Android's own errors are never shown.
