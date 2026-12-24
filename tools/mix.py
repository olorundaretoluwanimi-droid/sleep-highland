# Soundtrack: Nicole's voice (+ the channel intro) over an original generated score and a generated Highland winter bed → soundtrack.m4a (48 kHz stereo)
# python tools/mix.py <intro_at: start|tag> <total seconds>
# Score: "The Lamp in the Window" — an original slow air on a low whistle over wire harp and a G–D drone, generated for the whole running time (no loop); it fades out over 15 min of the ambience.
# Bed: wind across the moor, the peat fire's soft hiss, the kettle (parts 3–5), harness bells and hooves (part 2 only), the pony shifting in the stable (ambience, rarely).
import sys, json, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve
import imageio_ffmpeg

SR = 48000
INTRO_AT, TOTAL = sys.argv[1], float(sys.argv[2])
rng = np.random.default_rng(7)
db = lambda d: 10 ** (d / 20)
TAU = 2 * np.pi
lerp = lambda a, b, k: a + (b - a) * k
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

PARAS = [dict(p, a=T(p['a']), b=T(p['b'])) for p in tm['paras']]
def para(s, d=None):   # soundtrack time of the paragraph that starts with s
    for p in PARAS:
        if p['text'].startswith(s): return p
    print('paragraph not found:', s); return d

