# /// script
# requires-python = ">=3.12"
# ///
"""Makes the sounds of this theme, as an 8-bit console would: uv run make-sounds.py

  listening.wav   ba-doom, upwards: talk
  heard.wav       wo-doom, downwards: that was all
  working.wav     bup-bup, softly: still at it
  done.wav        bling, and Shifty whistles, as tapirs do
  message.wav     da-da-ding: there is one
  connected.wav   the console is switched on, and Shifty whistles

Two pulse waves and a triangle, whose pitch and loudness change sixty times a second and no more. They have nothing above
7 kHz, because a car takes its voices at 16 kHz, and little below 200 Hz, where the road is loud.

listening.wav is 6 dB quieter than the phone's own voice, as the microphone hears it too. Over the first word, and as loud as the driver, it cost Google's
recogniser three more of 20 commands, "yes" and "add a note" among them; 6 dB below the driver it cost one (with road noise, 2027-01-01).
"""
import math
import wave
from array import array
from pathlib import Path

RATE = 48_000
FRAME = RATE // 60
TOP = 7_000
STEPS = 15  # a console has sixteen levels of loudness


def pulse(duty):
    """How much there is of each overtone in a pulse wave that is up for `duty` of the time."""
    return lambda n: 2 / (n * math.pi) * math.sin(math.pi * n * duty)


def triangle(n):
    return 8 / math.pi**2 / n**2 * (-1) ** (n // 2) if n % 2 else 0


def note(into, wave_of, at, frames, start, end, loud, fade=1.0):
    """Adds a note to `into`: from frame `at` on, gliding from `start` to `end` Hz. `fade` is how much of its loudness it loses by its end."""
    phase = 0.0
    for frame in range(frames):
        along = frame / max(1, frames - 1)
        pitch = start * (end / start) ** along
        level = loud * round((1 - fade * along) * STEPS) / STEPS
        overtones = [(n, wave_of(n)) for n in range(1, int(TOP / pitch) + 1)]
        for i in range(FRAME):
            # The steps between two levels are rounded off over a millisecond, or each would click.
            edge = min(1, i / 48, (FRAME - i) / 48) if frame in (0, frames - 1) else 1
            phase += pitch / RATE
            into[(at + frame) * FRAME + i] += level * edge * sum(much * math.sin(2 * math.pi * n * phase) for n, much in overtones)


def sound(name, frames, *notes, peak):
    samples = [0.0] * (frames * FRAME)
    for n in notes:
        note(samples, *n)
    most = max(map(abs, samples))
    with wave.open(str(Path(__file__).parent / f"{name}.wav"), "wb") as out:
        out.setparams((1, 2, RATE, 0, "NONE", ""))
        out.writeframes(array("h", (round(s / most * peak * 32_767) for s in samples)).tobytes())
    print(f"{name}.wav: {frames / 60:.2f} s")


THIN, FULL = pulse(0.25), pulse(0.5)
C4, E4, G4, C5, E5, A5, C6, D6, E6, G6, C7 = (440 * 2 ** ((n - 69) / 12) for n in (60, 64, 67, 72, 76, 81, 84, 86, 88, 91, 96))

sound("listening", 15, (THIN, 0, 3, G4, G4, 0.7, 0.3), (FULL, 4, 11, C5, C5, 0.6), (triangle, 4, 11, C5, C4, 1.0, 0.8), peak=0.2)
sound("heard", 18, (THIN, 0, 5, G4, C5, 0.7, 0.2), (FULL, 6, 12, E4, E4, 0.6), (triangle, 6, 12, G4, C4 * 0.75, 1.0, 0.8), peak=0.33)
sound(
    "done", 36,
    (THIN, 0, 2, C6, C6, 0.6, 0.2), (THIN, 2, 2, E6, E6, 0.6, 0.2), (THIN, 4, 2, G6, G6, 0.6, 0.2), (THIN, 6, 16, C7, C7, 0.7),
    (triangle, 24, 5, 1_500, 2_550, 0.5, 0.0), (triangle, 29, 6, 2_550, 1_800, 0.5),
    peak=0.4,
)
sound("working", 10, (FULL, 0, 3, C5, C5, 0.5), (triangle, 0, 3, C5, G4, 1.0), (FULL, 6, 3, C5, C5, 0.5), (triangle, 6, 3, C5, G4, 1.0), peak=0.16)
sound("message", 27, (THIN, 0, 3, A5, A5, 0.7, 0.4), (THIN, 5, 3, A5, A5, 0.7, 0.4), (THIN, 10, 17, D6, D6, 0.8), (triangle, 10, 17, D6, D6, 0.6), peak=0.35)
sound(
    "connected", 52,
    (FULL, 0, 5, C4, C4, 0.6, 0.3), (FULL, 5, 5, E4, E4, 0.6, 0.3), (FULL, 10, 5, G4, G4, 0.6, 0.3), (FULL, 15, 22, C5, C5, 0.6), (THIN, 15, 22, E5, E5, 0.4), (triangle, 15, 22, C4, C4, 0.9),
    (triangle, 40, 5, 1_500, 2_550, 0.5, 0.0), (triangle, 45, 7, 2_550, 1_800, 0.5),
    peak=0.33,
)
