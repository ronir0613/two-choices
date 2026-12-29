"""Everything you hear except speech, made from scratch. usage: python sound.py [only,these]"""
import numpy as np, os, subprocess, sys
SR = 44100; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'a'); R = np.random.default_rng(3)
t = lambda s: np.arange(int(SR * s)) / SR
noise = lambda s: R.standard_normal(int(SR * s))
def filt(x, lo, hi): X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-3; return np.fft.irfft(X / (1 + (lo / f) ** 4) ** .5 / (1 + (f / hi) ** 4) ** .5, len(x))
IR = [filt(noise(1.6) * np.exp(-t(1.6) * 4.2), 160, 5200) for _ in (0, 1)]; IR = [i / np.sqrt((i ** 2).sum()) for i in IR]
def room(x, wet=.25): n = len(x) + len(IR[0]); X = np.fft.rfft(x, n); d = np.zeros(n); d[:len(x)] = x; return np.stack([d + wet * np.fft.irfft(X * np.fft.rfft(i, n), n) for i in IR], 1)
OLD = 'bass brush coin door freeze law ring scrape smash tear whip'.split()  # made for earlier versions, not in the game now
ONLY = sys.argv[1].split(',') if len(sys.argv) > 1 else None
def save(n, x, peak=.8):
    if n not in ONLY if ONLY else n in OLD: return
    x = x if x.ndim == 2 else np.stack([x, x], 1); x = x / np.abs(x).max() * peak; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-b:a', '96k', f'{OUT}/{n}.ogg'], input=x.astype(np.float32).tobytes(), check=True)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def bass(m, s=1.1): # plucked double bass
    T = t(s); f = hz(m); g = 1 + .012 * np.exp(-T * 30); ph = 2 * np.pi * np.cumsum(f * g) / SR
    return sum(np.sin(ph * h + h) / h ** 1.25 * np.exp(-T * (1.6 + h * 1.5)) for h in range(1, 9)) * np.minimum(1, T * 260) + filt(noise(s), 500, 2600) * np.exp(-T * 90) * .25
def vibe(m, s=3.4): T = t(s); f = hz(m); return (np.sin(2 * np.pi * f * T) * np.exp(-T * 1.1) + .28 * np.sin(2 * np.pi * f * 4 * T) * np.exp(-T * 5) + .08 * np.sin(2 * np.pi * f * 10 * T) * np.exp(-T * 22)) * (1 + .32 * np.sin(2 * np.pi * 5.2 * T)) * np.minimum(1, T * 700)
def brush(s=.34, a=1.): T = t(s); return filt(noise(s), 2400, 9500) * np.minimum(1, T * 30) * np.exp(-T * 11) * a
def snap(): T = t(.12); return filt(noise(.12), 1200, 5200) * np.exp(-T * 75)
BEAT = 60 / 92; BARS = 16; N = int(SR * BEAT * 4 * BARS); at = lambda bar, beat: int(SR * BEAT * (bar * 4 + (int(beat) + (.66 if beat % 1 else 0))))
def mix(ev):
    y = np.zeros(N + SR * 6)
    for p, x, g in ev: y[p:p + len(x)] += x * g
    y = room(y, .3); L = y[:N].copy(); r = y[N:]; L[:len(r)] += r[:N]; return L # wraps round, so it loops without a seam
# D minor, walking, with the note that never quite belongs
W = [[38, 41, 45, 44], [43, 41, 40, 39], [38, 45, 48, 44], [43, 46, 45, 40]]; ev = []
for b in range(BARS):
    for q in range(4): ev.append((at(b, q), bass(W[b % 4][q] if b % 8 != 7 else [38, 38, 37, 36][q]), .9 if q % 2 == 0 else .75))
save('bass', mix(ev), .55)
ev = []
for b in range(BARS):
    for q in range(4): ev.append((at(b, q), brush(.4, 1), .5)); 
    for q in (1, 3): ev += [(at(b, q), snap(), .5), (at(b, q + .5), brush(.16), .4)]
