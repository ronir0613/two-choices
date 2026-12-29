"""The screams and the crying, one of each for every person, made from scratch. usage: python screams.py [who,who]"""
import numpy as np, os, subprocess, sys
SR = 44100; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'a')
# highest note (Hz), size of the throat (1 = a tall man), how torn the voice is, seconds, how high they cry
WHO = {'nia': (930, 1.16, .5, 1.5, 400), 'kai': (640, 1.03, .75, 1.35, 270), 'zara': (1120, 1.18, .35, 1.7, 430), 'damian': (520, 1.0, .85, 1.25, 215), 'maya': (1240, 1.2, .45, 1.8, 470), 'leo': (450, .95, 1.0, 1.4, 180), 'dana': (820, 1.13, .7, 1.2, 360)}
OPEN = ((950, 190, 1), (1480, 220, .85), (3050, 330, .6), (4200, 500, .4), (6200, 1200, .14))  # a mouth as wide as it goes
SOFT = ((640, 130, 1), (1150, 160, .5), (2600, 260, .2), (3600, 400, .08))
def band(x, lo, hi): X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-3; return np.fft.irfft(X / (1 + (lo / f) ** 4) ** .5 / (1 + (f / hi) ** 4) ** .5, len(x))
def wander(R, n, hz): x = band(R.standard_normal(n), .4, hz); return x / (np.abs(x).max() + 1e-9)
def throat(f, form, k): return sum(g / (1 + ((f - c * k) / (w * k)) ** 2) for c, w, g in form) + .015
def voice(R, f0, form, k, torn, tilt, breath):
    n = len(f0); T = np.arange(n) / SR; f0 = f0 * (1 + .012 * wander(R, n, 60) + .034 * wander(R, n, 8)); ph = 2 * np.pi * np.cumsum(f0) / SR; y = np.zeros(n)
    for h in range(1, int(11000 / f0.min()) + 1):
        f = f0 * h; y += np.sin(ph * h + h * h * .7) * throat(f, form, k) * h ** -tilt * (f < 11000)
        if torn > .2: y += np.sin(ph * (h - .5) + h) * throat(f - f0 / 2, form, k) * h ** -tilt * .38 * torn * np.clip(wander(R, n, 5) + .35, 0, 1)  # the voice splits
    rough = 1 - torn * .5 * (.5 + .5 * np.sin(2 * np.pi * np.cumsum(62 + 22 * wander(R, n, 6)) / SR)) * (.6 + .4 * wander(R, n, 14))
    air = sum(band(R.standard_normal(n), (c - w) * k, (c + w) * k) * g for c, w, g in form); return y / np.abs(y).max() * rough + air / np.abs(air).max() * breath
IRR = np.random.default_rng(8); IRT = np.arange(int(SR * 1.5)) / SR; IR = [band(IRR.standard_normal(len(IRT)) * np.exp(-IRT * 4.6), 180, 5200) for _ in (0, 1)]; IR = [i / np.sqrt((i ** 2).sum()) for i in IR]
def save(name, x, wet, peak):
    n = len(x) + len(IR[0]); X = np.fft.rfft(x, n); d = np.zeros(n); d[:len(x)] = x; y = np.stack([d + wet * np.fft.irfft(X * np.fft.rfft(i, n), n) for i in IR], 1); y = y / np.abs(y).max() * peak
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-ac', '1', '-c:a', 'libvorbis', '-b:a', '72k', f'{OUT}/{name}.ogg'], input=y.astype(np.float32).tobytes(), check=True)
for i, (w, (top, k, torn, secs, low)) in enumerate(WHO.items()):
    if len(sys.argv) > 1 and w not in sys.argv[1].split(','): continue
    R = np.random.default_rng(40 + i); n = int(SR * secs); u = np.arange(n) / n
    f0 = top * np.interp(u, [0, .07, .2, .55, .8, 1], [.5, .86, 1, .97, .88, .5]); env = np.interp(u, [0, .035, .15, .7, .9, 1], [0, .75, 1, .9, .5, 0])
    s = np.tanh(voice(R, f0, OPEN, k, max(torn, .6), .55, .2) * 1.9) * env; save(f'{w}_scream', s, .5, .9)
    # a breath dragged in, then three sobs that fall
    parts = []; m = int(SR * .42); v = np.arange(m) / m; parts.append(band(R.standard_normal(m), 900 * k, 3400 * k) * v ** 1.6 * np.minimum(1, (1 - v) * 14) * 1.1)
    for a, l in ((1, .3), (.75, .24), (.5, .34)):
        m = int(SR * l); v = np.arange(m) / m; parts += [np.zeros(int(SR * (.07 + R.random() * .08))), voice(R, low * a ** .2 * np.interp(v, [0, .2, 1], [.95, 1.18, .74]), SOFT, k, torn * .35, 1.1, .4) * np.sin(np.pi * v ** .6) ** 1.3 * a * .8]
    save(f'{w}_cry', np.concatenate(parts), .4, .7)
    print(w, 'done', flush=True)
