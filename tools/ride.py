"""The sound of the taxi ride: a song on a small, turned-down car radio, the road, the rain, and a blip for each bit of caption.
   python tools/ride.py <song.mp3> <start second> <out.wav>"""
import json, pathlib, subprocess, sys, wave
import numpy as np
src, at, out = sys.argv[1:]; SR = 44100; J = json.loads((pathlib.Path(__file__).parent / 'taxi.json').read_text(encoding='utf8')); N = int(J['length'] * SR); t = np.arange(N) / SR; rng = np.random.default_rng(4)
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', at, '-t', '36', '-i', src, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).copy(); a = np.pad(a, (0, max(0, N - len(a))))[:N]
def band(x, lo, hi, s=2):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / np.sqrt(1 + (lo / np.maximum(f, 1)) ** (2 * s)) / np.sqrt(1 + (f / hi) ** (2 * s)), len(x))
env = lambda pts: np.interp(t, *zip(*pts)); noise = lambda n=N: rng.standard_normal(n); db = lambda x: round(20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9), 1)
# --- the radio: one small speaker in a dashboard, driven a bit hard, in a box of a car, on a weak station
a /= np.sqrt(np.mean(a ** 2)); inside = np.tanh(band(a, 380, 2700, 3) * 2.1) * .42; inside += .5 * band(inside, 850, 1500, 2)
for d, g in ((.007, .3), (.013, .2), (.023, .12)): k = int(d * SR); inside[k:] += inside[:-k] * g
drift = band(noise(), 0.01, .7, 1); drift /= np.abs(drift).max(); inside *= 1 + .16 * drift; outside = band(inside, 200, 800, 3) * 1.1
hiss = band(noise(), 1100, 4200) * .022 * (1.2 - .8 * drift); crack = np.zeros(N)
for i in rng.integers(0, N - 200, 80): crack[i:i + 60] += rng.uniform(.02, .09) * np.exp(-np.arange(60) / 9) * rng.choice([-1, 1])
near = env([(0, 0), (6.9, .10), (7.05, .5), (13.9, .5), (14.05, .72), (20.4, .72), (20.55, .5), (27.4, .5), (27.55, 0)]); far = env([(0, .1), (1.5, .42), (6.9, .42), (7.1, 0), (27.4, 0), (27.6, .5), (29.3, .5), (31.2, .22), (33.2, 0)])
tune = env([(0, 0), (14, 0), (14.05, 1), (14.3, 0)]); radio = inside * near * (1 - .7 * tune) + outside * far + (hiss + crack) * (near + far * .3) + band(noise(), 1200, 4000) * tune * .10
# --- outside: road, engine, rain, wind, one wiper
road = band(np.cumsum(noise()) * .02, 45, 420); road /= np.abs(road).max(); engine = (np.sin(2 * np.pi * 47 * t + .6 * np.sin(2 * np.pi * .4 * t)) + .5 * np.sin(2 * np.pi * 94 * t)) * .05
drive = env([(0, .1), (6.9, .16), (7.1, .42), (27.4, .42), (27.6, .15), (29.2, .15), (30, .5), (32.2, .16), (34, 0)]); rain = band(noise(), 1800, 7000) * .011 * env([(0, .4), (7, 1), (27.4, 1), (27.6, 1.5), (35.5, 1.5)]); wind = band(noise(), 120, 600) * .05 * (1 + .5 * np.sin(t * .9)) * env([(0, .3), (27.4, 0), (27.7, .6), (33, 1.2), (35.5, 1.2)])
wipe = np.zeros(N)
for k in np.arange(20.6, 27.3, 1.5): i = int(k * SR); n = int(.5 * SR); wipe[i:i + n] += band(noise(n), 300, 1400) * .05 * np.sin(np.linspace(0, np.pi, n))
# --- the captions: a 45 ms blip on every second letter, the first of each word a touch lower, and a longer, lower one to end on
blip = np.zeros(N); count = 0
def one(at, f, ms, g):
    n = int(ms / 1000 * SR); x = np.arange(n) / SR; w = np.sin(2 * np.pi * f * x) + .33 * np.sin(2 * np.pi * 3 * f * x) + .14 * np.sin(2 * np.pi * 5 * f * x); w *= np.minimum(1, x / .003) * np.exp(-x / (ms / 1000) * 3.2) * np.minimum(1, (n - np.arange(n)) / (.004 * SR)); i = int(at * SR); m = min(n, N - i); blip[i:i + m] += w[:m] * g
for b, _, words in J['say']:
    wait = 0; k = 0
    for i, c in enumerate(words):
        when = b + i / J['speed'] + wait
        if c.isalnum() or c == "'":
            if k % 2 == 0: one(when, 440 * 2 ** (rng.integers(-2, 3) / 12) * (.94 if k == 0 else 1), 45, .13); count += 1
            k += 1
        else: k = 0
        if c == '.' and i < len(words) - 1: wait += J['breath']
    one(b + len(words) / J['speed'] + wait, 330, 80, .10)
bed = (road * .35 + engine) * drive + rain + wind + wipe; mix = radio * .17 + bed + blip; mix *= env([(0, 0), (.8, 1), (34.6, 1), (35.5, 0)]); g = .60 / np.abs(mix).max(); mix *= g
w = wave.open(out, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes()); w.close()
S = lambda x, p, q: db(x[int(p * SR):int(q * SR)]); print(count, 'blips | mix', [S(mix, *p) for p in ((1, 7), (7, 14), (14, 20.5), (20.5, 27.5), (27.5, 31), (31, 35))]); print('radio against everything else', [round(S(radio * .17, *p) - S(bed, *p), 1) for p in ((2, 7), (7.2, 14), (14.4, 20.5), (20.7, 27.4), (28, 30))])
