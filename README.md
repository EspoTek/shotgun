# Shotgun

Rides along and does what you say: fills the car's screen, answers the steering wheel's voice button, and looks however you like.

It takes the place of Android Auto on the phone. The car connects to it, by cable or wirelessly, and there is nothing else to install in between: that half is cut out of
[AARE](https://github.com/prototux/AARE), the open-source phone side of Android Auto ([aare/README.md](aare/README.md)). It knows a fixed list of commands, each
handed to the app that does it, and asks Claude about anything else. Everything it shows is a **theme**, which is an ordinary web page.

| Say | It |
|---|---|
| "Play Sultans of Swing" | plays it in NewPipe, from the start |
| "Resume Sultans of Swing", "Resume" | goes on with it from where it was left; without a name, with whatever played last |
| "Show my playlists", "Play my road trip playlist" | your playlists in NewPipe: say which one, or touch it |
| "Search playlists for Christmas carols", "Find a Dire Straits playlist" | whole playlists on YouTube: say which one, or touch it, and it plays from the first song to the last |
| "Play channel t3.gg", "Play search horsies" | the channel's newest videos, or what a search finds: say which one, or touch it |
| "Call Mum", "Ring Dave at work" | says who, and calls them through the car; the voice button hangs up |
| "Play John 3:16" | plays that verse in the Bible app |
| "Message Mum saying I'm late", "WhatsApp …", "Telegram …" | has Astra write it down, reads it back, and sends it once you say yes |
| "Navigate to Bunnings" | starts directions in Google Maps on the car screen with the phone locked |
| "Waze to the airport" | searches in Waze. Say which result you want or tap it, then Waze starts directions |
| "Open the map", "Show me the map", "Open Waze" | brings up the map with nowhere to go, to see where you are. In the car Google Maps is there from the start of a drive |
| "Close the map" | ends the route and gives the screen back; until then the map stays |
| "Take a note ring the plumber" | saves it in Documents/Car notes, and has Astra write it down properly a few seconds later |
| "Open a thread about the login page" | starts one in T3 Code |
| "Stop the alarm" | stops the one that is ringing |
| "Ask Claude why the sky is blue" | reads out the answer |
| anything else | asks Claude which of these was meant, and does that; or Claude answers |
| "Gemini, turn on the lights" | hands the sentence to the phone's Gemini |
| "Help", "what can I say" | reads out what it can do; the voice button cuts in |
| "Set theme sprinkle party", "next theme", "what themes are there" | changes how it all looks |

It listens until you press the voice button again, however long you pause. While something is read back to you, a press silences it.

## Themes

Seven come with it: **Terminal** (t3tui, with Shifty the Tapir), **Everyday**, **Sprinkle Party**, **Tape Deck**, **Headline**, **Topo** and **Quest**. In the car nothing in them moves. Each has settings of its own on the phone, under Settings > Themes, and any can be copied,
changed and put back as a `.zip`. [docs/THEMES.md](docs/THEMES.md) is all there is to know to make one; `themes/blank` is a whole one in forty lines without JavaScript.

```sh
uv run tools/preview.py          # every theme in a browser, with a made-up car behind it
uv run tools/shoot.py tui        # pictures of one in every scene, and what is too small or sticks out
```

## Building

```sh
./gradlew :core:test :aap:test :aare:testDebugUnitTest :app:testDebugUnitTest :app:assembleRelease
```

It needs Java 17, the Android SDK, and two files that are never committed:

- `local.properties`: `sdk.dir`, `shotgunHelper`, where `helper/helper.py` runs (see below), and `androidLinkHub`, the `http://` address of an Android Link hub. That is a private server which sends the messages.
  Without one, give any address: messages won't work, and everything else will.
- `keystore.properties`: `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Android takes an update only from the key the installed copy has.

For Claude's answers, and for notes and threads as you said them, run [helper/helper.py](helper/helper.py) on a computer that is always on, where Claude Code and Codex are signed in, and
put it on your tailnet. It keeps Claude Code open, because starting that takes five seconds and an answer one. The recordings of notes, messages and what threads are about go through it to OpenAI,
where GPT-6.3 Astra writes them down; nothing else you say does. `WORDS` can name a file of names it should know, one on each line:

```sh
OWNER=you@example.com uv run helper/helper.py --port 8533
tailscale serve --bg --https=8533 http://127.0.0.1:8533     # shotgunHelper=https://<that computer>.<your tailnet>.ts.net:8533
```

How it works inside is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## On the phone, once

Settings > What it may do lists it all, and opens the right place for each: nearby devices (to find the car), the car itself (so that it connects without asking), the microphone,
notifications, notification access (to control players and stop alarms), display over other apps (to hear you while the phone is locked, and to open maps and Gemini), and
[Shizuku](https://shizuku.rikka.app/), which carries the sound, the map and the messages in the car. It also says when Google's Android Auto or AARE is still switched on: they would take the car first.

Shotgun uses Android Auto to show the car versions of Google Maps and Waze. It switches Android Auto on while the map is open and off again when you close it.
It has to be set up once, with the phone in your hand:

1. Switch Android Auto on in the phone's settings, open its settings there, and tap Version ten times for its developer settings.
2. In a car, or with the pretend one below, ask for directions. The phone says "Welcome to Android Auto, connected to Shotgun": tap Continue.

For Waze, finish its setup on the phone and allow precise location while using the app. Keep both map apps visible in Android Auto's launcher. Tested with Waze 5.30 in English and Android Auto 18.2. Changes to the launcher or Waze's controls can affect this integration.

Shotgun gives Android Auto access to your notifications, without which it shows nothing, and turns off its "Start music automatically". What it does with what it sees is in its own settings, under Notifications.
It takes only a car with a certificate that Google issued: that is the one the free head units share, fetched once from [opencardev/aasdk](https://github.com/opencardev/aasdk).

Many cars take only a certificate that Google issued. The app fetches the one in Google's own Android Auto from
[iscle/android-auto-certificates](https://github.com/iscle/android-auto-certificates), checks it, and gets the next one before it runs out.

With Tailscale, exclude Shotgun under App split tunneling: an app inside a VPN may not use the car's Wi-Fi. It reaches the tailnet all the same, by way of Shizuku.

To try it without a car: `adb shell am start-foreground-service -n com.espotek.shotgun/net.prototux.aare.service.ProjectionService -a net.prototux.aare.TEST`, then
`adb forward tcp:5277 localabstract:aare_hu`, and AARE's desktop head unit.

## Licence

GPL-3.0; see [LICENSE](LICENSE). It has AARE's code in it, which is under that. The fonts and icons that come with it are other people's and keep their own licences, which are beside them
(`fonts/` in each theme and in `settings/`, and `sdk/icons-LICENSE.txt`). The app icons in `tools/preview/app-icons` belong to the makers of those apps.