save('brush', mix(ev), .22)
ev = []; C = [[62, 65, 69, 76], [61, 65, 70, 75], [62, 68, 69, 77], [58, 64, 68, 73]]
for b in range(0, BARS, 2):
    c = C[(b // 2) % 4]
    for i, m in enumerate(c): ev.append((at(b, 0) + i * 700, vibe(m, 4), .3))
    ev += [(at(b, 2.5), vibe(c[3] + (1 if b % 8 == 6 else 0)), .5), (at(b + 1, 1), vibe(c[1] + 12), .4), (at(b + 1, 2.5), vibe(c[2]), .38)]
save('vibes', mix(ev), .42)
ev = []
for b in range(BARS):
    for q in np.arange(0, 4, .5): ev.append((int(SR * BEAT * (b * 4 + q)), bass(26 if b % 4 < 3 else 27, .5), .8 if q % 1 == 0 else .45))
    if b % 2 == 0: ev += [(at(b, 0), vibe(m, 5), .22) for m in (50, 51, 57)]
save('pulse', mix(ev), .6)
# the house: a hum that sounds like a glass rim
T = t(20); h = sum(a * np.sin(2 * np.pi * f * T + p) * (1 + .3 * np.sin(2 * np.pi * k / 20 * T + p)) for f, a, p, k in ((55, 1, 0, 2), (110, .5, 1, 3), (164.8, .3, 2, 5), (329.6, .10, 3, 4), (659.2, .05, 1, 7))); f = SR; h2 = h.copy(); save('hum', h2, .35)
T = t(.7); th = np.sin(2 * np.pi * np.cumsum(120 * np.exp(-T * 22) + 48) / SR) * np.exp(-T * 9) + filt(noise(.7), 300, 3500) * np.exp(-T * 60) * .8; save('stamp', room(th, .3), .95)
save('lift', room(filt(noise(.1), 900, 5000) * np.exp(-t(.1) * 60), .1), .3)
T = t(.32); save('paper', filt(noise(.32), 1500, 8000) * np.sin(np.pi * T / .32) ** 2 * (1 + np.sin(T * 210) * .5), .3)
save('tear', filt(noise(.9), 700, 7000) * (np.abs(np.sin(t(.9) * 160 + 9 * t(.9) ** 2)) ** 3) * np.exp(-t(.9) * 2.4), .6)
c = np.zeros(int(SR * .5)); 
for k in range(2): x = sum(np.sin(2 * np.pi * q * t(.3)) * np.exp(-t(.3) * d) for q, d in ((2637, 16), (3951, 22), (5274, 34))); p = int(SR * .07 * k); c[p:p + len(x)] += x
save('coin', room(c, .15), .3); save('tick', room(snap(), .1), .3)
def ding(ms, g=0): y = np.zeros(int(SR * 4)); [y.__iadd__(np.pad(vibe(m, 3), (int(SR * .11 * i), 0))[:len(y)] if False else np.concatenate([np.zeros(int(SR * .11 * i)), vibe(m, 3), np.zeros(SR)])[:len(y)]) for i, m in enumerate(ms)]; return room(y, .35)
save('good', ding([62, 69, 74, 77]), .5); save('bad', ding([62, 61, 56, 50]), .5); save('law', ding([50, 57, 63, 68, 74]), .55)
T = t(2.6); on = (np.sin(2 * np.pi * 20 * T) > 0) * ((T % 1.3) < .8); r_ = (np.sin(2 * np.pi * 1350 * T) + np.sin(2 * np.pi * 1710 * T)) * on; save('ring', room(filt(r_, 600, 6000), .3), .4)
save('click', room(filt(noise(.12), 300, 4000) * np.exp(-t(.12) * 50) + np.pad(filt(noise(.06), 800, 6000) * np.exp(-t(.06) * 80), (int(SR * .06), 0))[:int(SR * .12)], .1), .5)
T = t(1.6); save('swell', room(filt(noise(1.6), 100, 900) * (T / 1.6) ** 3 + np.sin(2 * np.pi * np.cumsum(60 + 70 * T) / SR) * (T / 1.6) ** 2 * .6, .2), .5)
# one shot in a hard room, then the ears ring
T = t(3.2); crack = noise(3.2) * np.exp(-T * 95) * 3 + filt(noise(3.2), 60, 1400) * np.exp(-T * 15) * 5 + np.sin(2 * np.pi * np.cumsum(150 * np.exp(-T * 30) + 38) / SR) * np.exp(-T * 9) * 2.6; crack = np.tanh(crack * 1.7)
g_ = room(crack, .9); q = np.arange(len(g_)) / SR; g_ += (np.sin(2 * np.pi * 3950 * q) * np.minimum(1, q * 2) * np.exp(-q * .9) * .035)[:, None]; save('gun', g_, .98)
T = t(1.0); hb = sum(np.sin(2 * np.pi * np.cumsum(62 * np.exp(-np.maximum(0, T - o) * 5)) / SR) * np.exp(-np.maximum(0, T - o) * 17) * (T >= o) * a for o, a in ((0, 1), (.24, .7))); save('heart', hb, .7)
# the opening, and the first death. After everything else, so the sounds above never change
def pad(x, s, n): y = np.zeros(int(SR * n)); i = int(SR * s); x = x[:len(y) - i]; y[i:i + len(x)] = x; return y
T = t(4.5); save('logo', room(sum(np.sin(2 * np.pi * f * T + f) * a for f, a in ((55, 1), (82.4, .5), (110.3, .35), (220.5, .1))) * np.minimum(1, T * 1.4) * np.exp(-np.maximum(0, T - 1) * 1.1) + pad(filt(noise(.05), 900, 7000) * np.exp(-t(.05) * 110), .45, 4.5) * .8 + pad(filt(noise(.05), 700, 5000) * np.exp(-t(.05) * 110), .72, 4.5) * .8 + pad(vibe(81, 3), .95, 4.5) * .16, .5), .6)
T = t(1.8); save('freeze', room(filt(noise(1.8), 60, 900) * np.exp(-T * 16) * 5 + np.sin(2 * np.pi * np.cumsum(90 * np.exp(-T * 9) + 34) / SR) * np.exp(-T * 3.2) * 2.4 + filt(noise(1.8), 1800, 9000) * np.exp(-T * 34) * 1.4, .4), .85)
T = t(.42); save('whip', filt(noise(.42), 500, 5200) * np.sin(np.pi * T / .42) ** 3, .35)
def thump(a=1): T = t(.5); return (np.sin(2 * np.pi * np.cumsum(85 * np.exp(-T * 14) + 44) / SR) * np.exp(-T * 13) + filt(noise(.5), 90, 1300) * np.exp(-T * 38) * 1.6) * a
save('door', room(sum(pad(thump(a), s, 2.6) for s, a in ((0, 1), (.26, .8), (.5, 1), (1.15, .9), (1.36, 1.1))) + sum(pad(filt(noise(.05), 1500, 7000) * np.exp(-t(.05) * 90), s, 2.6) * .5 for s in (.8, .87, .95, 1.02, 1.7, 1.78)), .5), .8)
T = t(3); save('open', room(np.sin(2 * np.pi * np.cumsum(210 + 90 * np.sin(T * 2.4) + 25 * np.sin(T * 31)) / SR) * filt(noise(3), 1, 40) * np.sin(np.pi * np.minimum(1, T / 1.7)) ** 2 * .8 + pad(thump(1.5), 1.95, 3), .5), .6)
save('scrape', room(np.sign(np.sin(2 * np.pi * np.cumsum(170 + 60 * t(.7)) / SR)) * filt(noise(.7), 300, 3800) * np.sin(np.pi * t(.7) / .7), .35), .45)
save('smash', room(sum(pad(np.sin(2 * np.pi * f * t(.6)) * np.exp(-t(.6) * d), s, 1.6) for f, d, s in ((3100, 24, 0), (4270, 30, .02), (5230, 20, .05), (2510, 28, .09), (6100, 26, .16), (3700, 30, .27), (4800, 34, .38))) + pad(filt(noise(.3), 2500, 11000) * np.exp(-t(.3) * 26), 0, 1.6) * 2.4, .3), .6)
# big buttons, stage lamps, and the wall
T = t(.6); save('press', room(np.sin(2 * np.pi * np.cumsum(150 * np.exp(-T * 40) + 62) / SR) * np.exp(-T * 17) * 1.5 + filt(noise(.6), 500, 4200) * np.exp(-T * 95) * 1.6 + pad(filt(noise(.06), 900, 5200) * np.exp(-t(.06) * 120), .13, .6) * .7, .25), .9)
T = t(1.1); save('lamp', room(np.sin(2 * np.pi * np.cumsum(70 * np.exp(-T * 26) + 41) / SR) * np.exp(-T * 9) * 1.4 + filt(noise(1.1), 400, 3400) * np.exp(-T * 70) * 1.3 + (np.sin(2 * np.pi * 100 * T) + .5 * np.sin(2 * np.pi * 200 * T)) * np.exp(-T * 4) * .07, .55), .8)
T = t(1.4); save('splat', room(filt(noise(1.4), 120, 1500) * np.exp(-T * 24) * 3 + sum(pad(filt(noise(.09), 500, 3600) * np.exp(-t(.09) * 60), s, 1.4) * a for s, a in ((.07, .8), (.12, .5), (.21, .6), (.34, .35), (.62, .25), (.95, .2))), .3), .7)
# the room after dark: something very large and far away that never stops, and a building that isn't quite still
T = t(24); k = 2 * np.pi / 24; dr = sum(a * np.sin(2 * np.pi * round(f * 24) / 24 * T + 1.6 * np.sin(k * m * T)) * (.6 + .4 * np.sin(k * m * T + m)) for f, a, m in ((36.7, 1, 1), (38.9, .8, 2), (55.2, .5, 3), (73.4, .28, 2), (77.8, .22, 5), (116.5, .1, 4))); w_ = filt(noise(24), 90, 420); w_ = w_ * (.5 - .5 * np.cos(k * T)) + np.roll(w_, len(w_) // 2) * (.5 + .5 * np.cos(k * T)); dr += w_ * 1.1 * (.55 + .45 * np.sin(k * 3 * T)); save('dread', dr, .5)
T = t(1.8); save('creak', room(np.sin(2 * np.pi * np.cumsum(260 + 80 * np.sin(T * 1.7) + 30 * np.sin(T * 47)) / SR) * filt(noise(1.8), 1, 60) * np.sin(np.pi * T / 1.8) ** 2, .8), .22)
