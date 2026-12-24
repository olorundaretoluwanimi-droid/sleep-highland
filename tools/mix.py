# Soundtrack: Nicole's voice (+ the channel intro) over an original generated score and a generated winter bed → soundtrack.m4a (48 kHz stereo)
# python tools/mix.py <intro_at: start|tag> <total seconds>
# Score: felt-piano chords + soft pad in D major, 6-min loop made seamless by circular reverb; low-passed ~3.5 kHz, ~19 dB under the voice.
# Bed: rain on shingles, low wind gusts, distant surf, soft fire — all noise-built loops of different lengths, shaped by the story's beats.
import sys, json, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly
import imageio_ffmpeg

SR = 48000
INTRO_AT, TOTAL = sys.argv[1], float(sys.argv[2])
rng = np.random.default_rng(7)
db = lambda d: 10 ** (d / 20)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def rms(x): return np.sqrt(np.mean(x ** 2) + 1e-12)
def circ(x, n):   # make a filtered noise loop seamless: filter 3 copies, keep the middle one
    return x[n:2 * n]

# ——— voice + intro ———
tm = json.load(open('audio/timings.json'))
v, vsr = sf.read('audio/voice.wav', dtype='float32')
import os
if os.path.exists('audio/voice_b0.wav'):   # splice in the redone welcome (beat 0) and shift every later time
    v0, _ = sf.read('audio/voice_b0.wav', dtype='float32'); t0j = json.load(open('audio/timings_b0.json'))
    b1 = next(x['t'] for x in tm['marks'] if x.get('beat') == 1); d = len(v0) / vsr - b1
    v = np.concatenate([v0, v[int(b1 * vsr):]])
    tm['marks'] = [dict(x, t=round(x['t'] + d, 2)) for x in tm['marks'] if x.get('beat', 0) >= 1] + [dict(beat=0, t=0.0)]
    tm['paras'] = t0j['paras'] + [dict(p, a=round(p['a'] + d, 2), b=round(p['b'] + d, 2)) for p in tm['paras'] if p['beat'] >= 1]
v = resample_poly(v, SR, vsr).astype(np.float32)
it, isr = sf.read('audio/intro.wav', dtype='float32')
if it.ndim > 1: it = it.mean(1)
it = resample_poly(it, SR, isr).astype(np.float32)
v *= db(-20) / rms(v[v != 0] if np.any(v) else v); it *= db(-20) / rms(it[np.abs(it) > 1e-4])
LEAD = 3.0
tag = next((m['t'] for m in tm['marks'] if m.get('tag')), 0.0)
if INTRO_AT == 'start':
    voice = np.concatenate([np.zeros(int(LEAD * SR)), it, np.zeros(int(2.0 * SR)), v]); shift = LEAD + len(it) / SR + 2.0; ins = None
else:
    k = int(tag * SR); voice = np.concatenate([np.zeros(int(LEAD * SR)), v[:k], np.zeros(int(1.0 * SR)), it, np.zeros(int(2.0 * SR)), v[k:]]); shift = LEAD; ins = (tag, len(it) / SR + 3.0)
def T(t):   # voice-file time → soundtrack time
    return t + shift + (ins[1] if ins and t >= ins[0] else 0)
beats = {m['beat']: round(T(m['t']), 2) for m in tm['marks'] if 'beat' in m}
VEND = len(voice) / SR
json.dump(dict(beats=beats, voice_end=round(VEND, 2), total=TOTAL, intro=INTRO_AT, paras=[dict(p, a=round(T(p['a']), 2), b=round(T(p['b']), 2)) for p in tm['paras']]), open('audio/timeline.json', 'w'), indent=1)
print('beats', beats, 'voice ends', round(VEND / 60, 2), 'min')

# ——— score: 6-min loop, the wintry variation (same felt piano + pad, slower and sparser, a high bell note now and then) ———
LOOP = 360; N = LOOP * SR; tt = np.arange(N) / SR
D = 293.66 / 2   # D3
def hz(semi): return D * 2 ** (semi / 12)
CH = [[-7, 0, 4, 9, 14], [0, 7, 12, 16, 21], [-3, 4, 9, 12, 19], [-5, 2, 7, 11, 14], [-10, 2, 5, 9, 14], [-7, 2, 7, 11, 16]]   # Gadd9, Dmaj, Bm7, Aadd, Em9, G6/9
score = np.zeros(N, np.float32)
def piano(f, dur, vel):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum((.6 ** h) * np.sin(2 * np.pi * f * (h + 1) * t * (1 + .0004 * h)) * np.exp(-t * (1.0 + h * .9)) for h in range(5))
    return (s * np.minimum(1, t / .014) * vel).astype(np.float32)
