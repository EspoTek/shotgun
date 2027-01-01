# How Shotgun is put together

The car talks to this app directly: `aare/` and `aap/` are the phone's side of Android Auto, cut out of AARE (see `aare/README.md`). It understands a fixed list of commands, and
hands each to the app that does it. What fits none of them goes to Claude. Everything it shows is a web page: the theme.

```
aap/                 Android Auto's protocol. Plain Kotlin.
aare/                the connection to the car: Bluetooth, Wi-Fi or a cable, picture, sound, microphone, buttons, calls, and Android Auto for the map
core/                plain Kotlin: what was said → a Command. Tested without Android.
app/  live/          State and Live: the one state, and what keeps it up to date with the phone
      voice/         Conversation, Dictation, the two microphones, Speaker, FrontActivity
      router/        one file for each thing it can do
      stage/         a theme's page in a WebView: Stage, ThemeServer, Bridge, Actions
      themes/        what is installed, which is in use, its knobs, adding and removing
      car/           CarScreen: the page and the map on the car's screen, and the car's microphone
      phone/         MainActivity (the theme on the phone), SettingsActivity (assets/settings), Settings
      notify/        the Shizuku reminder
      assets/        sdk/ (shotgun.js, mock.js), themes/, settings/
helper/              helper.py, which asks Claude and Astra and runs on a computer of the owner's
tools/               preview.py, shoot.py, sign and install
```

`live/State.kt` is the contract between all of these and the page; `docs/THEMES.md` is its description. Change neither alone.

## The car

