"""Cuts the recorded screams for each person, and makes the shaking breaths. The recordings are listed in docs/ASSET_SOURCES.md.
usage: python screams.py <folder with the unpacked recordings>"""
import numpy as np, os, subprocess, sys
SR = 44100; IN = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'a')
Y, W, F, A = 'a/o/yelling sounds/', 'b/screams.ogg', 'd/o/', 'e/o/'
# file, start, end, speed (higher and shorter above 1). Two each, so the same person never screams the same way twice.
WHO = {'kai': [(Y + '3yell9.wav', .33, 2, 1.06), (Y + '3yell14.wav', .2, 1.3, 1.06)], 'damian': [(Y + '2yell8.wav', .12, 1.5, .96), (Y + '2yell4.wav', .6, 2, .96)], 'leo': [(Y + '3yell1.wav', .33, 2, .88), (Y + '3yell2.wav', .2, 1.5, .88)],
       'marcus': [(Y + 'yell10.wav', .26, 2, .93), (Y + 'yell11.wav', .42, 2.3, .93)], 'omar': [(Y + 'yell1.wav', 1.42, 2.9, 1), (Y + 'yell4.wav', .42, 1.5, 1)], 'theo': [(Y + '3yell13.wav', .04, 3, 1), (Y + '3yell10.wav', .18, 1.5, 1)], 'walt': [(A + 'aargh5.ogg', 0, 1.05, .92), (A + 'aargh4.ogg', 0, .9, .9)],
       'nia': [(F + '3.ogg', .04, 1.31, 1), (F + '4.ogg', 0, .9, .92)], 'zara': [(W, .02, 1.4, 1), (W, 1.76, 3, .98)], 'maya': [(F + '2.ogg', 0, 1.25, 1.05), (F + '1.ogg', 0, .6, 1.03)], 'dana': [('c/fs1.ogg', .6, 1.8, .92), (F + '3.ogg', .04, 1.31, .88)],
       'ivy': [(W, 1.76, 3, 1.06), (W, 5.17, 6.5, 1)], 'celeste': [(F + '4.ogg', 0, .92, 1), ('c/fs1.ogg', .6, 1.8, 1)], 'bea': [(W, 3.38, 4.9, .87), (F + '2.ogg', 0, 1.25, .88)]}
def band(x, lo, hi): X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-3; return np.fft.irfft(X / (1 + (lo / f) ** 4) ** .5 / (1 + (f / hi) ** 4) ** .5, len(x))
R = np.random.default_rng(8); T = np.arange(int(SR * 1.5)) / SR; IR = band(R.standard_normal(len(T)) * np.exp(-T * 4.6), 180, 5200); IR /= np.sqrt((IR ** 2).sum())
def save(name, x, wet, loud):
    n = len(x) + len(IR); y = np.pad(x, (0, len(IR))) + wet * np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(IR, n), n); w = SR // 20; r = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same')); y = y / np.percentile(r[r > r.max() * .3], 60) * loud; y = np.tanh(y * 1.1) / 1.1
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-b:a', '80k', f'{OUT}/{name}.ogg'], input=y.astype(np.float32).tobytes(), check=True)
for w, takes in WHO.items():
    for i, (f, a, b, k) in enumerate(takes):
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{IN}/{f}', '-af', f'atrim={a}:{b},asetpts=PTS-STARTPTS,highpass=f=120,aresample={SR},asetrate={int(SR * k)},aresample={SR}', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
        n = int(SR * .012); x[:n] *= np.linspace(0, 1, n); n = min(len(x), int(SR * .08)); x[-n:] *= np.linspace(1, 0, n); save(f'{w}_scream{i + 1}', x, .45, .3)
# somebody trying not to be heard: breath dragged in, held, let out in pieces
def puff(s, lo, hi, up): m = int(SR * s); v = np.arange(m) / m; return band(R.standard_normal(m), lo, hi) * (v ** 1.5 * np.minimum(1, (1 - v) * 10) if up else np.minimum(1, v * 14) * (1 - v) ** 1.6) * (1 + .5 * np.sin(2 * np.pi * (9 + 4 * R.random()) * v * s + R.random() * 6))
gap = lambda s: np.zeros(int(SR * s))
for i in range(4): save(f'breath{i + 1}', np.concatenate([puff(.38 + .1 * R.random(), 900, 3600, True), gap(.12), *[q for k in range(3 + i % 2) for q in (puff(.13 + .06 * R.random(), 700, 2600, True) * .7, gap(.05))], gap(.1), puff(.8, 350, 1700, False) * .8]), .3, .09)
# your own breathing, close, over and over
L = int(SR * 3.2); y = np.zeros(L); p = puff(1.15, 700, 2600, True) * .55; y[:len(p)] += p; p = puff(1.35, 300, 1500, False); s = int(SR * 1.42); y[s:s + len(p)] += p; y = y / np.abs(y).max() * .5
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-b:a', '64k', f'{OUT}/breathe.ogg'], input=y.astype(np.float32).tobytes(), check=True)
# running shoes on concrete, and a chair thrown back
def hit(): m = int(SR * .16); v = np.arange(m) / SR; return band(R.standard_normal(m), 90, 1500) * np.exp(-v * 42) + np.sin(2 * np.pi * 78 * v) * np.exp(-v * 30) * .7
z = np.zeros(int(SR * 2.6)); q = np.random.default_rng(3); t = .02
while t < 2.3: h = hit() * (.8 + .4 * q.random()); s = int(SR * t); z[s:s + len(h)] += h; t += .185 + .03 * q.random()
save('steps', z, .35, .2)
