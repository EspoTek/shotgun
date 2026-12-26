# Shotgun

Rides along and does what you say: answers the steering wheel's voice button, and looks however you like.

It is an Android app for the car's screen, through [AARE](https://github.com/prototux/AARE), the open-source phone side of Android Auto. No AI is
involved: a fixed list of commands, each handed to the app that does it. Everything it shows is a **theme**, which is an ordinary web page.

| Say | It |
|---|---|
| "Play Sultans of Swing" | plays it in NewPipe |
| "Play John 3:16" | plays that verse in the Bible app |
| "Message Mum saying I'm late", "WhatsApp …", "Telegram …" | reads it back, and sends it once you say yes |
| "Navigate to Bunnings", "Waze to the airport" | starts directions |
| "Take a note ring the plumber" | saves it in Documents/Car notes |
| "Open a thread about the login page" | starts one in T3 Code |
| "Stop the alarm" | stops the one that is ringing |
| "Gemini, turn on the lights" | hands the sentence to the phone's Gemini |
| "Set theme sprinkle party", "next theme", "what themes are there" | changes how it all looks |

## Themes

Seven come with it: **Terminal** (t3tui, with Shifty the Tapir), **Everyday**, **Sprinkle Party**, **Tape Deck**, **Headline**, **Topo** and **Quest**. In the car nothing in them moves. Each has settings of its own on the phone, under Settings > Themes, and any can be copied,
changed and put back as a `.zip`. [docs/THEMES.md](docs/THEMES.md) is all there is to know to make one; `themes/blank` is a whole one in forty lines without JavaScript.

```sh
uv run tools/preview.py          # every theme in a browser, with a made-up car behind it
uv run tools/shoot.py tui        # pictures of one in every scene, and what is too small or sticks out
```

## Building

```sh
./gradlew :core:test :app:testDebugUnitTest :app:assembleRelease
```

It needs Java 17, the Android SDK, and two files that are never committed:

- `local.properties`: `sdk.dir`, and `androidLinkHub`, the `http://` address of an Android Link hub. That is a private server which sends the messages.
  Without one, give any address: messages won't work, and everything else will.
- `keystore.properties`: `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Android takes an update only from the key the installed copy has.

How it works inside is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## On the phone, once

Settings > What it may do lists it, and opens the right place for each: the microphone, notifications, notification access (to control players and stop alarms), display over
other apps (to hear you while the phone is locked, and to open Maps, Waze and Gemini), and Shizuku (so that Gemini hears you). In AARE, choose Shotgun under Voice assistant > What the voice button opens.

## Licence

MIT; see [LICENSE](LICENSE). The fonts and icons that come with it are other people's and keep their own licences, which are beside them (`fonts/` in each theme and in `settings/`,
and `sdk/icons-LICENSE.txt`). The app icons in `tools/preview/app-icons` belong to the makers of those apps.