# ——— score: "The Lamp in the Window", an original slow Highland air ———
# low whistle (breathy, late vibrato, a grace-note cut now and then) over a wire-strung harp (shimmering detuned partials, open fifths) and a soft reed drone on G and D.
# G mixolydian without the C (G A B D E F). Five airs, each generated from its own seed (A A' B A'' form), played with fresh rubato every time and spread through the
# whole score between harp-alone and drone-alone stretches, so nothing ever repeats exactly. Rendered in 5-min blocks with an overlap-add reverb: no loop at all.
G3 = 196.0; SCL = [0, 2, 4, 7, 9, 10]
def dg(d, base=G3): o, i = divmod(int(d), len(SCL)); return base * 2 ** ((SCL[i] + 12 * o) / 12)
SDUR = VEND + 960   # the score ends 16 min into the ambience
BEAT = 1.2
def make_air(seed):
    r = np.random.default_rng(seed)
    def phrase(a, peak, end):
        n = int(r.integers(6, 9)); durs = r.choice([1, 1, 1, 1.5, .5, 2], size=n - 1).astype(float); s = durs.sum()
        durs = list(durs * (5.5 / s)); durs.append(2.5)   # 8 beats, the last note held
        pk = int(r.integers(1, n - 2)); out, prev = [], None
        for i in range(n):
            g = a + (peak - a) * i / pk if i <= pk else peak + (end - peak) * (i - pk) / (n - 1 - pk)
            d = int(round(g + (r.choice([-1, 0, 0, 1]) if 0 < i < n - 1 else 0))); d = min(9, max(1, d))
            if d == prev and r.random() < .6: d = d + (1 if d < 8 else -1)
            out.append((d, durs[i])); prev = d
        return out
    A = phrase(3, int(r.integers(5, 8)), 3); A2 = A[:len(A) // 2] + phrase(A[len(A) // 2][0], int(r.integers(4, 7)), 6)[len(A) // 2:]
    B = phrase(6, int(r.integers(8, 10)), 4); A3 = A[:len(A) // 2] + phrase(A[len(A) // 2][0], 5, 6)[len(A) // 2:]
    return [A, A2, B, A3]
AIRS = [make_air(s) for s in (1895, 1751, 1894, 7, 31)]
CAD = {3: [3, 7], 6: [0, 4, 6], 0: [0, 4], 4: [-2, 2], 1: [1, 5]}   # phrase-end degree → open-fifth chord degrees for the harp (D–A, G–D–G, F–C, ...)
def whistle(f, dur, vel, cut=None):
    n = int((dur + .6) * SR); t = np.arange(n) / SR
    vib = 1 + .0045 * np.sin(TAU * 5.1 * t) * np.clip((t - .55) / .8, 0, 1)
    ph = TAU * f * np.cumsum(vib) / SR
    if cut: k = int(.06 * SR); ph[:k] = TAU * cut * np.arange(k) / SR; ph[k:] += ph[k - 1] - ph[k] + TAU * f / SR
    s = np.sin(ph) + .28 * np.sin(2 * ph) + .1 * np.sin(3 * ph) + .035 * np.sin(4 * ph)
    br = bp(rng.standard_normal(n), f * 1.2, min(f * 4, 9000), 2) * .05
    e = np.minimum(1, t / .14) * np.clip((dur + .6 - t) / .6, 0, 1) * (1 - .12 * t / (dur + .6))
    return ((s + br) * e * vel).astype(np.float32)
def harp(f, dur, vel):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for h in range(1, 9):
        a = vel / h ** 1.25 * np.exp(-t * (.22 + .55 * (h - 1) ** 1.1)); fh = f * h * (1 + .0003 * h * h)
        s += a * (np.sin(TAU * fh * t) + .7 * np.sin(TAU * fh * 1.0011 * t + h))   # wire strings: each partial a slow shimmer of two
    return (s * np.minimum(1, t / .004)).astype(np.float32)
# the event list for the whole score: (start s, kind, f, dur, vel, pan, cut)
ev = []; r = np.random.default_rng(1895); t0 = 8.0; ai = 0
def harpchord(t, degs, vel, spread=.28, base=G3 / 2):
    for j, d in enumerate(degs): ev.append((t + j * spread * (.8 + .4 * r.random()), 'h', dg(d, base), 9.0, vel * (.85 if j else 1), .25, None))
sections = []
while t0 < SDUR - 40:
    kind = r.choice(['air', 'harp', 'still'], p=[.5, .3, .2]) if t0 > 40 else 'still'
    if kind == 'air':
        air = AIRS[ai % len(AIRS)]; ai += 1; byharp = r.random() < .3; tt = t0; beat = BEAT * (.92 + .16 * r.random())
        for pi, ph_ in enumerate(air):
            harpchord(tt, CAD.get(ph_[-1][0], [0, 4]), .5)
            for ni, (d, b) in enumerate(ph_):
                dur = b * beat * (.92 + .16 * r.random()) * (1.25 if pi == 3 and ni == len(ph_) - 1 else 1)
                if byharp: ev.append((tt, 'h', dg(d + 6, G3 / 2), 7.0, .42, .2, None))
                else: ev.append((tt, 'w', dg(d), dur, .5 + .1 * r.random(), -.15, dg(d + 1) if b >= 1.5 and r.random() < .3 else None))
                tt += dur
            tt += 1.2 + 1.5 * r.random()
        t1 = tt + 6; sections.append((t0, t1, 'air'))
    elif kind == 'harp':
        t1 = t0 + 50 + 50 * r.random(); tt = t0
        while tt < t1:
            CH5 = [[0, 4, 6], [3, 7], [-2, 2], [4, 8], [0, 4, 9]]; harpchord(tt, CH5[int(r.integers(0, 5))], .45)
            if r.random() < .5:
                d = int(r.integers(6, 11))
                for k in range(int(r.integers(2, 5))): ev.append((tt + 3 + k * 1.6, 'h', dg(d - k * int(r.integers(1, 3)), G3 / 2), 6.0, .3, .3, None))
            tt += 9 + 6 * r.random()
        sections.append((t0, t1, 'harp'))
    else:
        t1 = t0 + 35 + 40 * r.random(); tt = t0 + 6
        while tt < t1: ev.append((tt, 'h', dg(int(r.choice([0, 3, 6])), G3 / 2), 8.0, .3, .25, None)); tt += 14 + 8 * r.random()
        sections.append((t0, t1, 'still'))
    t0 = t1 + 4
ev.sort(key=lambda e: e[0]); EVT = np.array([e[0] for e in ev])
dk = []   # drone level by section: fuller under the airs, thinner under the harp
for a, bb, k in sections: lv = {'air': 1.0, 'harp': .55, 'still': .8}[k]; dk += [(a + 6, lv), (bb - 6, lv)]
dk = [(0, .6)] + dk + [(SDUR + 60, .8)]; DK = (np.array([k[0] for k in dk]), np.array([k[1] for k in dk]))
def drone(t, ch):
    lv = np.interp(t, *DK) * (.75 + .25 * np.sin(TAU * t / 71 + ch) * np.sin(TAU * t / 113))
    s = np.zeros(len(t))
    for f0, a0 in ((G3 / 2, 1.0), (G3 * 1.5 / 2, .7), (G3, .25)):
        for h in range(1, 9): s += a0 / h ** 1.7 * np.sin(TAU * f0 * h * (1 + .0012 * (ch - .5)) * t + h * ch)
    return s * lv * .16
ir_n = int(5.0 * SR); IRS = []
for sd in (1, 2):
    g = np.random.default_rng(sd); ir = g.standard_normal(ir_n) * np.exp(-np.arange(ir_n) / SR * 1.4); ir = lp(ir, 2600); IRS.append(ir / np.sqrt(np.sum(ir ** 2)))
LPS = [butter(4, 3400, 'low', fs=SR, output='sos') for _ in (0, 1)]
class Score:
    def __init__(s): s.tail = [np.zeros(ir_n - 1), np.zeros(ir_n - 1)]; s.zi = [np.zeros((LPS[0].shape[0], 2)), np.zeros((LPS[0].shape[0], 2))]; s.cache = {}
    def dry(s, i0, n):
        out = np.zeros((2, n)); t = (i0 + np.arange(n)) / SR
        lo = np.searchsorted(EVT, i0 / SR - 12); hi = np.searchsorted(EVT, (i0 + n) / SR)
        for j in range(lo, hi):
            st, kind, f, dur, vel, pan, cutf = ev[j]
            if j not in s.cache: s.cache[j] = whistle(f, dur, vel, cutf) if kind == 'w' else harp(f, dur, vel)
            x = s.cache[j]; a = int(st * SR) - i0; b0 = max(0, -a); b1 = min(len(x), n - a)
            if b1 > b0:
                for ch, g in ((0, 1 - pan), (1, 1 + pan)): out[ch, a + b0:a + b1] += x[b0:b1] * g * .7
        for j in [k for k in s.cache if k < lo]: del s.cache[j]
        for ch in (0, 1): out[ch] += drone(t, ch)
        return out
    def block(s, i0, n):
        d = s.dry(i0, n); res = []
        for ch in (0, 1):
            x, s.zi[ch] = sosfilt(LPS[ch], d[ch], zi=s.zi[ch]); w = fftconvolve(x, IRS[ch]); w[:ir_n - 1] += s.tail[ch]; s.tail[ch] = w[n:].copy()
            res.append(.55 * x + .45 * w[:n] * 1.5)
        return np.array(res)
SCN = Score(); probe = Score(); probe.block(int(540 * SR), int(60 * SR)); sc = rms(probe.block(int(600 * SR), int(240 * SR))); del probe
print('score:', len(ev), 'notes,', ai, 'airs played,', len(sections), 'sections, ends', round(SDUR / 60, 1), 'min')

# ——— beds (prime-ish loop lengths so the layers never line up) ———
def noise_loop(sec, f, seed):
    n = int(sec * SR); x = np.random.default_rng(seed).standard_normal(3 * n).astype(np.float32); return circ(f(x), n)
windL = []   # wind across the open moor: a low, wide breath and a soft airy band that swells and settles, never howling
for k in range(2):
    P = 211; n = int(P * SR); tt2 = np.arange(n) / SR
    lo_ = noise_loop(P, lambda x: lp(x, 180, 4), 21 + k); mid = noise_loop(P, lambda x: bp(x, 320, 950, 2), 31 + k)
    sw = .55 + .45 * (.5 + .5 * np.sin(TAU * (4 * tt2 / P) + 1.7 * k)) * (.6 + .4 * np.sin(TAU * 9 * tt2 / P + k))
    w = lo_ / rms(lo_) * .8 + mid / rms(mid) * .45 * sw.astype(np.float32); windL.append(w / rms(w))
fireL = []   # the peat fire: a low soft hiss and a warm under-breath; only now and then a tiny tick as a peat settles
for k in range(2):
    P = 163; n = int(P * SR); g = np.random.default_rng(40 + k); tt2 = np.arange(n) / SR
    hiss = noise_loop(P, lambda x: bp(x, 1400, 5200, 2), 41 + k) * (.85 + .15 * np.sin(TAU * 5 * tt2 / P + k)).astype(np.float32); base = noise_loop(P, lambda x: lp(x, 150, 2), 51 + k)
    tk = np.zeros(n * 3, np.float32); pos = g.integers(0, n * 3, int(P * 3 / 9)); tk[pos] = .4 + .6 * g.random(len(pos)); tk = bp(tk, 900, 3000, 2)[n:2 * n]
    f = hiss / rms(hiss) * .6 + base / rms(base) * .5 + tk / np.max(np.abs(tk)) * .9; fireL.append((f / rms(f)).astype(np.float32))
kettleL = []   # the kettle on the swee, simmering: a high soft seethe with a slow bubbling flutter
for k in range(2):
    P = 97; n = int(P * SR); see = noise_loop(P, lambda x: bp(x, 2600, 6800, 2), 61 + k); fl = noise_loop(P, lambda x: lp(x, 9, 2), 71 + k); fl = .55 + .45 * np.tanh(fl / rms(fl))
    x = see * fl; kettleL.append((x / rms(x)).astype(np.float32))
# harness bells and hooves in the snow (part 2 only): small bells (inharmonic partials) shaken by Morag's walk; muffled hoof-falls
def bell(f, vel):
    n = int(1.4 * SR); t = np.arange(n) / SR
    s = sum(a * np.sin(TAU * f * m * t) * np.exp(-t * d) for m, a, d in ((1, 1, 5), (2.32, .5, 8), (3.85, .3, 12), (5.4, .15, 16)))
    return (s * np.minimum(1, t / .002) * vel).astype(np.float32)
def walk(dur, k0, k1, seed):   # dur s of walking, level rising k0 → k1
    g = np.random.default_rng(seed); n = int(dur * SR); x = np.zeros(n + 2 * SR, np.float32); t = 0.0
    while t < dur:
        lv = lerp(k0, k1, t / dur)
        for _ in range(int(g.integers(2, 4))): b = bell(2300 + 900 * g.random(), lv * (.4 + .6 * g.random())); a = int((t + .05 * g.random()) * SR); x[a:a + len(b)] += b
        hf = int(.09 * SR); th = lp(g.standard_normal(hf), 420, 2) * np.exp(-np.arange(hf) / SR * 45) * lv * .9; a = int((t + .12) * SR); x[a:a + hf] += th.astype(np.float32)
        t += .62 + .06 * g.random()
    return x
def shake(seed):
    g = np.random.default_rng(seed); x = np.zeros(3 * SR, np.float32)
    for i in range(9): b = bell(2300 + 900 * g.random(), (1 - i / 10) * (.5 + .5 * g.random())); a = int((.06 * i + .03 * g.random()) * SR); x[a:a + len(b)] += b
    return x
CART = []   # (start s, clip)
p1, p2, p3 = para('At first she'), para('Rob pulls on his coat'), para('The cart comes creaking')
if p1 and p2 and p3:
    CART += [(p1['a'] + 1, walk(22, .25, .4, 1)), (p2['a'], walk(max(8, min(26, p3['a'] - p2['a'] + 2)), .5, 1, 2)), (p3['a'] + 12, shake(3))]
pk = max(np.max(np.abs(c)) for _, c in CART) if CART else 1
CART = [(a, c / pk) for a, c in CART]
# Morag shifting in the stable, now and then through the ambience: straw rustle, a soft hoof-fall, sometimes a low blow through her nose
PONY = []; g = np.random.default_rng(88); tp = VEND + 120
while tp < TOTAL - 90:
    n = int(2.5 * SR); x = np.zeros(n, np.float32); L_ = int(SR * (.6 + .5 * g.random())); a = int(.2 * SR)
    x[a:a + L_] += (bp(g.standard_normal(L_), 500, 3000, 2) * np.hanning(L_) * .5).astype(np.float32)
    hf = int(.12 * SR); a = int((.5 + .8 * g.random()) * SR); x[a:a + hf] += (lp(g.standard_normal(hf), 140, 2) * np.exp(-np.arange(hf) / SR * 30) * 2.5).astype(np.float32)
    if g.random() < .4: L_ = int(.55 * SR); a = int(1.4 * SR); x[a:a + L_] += (bp(g.standard_normal(L_), 300, 1200, 2) * np.hanning(L_) ** 2 * .6).astype(np.float32)
    PONY.append((tp, x / np.max(np.abs(x)))); tp += 150 + 150 * g.random()

# ——— envelopes (dB, keyed to the beats) ———
b = beats; VE = VEND
def env(keys):
    ks = np.array([k[0] for k in keys]); vs = np.array([k[1] for k in keys]); return lambda t: np.interp(t, ks, vs)
OFF = -90
e_wind = env([(0, -40), (b[1], -42), (b[2] + 60, -41), (b[3], -47), (b[5], -47), (b[6], -45), (b[7], -44), (VE, -42), (VE + 300, -37.3), (TOTAL - 30, -37.8), (TOTAL, OFF)])
e_fire = env([(0, OFF), (b[3] - 20, OFF), (b[3] + 10, -46), (b[6], -46), (VE, -46), (VE + 600, -41.8), (TOTAL - 30, -42.8), (TOTAL, OFF)])
e_kettle = env([(0, OFF), (b[3], OFF), (b[3] + 25, -55), (b[6] - 30, -56), (b[6] + 10, OFF), (TOTAL, OFF)])
e_score = env([(0, OFF), (6, -41), (VE, -42), (VE + 60, -42), (VE + 900, -66), (VE + 960, OFF), (TOTAL, OFF)])
CART_DB, PONY_DB = -40, -47

# ——— render in 5-min blocks, pipe to ffmpeg ———
FF = imageio_ffmpeg.get_ffmpeg_exe()
p = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '192k', 'soundtrack.m4a'], stdin=subprocess.PIPE)
NT = int(TOTAL * SR); BL = 300 * SR
def take(loop, i0, n, off=0): return np.take(loop, np.arange(i0 + off, i0 + off + n), mode='wrap')
def place(out, clips, i0, n, gain):
    for st, c in clips:
        a = int(st * SR) - i0; b0 = max(0, -a); b1 = min(len(c), n - a)
        if b1 > b0:
            for ch in (0, 1): out[a + b0:a + b1, ch] += c[b0:b1] * gain
for i0 in range(0, NT, BL):
    n = min(BL, NT - i0); t = (i0 + np.arange(n)) / SR; out = np.zeros((n, 2), np.float32)
    vv = np.zeros(n, np.float32); a = min(len(voice), i0); bb = min(len(voice), i0 + n); vv[:bb - a] = voice[a:bb]
    scb = SCN.block(i0, n) / sc if i0 / SR < SDUR + 10 else np.zeros((2, n))
    for ch in (0, 1):
        out[:, ch] += vv
        out[:, ch] += scb[ch] * db(e_score(t))
        out[:, ch] += take(windL[ch], i0, n) * db(e_wind(t))
        out[:, ch] += take(fireL[ch], i0, n) * db(e_fire(t))
        out[:, ch] += take(kettleL[ch], i0, n) * db(e_kettle(t))
    place(out, CART, i0, n, db(CART_DB)); place(out, PONY, i0, n, db(PONY_DB))
    out = np.tanh(out * 1.4) / 1.4 * db(-1)   # soft limiter on the master
    p.stdin.write(out.astype('<f4').tobytes())
p.stdin.close(); p.wait()
print('soundtrack', TOTAL, 's')
