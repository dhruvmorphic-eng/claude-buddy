# Builds Buddy's two tiny 8-bit chirps into sounds/. Tweak and re-run:
#   uv run --with numpy python scripts/make-sounds.py
import numpy as np, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "sounds")

def note(freq, dur, duty=0.25):
    t = np.arange(int(SR * dur)) / SR
    sq = np.where((t * freq) % 1 < duty, 1.0, -1.0)          # pulse wave, NES-ish
    env = np.minimum(1, t / 0.004) * np.exp(-t * 9)          # quick attack, soft decay
    fade = np.minimum(1, (dur - t) / 0.012)                  # no click at the end
    return sq * env * fade

def gap(dur): return np.zeros(int(SR * dur))

def save(name, x, peak_db=-12):
    x = x / np.abs(x).max() * 10 ** (peak_db / 20)
    with wave.open(os.path.join(OUT, name), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((x * 32767).astype(np.int16).tobytes())

# needs you: two quick rising blips
save("needs-you.wav", np.concatenate([note(880, .09), gap(.03), note(1318.5, .13)]))
# done: happy three-note arpeggio (C6 E6 G6)
save("done.wav", np.concatenate([note(1046.5, .08), note(1318.5, .08), note(1568, .2, .5)]))
print("ok")