def bell(f, dur, vel):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * .9) + .35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 2.2) + .15 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 4)
    return (s * np.minimum(1, t / .004) * vel).astype(np.float32)
def put(x, a, p): idx = (int(a * SR) + np.arange(len(p))) % N; np.add.at(x, idx, p)
t0, ci = 1.0, 0
while t0 < LOOP:
    ch = CH[ci]; vel = .45 + .3 * rng.random()
    for j, s in enumerate(sorted(rng.choice(ch, size=rng.integers(2, 4), replace=False))):
        put(score, t0 + j * (.1 + .14 * rng.random()), piano(hz(s + 12), 8.0, vel * (.8 if j else 1)))
    if rng.random() < .3: put(score, t0 + 3 + 1.5 * rng.random(), bell(hz(rng.choice(ch) + 36), 6.0, vel * .16))
    t0 += 7.0 + 4.0 * rng.random()
    if rng.random() < .4: ci = (ci + rng.choice([1, 2, 3])) % len(CH)
pad = np.zeros(N, np.float32); seg = LOOP / 15
for i in range(15):
    ch = CH[(i * 2) % len(CH)]; c = (i + .5) * seg; w = np.clip(1 - np.abs(((tt - c + LOOP / 2) % LOOP) - LOOP / 2) / (seg / 2 + 5), 0, 1) ** 1.5
    pad += w * sum(np.sin(2 * np.pi * hz(s) * tt * d) for s in ch[:3] for d in (1, 1.003)).astype(np.float32) * .12
score = score * .6 + pad * .38
L3 = np.tile(score, 3); L3 = lp(L3, 3200, 4); score = circ(L3, N)
ir_n = int(5.5 * SR); ir = rng.standard_normal(ir_n) * np.exp(-np.arange(ir_n) / SR * 1.3); ir = lp(ir, 2400); ir /= np.sqrt(np.sum(ir ** 2))
def creverb(x, seed):
    r = np.random.default_rng(seed).permutation(len(ir)); h = np.zeros(N); h[:len(ir)] = ir * (1 + .05 * np.sin(r / 900))
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h), N).astype(np.float32)
scoreL = .5 * score + .5 * creverb(score, 1) * 1.6; scoreR = .5 * score + .5 * creverb(score, 2) * 1.6
sc = rms(scoreL); scoreL /= sc; scoreR /= sc

# ——— bed loops (prime-ish lengths so the layers never line up) ———
def noise_loop(sec, f, seed):
    n = int(sec * SR); x = np.random.default_rng(seed).standard_normal(3 * n).astype(np.float32); return circ(f(x), n)
windL = [noise_loop(191, lambda x: lp(x, 300, 4), s) for s in (21, 22)]   # soft, low, rounded: never howling
for k, w in enumerate(windL):
    n = len(w); tt2 = np.arange(n) / SR; P = n / SR; gust = .6 + .4 * (.5 + .5 * np.sin(2 * np.pi * (3 * tt2 / P) + k)) * (.7 + .3 * np.sin(2 * np.pi * 7 * tt2 / P)); w *= gust.astype(np.float32); w /= rms(w)
snowL = [noise_loop(167, lambda x: bp(x, 2500, 7000, 2), s) for s in (61, 62)]   # snow whispering on the glass
for w in snowL: w /= rms(w)
fireL = []   # the cookstove: low roar of the draft, soft crackle, and now and then the iron ticking as it settles
for k in range(2):
    n = int(157 * SR); g = np.random.default_rng(40 + k); c = np.zeros(n * 3, np.float32); pos = g.integers(0, n * 3, int(157 * 3 * 4)); c[pos] = g.random(len(pos)) ** 2
    c = bp(c, 600, 2400)[n:2 * n]; base = noise_loop(157, lambda x: lp(x, 220, 2), 50 + k)
    tk = np.zeros(n * 3, np.float32); pos = g.integers(0, n * 3, int(157 * 3 / 7)); tk[pos] = .5 + .5 * g.random(len(pos)); tk = bp(tk, 2200, 4200, 4)[n:2 * n]
    f = c / rms(c) * .45 + base / rms(base) * .5 + tk / rms(tk) * .12; fireL.append(f / rms(f))
