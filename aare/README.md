# The car's side

Android Auto's protocol from the phone's end, wireless and over a cable, with the car's picture, sound, microphone and buttons. It is cut out of
[AARE](https://github.com/prototux/AARE) (GPL-3.0) at commit `7f5c3429` of 2026-12-22, together with `../aap`, which is AARE's module of that name as it is but for a few imports.

The files kept their names and their package, `net.prototux.aare`, so that a fix made there can be found and brought over: compare
`app/src/main/java/net/prototux/aare/…` in AARE with `src/main/java/net/prototux/aare/…` here.

| | |
|---|---|
| as they were, or nearly | `transport/`, `video/` but for its display, most of `privileged/`, `audio/CarAudioOut`, `car/CarAudioFocus`, `car/TouchMapper`, `launch/Launch…` |
| cut down | `audio/PcmSources`, `audio/ShellAudioService`, `audio/MicRouter`, `launch/LaunchHostService`, `launch/AppLauncher` |
| written again, on the same lines | `car/CarSession`, `service/ProjectionService`, `video/ProjectionDisplay` |
| cut down, and brought in later (`host/` at `9a82bb05` of 2026-12-24) | `host/`, `car/CarData`, `media/ArtLoader`, `ui/` |
| new | `calls/`, `host/HostedApp`, `transport/wireless/CarLookout`, `car/CarFront` (what the app in front of this is asked for), `cert/CarCertificate`, `launch/AppView`, `transport/AdbHeadUnit` |

Left out: AARE's own screens, root, screen capture, instrument clusters, knobs, OBD, and its rules for particular cars (`vehicles.json`).
If a car other than the owner's doesn't work, that last one is where to look first.

There is one way for each thing. Sound goes through Shizuku, as an audio policy with music and voices apart. The picture is H.264. A wireless car is taken for one with an adapter
(`WirelessHandshake.ADAPTER`), and any certificate it shows is fine, because the Bluetooth pairing already says who it is; a car on a cable has to be trusted once.