`ProjectionService` runs only while there is a car or one is on its way. It begins when a paired car that does wireless Android Auto shows up over Bluetooth (`WirelessReceiver`, or
`CarPresenceService` for a car that was added in the settings, for which Android also lets it start in the background and join the car's Wi-Fi without asking), when a car on a cable turns the
phone into its accessory, or for a test. `CarSession` is one connection. It asks `CarFront`, which is `car/CarScreen.kt`, for a view to show and tells it about the buttons.

- The picture is a private `VirtualDisplay` that draws into the H.264 encoder, with one window on it. All of it is the app's: 800 × 480 on the owner's Pioneer DMH-Z5350BT. That one says 160 dpi
  one day and 170 another; near 160 is taken for 160, so that a CSS pixel is a pixel. It works with the phone locked and its screen off, which is always so in the car.
- The car is called for three minutes, every few seconds, whether it has just called or its link dropped (`WirelessRetry`). The owner's adapter starts over by itself at times. It then answers over Bluetooth long before
  it is ready and says nothing, or lets the phone onto its Wi-Fi and has no server behind the port it named (2026-12-27 and 28). The Bluetooth link says nothing about the ignition: the phone hangs up
  an idle line by itself, and an earlier version took that for the end of the drive and stopped calling after 47 seconds.
- It may not call at all: on the second trip of that day it didn't. So `CarLookout` calls it, whenever the phone starts to move and when the app is opened, with a question for its services,
  which is enough to make it connect.
- **Phone calls** have no channel in Android Auto. The car names the address of its own Bluetooth, and the phone connects to that (`calls/HandsFree`, by way of the shell) and has calls go there. Without it
  they are on the phone's earpiece. An adapter can say `SKIP_THIS_BLUETOOTH` there. If the car can't be had, the call is on the phone's speaker, and that is said first.
  The policy that takes the phone's music lets go of it during a call: Android's ringing tone over Bluetooth has the usage UNKNOWN, as some music has, and was taken for that (tried on the owner's phone against a
  computer as the car's hands-free, 2026-12-27).
- The wheel's voice button is a key like any other, and `Conversation.press` says what it means: while this listens, that was all; while a question is read out, that is cut short and the answer
  listened for (never the reading back of a message: what wasn't read out to its end isn't agreed to); while Gemini hears the driver, it is over; while an outcome is read out, silence; otherwise a fresh command, or in a phone call, the end of it.
  AARE ignores the button during a call, which left the owner's note without an end.
- `car/Opening.kt` is the two seconds of animation at the start of a drive. It waits for the car to say that it shows the picture (`CarFront.seen`), and isn't played when the link comes back within five minutes.
- When the car goes, whatever still needs the driver (`listening`, or an open question) is dropped. What was agreed to is still done.

**The map** is the car version of Google Maps or Waze. Android Auto remembers the last app selected in its launcher. Starting directions on the phone can leave the car showing the other app.
So Android Auto it is, on the same phone, and Shotgun plays a car for it. `auto/AutoView` is that car's screen (`aap`'s `HeadUnit` is its end of the protocol), and `auto/AutoService` what switches Android Auto on and off, as the shell.
All of it was found out on the owner's Pixel 5 with Android Auto 18.2 (2026-12-27):

- It waits for a car on this phone only in its test mode, the "head unit server" on port 5277, and that starts from the menu of its settings and nowhere else. `AutoService` opens them on a display that nobody sees, which counts as unlocked,
  and uses the menu by what is written in it. That takes 1.2 s, and 4.5 s until there is a map. The display has to stay: a message Android Auto shows on it afterwards crashes Android's SystemUI if it is gone.
- The server takes one car, once. A second gets "Already connected", and Android Auto crashes. So it is stopped and started for each.
- It wants a certificate from Google, a speaker and a microphone. The microphone refuses to be opened. The speaker has nothing to say: `ShellAudioService` has taken the voice before Android Auto can, if it was there first.
- It draws at a few sizes only. The rest is a margin, and margins may change while it runs: twice within a few seconds, with a new place in between, and the map stayed black. That is why the page lies over a wide map while somebody speaks, and the map keeps its size.
- With every change of size the map forgets a place it isn't on its way to yet, so it is told again (`resized`). A new place would be one more stop of a route that runs, so that route is left first.
- Google Maps has all of its buttons only from 800 dp of width on. The owner's 800 pixels are 810 dp at 158 dpi, which is what `AutoView` says it has. Beside the page it leaves most of them out.
- An idle Waze sends no navigation status. The first map picture signals readiness. When switching apps or connecting, `Launcher` opens Android Auto's launcher behind the page, finds the installed app's icon in the video, waits for its position to settle, taps it and checks that the grid disappears. The icons fade in, which takes a hot phone a second, so it doesn't scroll before then, and it turns back every few swipes in case it went past. No screenshots are stored.
- Google Maps takes a web directions link even while the phone is locked. It drops `google.navigation:` links in that state.
- In the car it then shows the place with a button, and sets off by itself after 14 seconds, whatever the link says (`dir_action=navigate`, or `google.navigation:` on the hidden display, which counts as unlocked). The owner wants to just go (2027-01-01), so `AutoView.setOff` presses the button.
  Nothing but a touch does: the car's map is on a private display, which accessibility doesn't see, and keys sent there do nothing. `locateStart` finds it in the picture by its colours and its size (Google Maps 26.50). When Google changes those, it sets off after its 14 seconds again.
- Waze 5.30 ignores destination links when locked. On the same display as Android Auto's settings, `Waze` fills the search field and reads the names and addresses. The driver can pick a result by voice or touch. The app looks up that row again, presses “Go now” and waits for active navigation. This depends on the controls exposed by the English app. Without a car, Waze still takes its usual link.
- It starts the last music by itself, which is a switch in its settings. `AutoService` turns that off on its way.
- It draws nearly 30 pictures a second. In the owner's car only 20 of them reached the car at first (2026-12-28): the encoder was told to take no more than thirty a second, and left out each that came a sixtieth early. Qualcomm's own count of it: `adb logcat -s QC2Comp`, `avcE` with 800x480 is what goes to the car.
- Its pictures are on a `SurfaceView`, next to the window. On a `TextureView` each had the page drawn again too: 26 a second reached the car, now 29, and 22 instead of 21 with six cores kept busy. What is read back from it (`AutoView.copy`) has the true colours, which are a little lighter than they were before.
- What it costs, on the owner's Pixel 5 on its battery with the screen off (2026-12-28): 0.6 W for the phone alone, about 1 W with a car and no map, 2.3 W with Google Maps or Waze under way. With the map hidden, and nothing of it drawn or sent, that is still 2.0 W, so most of it is Google's.
  These changed nothing that could be measured: the `SurfaceView`, no low latency and no real time for the two codecs, and Waze's page on the hidden display covered, which it doesn't draw anyway. 15 pictures a second instead of 30 save 0.25 W.
- With it on, a car would find Android Auto before it finds Shotgun. It is on only for as long as there is a map.
- A drive begins with a map, with nowhere to go, as it does with Android Auto: the owner wants it so (2027-01-01). It is Google Maps, unless directions run on the phone already (`firstMap`). The page has the whole screen until the map is there,
  10 to 16 seconds after the car connects (Pixel 5, a pretend car). Android Auto lights the phone's lock screen meanwhile, for about 13 seconds, as it does for every map.
  It waits for the phone's voices to go to the car (`Car.voicesAreHeard`): Android gives them to whoever asks first, and after Android Auto there would be nothing to hear of Shotgun or the directions. Somebody who speaks meanwhile is heard as ever, and what they
  want of a map waits for the first one (`CarScreen.selecting`): two at a time would tap about in the same launcher. When only the link dropped, a map the driver had closed stays closed.
- The map never closes by itself, whatever becomes of the route: the owner wants it so (2026-12-28). "Close the map" ends the route using Google Maps’ notification or Waze’s end navigation button. When the car goes that is left alone, for a link that only dropped: the route goes on, and is there again when the car is.

The page fills the screen, or stands beside the map: two fifths of the width, on the left, which leaves the side of the driver to the map. The owner's Pioneer has pixels that are 14% wider than they are high (`CarSession.stretch`), so all of this is laid out 912 wide and squeezed to 800: 364 for the page and 548 for the map. A round button on the map (`SizeButton`) has it fill the screen and back; it sits at the side in Waze to clear the bottom controls, and in the free corner in Google Maps. Round the page is a black edge of 12 (`EDGE_DP`), because that car hides a few pixels at the edges of the picture without saying so. It is the same page, which lays itself out again
as for any other size, and does everything there: talking, music, new messages. It is told of no directions then (`Stage.isBesideMap`), because they are right next to it. A list to choose from has the whole screen while it is up. The car's Home button hides the map. The way to it again
is whatever the theme shows of the directions (`nav`): `shotgun.js` makes a tap on that `car.do('map')`. When the map app says nothing of its directions, because its notifications are off, `Stage.map` stands in for them.

**New messages** (`live/Messages.kt`) come from the notifications of any app that posts a `MessagingStyle`, as Android Auto takes them. Only those the phone would sound for: a muted chat and Do Not Disturb keep
theirs. Apps post a whole conversation again for every change in it, so what counts is a last line that is new and not the owner's. One at a time, up to 12 s, held back while the driver talks or an alarm
rings, and gone when it is tapped or read on the phone. The page shows `state.message`.

**The certificate.** The Pioneer takes only one that Google issued. `CarCertificate` fetches it and the next ones, 45 days ahead; the state's `warnings` say when none came in time.

**Shizuku** runs five helpers, each a process of its own with adb's rights: the sound (`ShellAudioService`), Android Auto, for the map (`AutoService`), the car's Bluetooth for calls (`HandsFreeService`), Gemini's ear (`VoiceFeedService`) and the tailnet (`TailnetService`).

## Listening

`Mic` is where the driver is heard. The car's comes over the connection; the phone's an `AudioRecord` with the `MIC` source, never `VOICE_RECOGNITION`,
which is what `VoiceFeed` replaces for everyone. Either way the recording is piped into Android's `SpeechRecognizer` (`EXTRA_AUDIO_SOURCE`, 16 kHz mono). Known about it, each found the hard way:

- When the car's Bluetooth started the app, Android refuses it speech recognition ("Microphone permission is needed"). `FrontActivity`, invisible, comes to the front
  while listening, over the lock screen, and that allows it. Android lets it come only with "display over other apps". What is said meanwhile isn't lost: the recording is under way.
- A segment sometimes comes as the last *partial*, followed by an empty one.
- About once in sixty times it never starts and never says so: after 3 s another is started, on the same recording.
- **Only the driver ends it**, with a second press (or a tap on the page's own button): the owner's rule, for commands, answers and notes alike. No silence and no time limit does. The recogniser runs a segmented session
  (`EXTRA_SEGMENTED_SESSION` over `EXTRA_AUDIO_SOURCE`), which gives a piece of text at every pause and is over when the recording is. If it stops by itself all the same, another takes over from the last pause.
- **What it sounds like** (`voice/Cues.kt`): the theme's own sounds (`sounds` in theme.json) when it listens, when that was all, while it takes long, and when it is done; also for a new message, and when the car is there. The owner's Pioneer has two channels, music and voices, and none for
  short sounds. While the voices' is open it plays no music. So these go with the voices, but for what comes with music that plays: that goes with the music, unless the voices' is still open. That one closes a second after the last sound
  (`VOICE_SILENCE_MS`). With three, which it was, the music came back 3.5 s after a short command.
- What is for Gemini is passed on after that press, from the start of the sentence, with the pauses cut to a moment (`Tape`): Gemini takes any second of silence for the end. What the driver says to it *after* that, it ends by itself, and nothing here can change that.

## Doing it

Each of these was made to work on the owner's phone.

- **Music**: NewPipe Debug through a `MediaBrowser` connection and `playFromSearch`. Needs notification access. NewPipe takes up to 30 s when YouTube is difficult.
  It starts a thing over, unless it is asked with `resume_playback`: then it goes on from where its history says it was left. That is in the owner's own build of it (branch `play-from-start`), as an ordinary one always goes on.
- **Lists of videos** (`router/Videos.kt`): a search of NewPipe's own, as a car may ask it, which finds channels too; what is newest on one comes from YouTube's feed for it.
- **Playlists**: NewPipe gives a car its playlists as a tree (`playlists` at the root), and what is in them; playing one thing goes on with the rest of its list. Everybody else's (`router/Playlists.kt`) are found with
  NewPipe's own library, because NewPipe's search for a car has no way to ask for lists alone. NewPipe plays one by its address. When YouTube changes and nothing is found any more, take a newer version of the library.
- **Calls**: `TelecomManager.placeCall`, with the phone's own contacts. It says who first, and a press of the button then drops it.
- **Bible**: the YouVersion app the same way, chapter then seek to the verse, paused at the end of the last.
- **Messages**: the owner's Android Link hub, at the address `androidLinkHub` in `local.properties` gives, on the tailnet, which it is reached on by way of the shell (`Tailnet`): Tailscale has to leave this app out, or it couldn't use the car's Wi-Fi. Android lets no app have a socket
  of the shell's, so the helper keeps it and passes everything on through pipes. Said back with the full name and agreed to before it is sent, always, and anything but a plain yes is a no.
  So is not being able to say it back, as during a call. Nothing is sent, not even the token, unless the connection turns out to come from a Tailscale address. A send without an answer is asked about again under its `send_id`.
  One that takes longer than three seconds goes on by itself, and only a failure is told of. OkHttp asks a connection that was idle for ten seconds for a read of one millisecond before it posts on it: the pipes
  that stand in for a socket have to keep to that, or the post hangs for good (a message of the owner's left 38 minutes late).
  A yes can be tapped too. The page passes that on, and only for a touch on it while the question is open (`stage/Touch.kt`).
- **Directions**: Google Maps or Waze, on the car's screen (see The car), or on the phone when there is no car.
- **Claude**: `helper/helper.py` on the tailnet, which gets what was said and gives back an answer, or a command in words that `Command.parse` knows. That one goes the same way as if it had been said, questions and all.
- **Alarms**: the Stop button of the ringing alarm's own notification. Never `ACTION_DISMISS_ALARM`: with nothing ringing it switches off the *next* alarm.
- **Gemini**: no app can send it words, so it is opened listening (`showAssist`) and hears the driver's recording as its microphone, by an audio policy that Shizuku runs. `VoiceFeed` holds the one copy of how.
- **Notes**: text files in Documents/Car notes. **Threads**: a T3 webhook. Each request is signed (`X-Shotgun-Signature`: `sha256=` and the hex HMAC-SHA256 of the body) with a secret the app makes itself. Settings > Accounts > T3 Code > Copy secret gets it into T3. What the phone's recogniser makes of either is only the first version, and likewise of a **message**, which is only read back once Astra has written it down, however long that takes: the voice button ends the wait. The recording goes to the helper, where Astra writes it down:
  on 44 clips of the owner's from the car (2026-12-27) it got names and brands right, and phrases that Google left out. A note is written over when that comes; a thread waits for it. Without an answer the first version stays.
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