CL = 60 * SR; clk = np.zeros(CL, np.float32)   # the mantel clock: tick-tock once a second, exactly 60 s so it loops
for i in range(60):
    n = int(.03 * SR); t = np.arange(n) / SR; f = 3100 if i % 2 else 2600
    clk[i * SR:i * SR + n] += (np.sin(2 * np.pi * f * t) * .5 + np.random.default_rng(i % 2).standard_normal(n) * .5) * np.exp(-t * 260) * (1 if i % 2 else .8)
clk = bp(np.tile(clk, 3), 900, 5000)[CL:2 * CL].astype(np.float32); clk /= rms(clk); clockL = [clk, np.roll(clk, int(.0004 * SR))]
barnN = int(97 * SR); barnL = []   # the barn: straw shifting, slow breathing, and a soft low lowing now and then
for k in range(2):
    g = np.random.default_rng(70 + k); x = noise_loop(97, lambda x: bp(x, 300, 2500), 72 + k); amp = np.zeros(barnN, np.float32)
    for _ in range(14): a = g.integers(0, barnN - SR * 2); L_ = int(SR * (.4 + g.random())); amp[a:a + L_] += np.hanning(L_).astype(np.float32) * g.random()
    x = x * amp
    for a in ((20 + 9 * k) * SR, (63 - 5 * k) * SR):   # two lows, far off
        n = int(2.2 * SR); t = np.arange(n) / SR; f0 = 128 - 22 * t / 2.2 + 3 * np.sin(t * 5); ph = 2 * np.pi * np.cumsum(f0) / SR
        m = sum(np.sin(ph * h) / h ** 1.2 for h in range(1, 14)); m = bp(m, 250, 900) * np.sin(np.pi * t / 2.2) ** 1.5
        x[a:a + n] += (m / rms(m) * .35).astype(np.float32)
    x = lp(np.tile(x, 3), 1800)[barnN:2 * barnN]; barnL.append((x / rms(x)).astype(np.float32))

