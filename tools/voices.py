"""Speak every line in src/script.json with Kokoro on this computer. Only new or changed lines are recorded.
usage: python voices.py <folder with the Kokoro model> <who,who>"""
import sys, json, os, subprocess, numpy as np, onnxruntime as ort
from kokoro_onnx import Kokoro
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = f'{ROOT}/public/v'; os.makedirs(OUT, exist_ok=True)
M, who = sys.argv[1], sys.argv[2].split(','); S = json.load(open(f'{ROOT}/src/script.json', encoding='utf8'))
so = ort.SessionOptions(); so.intra_op_num_threads = 3
k = Kokoro.from_session(ort.InferenceSession(f'{M}/kokoro-v1.0.onnx', so, providers=['CPUExecutionProvider']), f'{M}/voices-v1.0.bin')
mix = lambda **v: sum(k.get_voice_style(n) * w for n, w in v.items())
# voice, speed, pitch
V = {'host': (mix(bm_lewis=.55, bm_george=.45), .84, .88), 'damian': (mix(bm_fable=.6, bm_george=.4), .97, .98), 'zara': (mix(bf_isabella=.6, bf_emma=.4), 1.0, .97), 'nia': (mix(af_kore=.5, af_nova=.5), 1.0, .95),
     'kai': (mix(am_puck=.75, am_liam=.25), 1.08, 1.05), 'dana': (mix(bf_alice=.6, bf_lily=.4), .86, .9), 'maya': (mix(af_nicole=.35, af_heart=.65), .94, 1.03), 'leo': (mix(am_onyx=.5, am_fenrir=.5), 1.0, .9)}
ROOMY = 'highpass=f=70,equalizer=f=2800:t=q:w=1.2:g=2,aecho=0.9:0.4:23|41:0.10|0.06'
VAST = 'equalizer=f=110:t=q:w=1:g=5,aecho=0.9:0.6:90|170|290:0.24|0.16|0.09'
SHAKEN = 'tremolo=f=6.5:d=0.18,'  # just after the first shot
def mouth(a, sr):
    n = sr // 25; r = np.array([np.sqrt((a[i:i + n] ** 2).mean()) for i in range(0, len(a), n)]); top = np.percentile(r, 92) + 1e-6; v = np.clip(r / top, 0, 1) ** .7; v[r < top * .08] = 0; return ''.join(str(int(round(x * 9))) for x in v)
for w in who:
    lines = dict(S[w]); 
    f = f'{OUT}/{w}.json'; env = json.load(open(f)) if os.path.exists(f) else {}; v, sp, pitch = V[w]
    for key, text in lines.items():
        mp3 = f'{OUT}/{w}_{key}.mp3'
        if key in env and env[key][0] == text and os.path.exists(mp3): continue
        up = 1.1 if w != 'host' and key in ('in', 'z1') else 1; a, sr = k.create(text, voice=v, speed=sp * up / pitch, lang='en-gb'); a = np.asarray(a, np.float32); a = a / (np.abs(a).max() + 1e-6) * .8
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f'asetrate={int(sr * pitch)},aresample=44100,{dict(host=VAST).get(w, ROOMY)},{SHAKEN if key in ('z1', 'z2') else ''}loudnorm=I=-17:TP=-2,aresample=44100,aformat=sample_fmts=s16p', '-c:a', 'libmp3lame', '-b:a', '64k', mp3], input=a.tobytes(), check=True)
        env[key] = [text, mouth(a, int(sr * pitch))]; json.dump(env, open(f, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print('done', w, len(lines), flush=True)