# ——— radio carols (beat 5): public-domain tunes (Silent Night, 1818; Joy to the World, 1839) on a soft organ, through a little radio speaker ———
def organ(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR; e = np.minimum(1, t / .06) * np.minimum(1, (dur - t) / .12)
    return (sum(a * np.sin(2 * np.pi * f * h * t) for h, a in ((1, 1), (2, .5), (3, .25), (4, .12))) * e).astype(np.float32)
C4 = 261.63; NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def nh(s): o = 4 + s.count("'"); return C4 * 2 ** ((NOTE[s[0]] + 12 * (o - 4)) / 12)
SILENT = "G3 A1 G2 E6 G3 A1 G2 E6 D'4 D'2 B6 C'4 C'2 G6 A4 A2 C'3 B1 A2 G3 A1 G2 E6 A4 A2 C'3 B1 A2 G3 A1 G2 E6 D'4 D'2 F'3 D'1 B2 C'6 E'6 C'3 G1 E2 G3 F1 D2 C12"
JOY = "C'4 B3 A1 G6 F2 E4 D4 C6 G2 A6 A2 B6 B2 C'10"
def tune(spec, unit, chords):
    notes = [(s[:-1] if s[-1].isdigit() and not s[-2].isdigit() else s[:-2], int(''.join(c for c in s if c.isdigit()))) for s in spec.split()]
    out = []; 
    for nm, d in notes: out.append(organ(nh(nm), d * unit) * .7)
    mel = np.concatenate(out); n = len(mel); t = np.arange(n) / SR
    bass = sum(organ(C4 / 2 * 2 ** (s / 12), n / SR) for s in chords) * .18
    return mel + bass[:n]
radio = np.concatenate([np.zeros(4 * SR), tune(JOY, .42, [0, 7]), np.zeros(6 * SR), tune(SILENT, .36, [0, 7]), np.zeros(5 * SR), tune(JOY, .42, [0, 4]), np.zeros(6 * SR), tune(SILENT, .38, [0, 7])]).astype(np.float32)
radio = bp(radio, 320, 2800, 3); radio = np.tanh(radio / (3 * rms(radio))) ; radio /= rms(radio)
radio += np.random.default_rng(90).standard_normal(len(radio)).astype(np.float32) * .03
RLEN = len(radio) / SR

# ——— envelopes (dB, keyed to the beats) ———
b = beats; VE = VEND
def env(keys):
    ks = np.array([k[0] for k in keys]); vs = np.array([k[1] for k in keys]); return lambda t: np.interp(t, ks, vs)
OFF = -90
e_wind = env([(0, -40), (b[1], -44), (b[2] + 60, -40), (b[3], -42), (b[6], -38), (b[7], -40), (VE, -40), (VE + 300, -37), (TOTAL - 30, -38), (TOTAL, OFF)])
e_snow = env([(0, -52), (b[1], -58), (b[2] + 60, -52), (b[3], -56), (VE, -56), (VE + 300, -54), (TOTAL - 30, -55), (TOTAL, OFF)])
e_barn = env([(0, OFF), (b[1] - 5, OFF), (b[1] + 20, -46), (b[2] - 60, -46), (b[2] + 30, -52), (b[2] + 90, OFF), (TOTAL, OFF)])
e_fire = env([(0, OFF), (b[3] - 20, OFF), (b[3] + 10, -42), (b[4], -45), (b[6], -42), (VE, -43), (VE + 600, -45), (TOTAL - 30, -46), (TOTAL, OFF)])
e_clock = env([(0, OFF), (b[5] - 10, OFF), (b[5] + 20, -52), (b[6], -50), (VE, -50), (TOTAL - 30, -51), (TOTAL, OFF)])
e_radio = env([(0, OFF), (b[5] + 22, OFF), (b[5] + 30, -40), (b[6] - 30, -40), (b[6] - 18, OFF), (TOTAL, OFF)])
e_score = env([(0, OFF), (6, -40), (b[5] + 10, -40), (b[5] + 40, -50), (b[6] - 25, -50), (b[6], -41), (VE, -41), (VE + 900, -62), (VE + 960, OFF), (TOTAL, OFF)])

# ——— render in 5-min blocks, pipe to ffmpeg ———
FF = imageio_ffmpeg.get_ffmpeg_exe()
p = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '192k', 'soundtrack.m4a'], stdin=subprocess.PIPE)
NT = int(TOTAL * SR); BL = 300 * SR
def take(loop, i0, n, off=0): return np.take(loop, np.arange(i0 + off, i0 + off + n), mode='wrap')
for i0 in range(0, NT, BL):
    n = min(BL, NT - i0); t = (i0 + np.arange(n)) / SR; out = np.zeros((n, 2), np.float32)
    vv = np.zeros(n, np.float32); a = min(len(voice), i0); bb = min(len(voice), i0 + n); vv[:bb - a] = voice[a:bb]
    for ch in (0, 1):
        out[:, ch] += vv
        out[:, ch] += take((scoreL, scoreR)[ch], i0, n) * db(e_score(t))
        out[:, ch] += take(windL[ch], i0, n) * db(e_wind(t))
        out[:, ch] += take(snowL[ch], i0, n) * db(e_snow(t))
        out[:, ch] += take(barnL[ch], i0, n) * db(e_barn(t))
        out[:, ch] += take(fireL[ch], i0, n) * db(e_fire(t))
        out[:, ch] += take(clockL[ch], i0, n) * db(e_clock(t))
        rr = np.zeros(n, np.float32); ra = int((b[5] + 22) * SR); lo, hi = max(i0, ra), min(i0 + n, int((b[6] - 18) * SR))
        if hi > lo: rr[lo - i0:hi - i0] = radio[(np.arange(lo, hi) - ra) % len(radio)]   # the carols repeat for as long as the radio is on
        out[:, ch] += rr * db(e_radio(t))
    out = np.tanh(out * 1.4) / 1.4 * db(-1)   # soft limiter on the master
    p.stdin.write(out.astype('<f4').tobytes())
p.stdin.close(); p.wait()
print('soundtrack', TOTAL, 's')
