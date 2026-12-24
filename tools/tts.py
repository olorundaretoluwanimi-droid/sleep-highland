# Kokoro af_nicole @0.8 → audio/voice.wav (24 kHz mono) + audio/timings.json
# Paragraph gap 1.6 s (2.4 s in beats 6–7); [[pause N]] adds N s; [[CHANNEL TAG]] is recorded as a mark.
import re, json, numpy as np, soundfile as sf
from kokoro import KPipeline

SR = 24000
import sys
ONLY = int(sys.argv[1]) if len(sys.argv) > 1 else None   # regenerate one beat only → audio/voice_b<N>.wav
src = open('script.md', encoding='utf-8').read().split('\n')
pipe = KPipeline(lang_code='a')
out, marks, paras = [], [], []
beat, t = None, 0.0

def sil(s):
    global t
    out.append(np.zeros(int(s * SR), np.float32)); t += s

block = []
def flush():
    global block, t
    text = ' '.join(block).strip(); block = []
    if not text: return
    a = t
    for _, _, audio in pipe(text, voice='af_nicole', speed=0.8, split_pattern=None):
        x = audio.numpy().astype(np.float32); out.append(x); t += len(x) / SR
        sil(0.35)
    paras.append(dict(beat=beat, a=round(a, 2), b=round(t, 2), text=text[:80]))
    sil(2.4 if beat is not None and beat >= 6 else 1.6)

for line in src:
    m = re.match(r'## (\d+)', line)
    if m: flush(); beat = int(m.group(1)); marks.append(dict(beat=beat, t=round(t, 2))); continue
    if beat is None: continue
    if ONLY is not None and beat != ONLY: continue
    s = line.strip()
    if not s: flush(); continue
    pm = re.match(r'\[\[pause (\d+)\]\]', s)
    if pm: flush(); sil(int(pm.group(1))); continue
    if s == '[[CHANNEL TAG]]': flush(); marks.append(dict(tag=True, t=round(t, 2))); continue
    block.append(s)
flush()

if ONLY is not None: flush(); sf.write(f'audio/voice_b{ONLY}.wav', np.concatenate(out), SR); json.dump(dict(dur=round(t, 2), paras=paras), open(f'audio/timings_b{ONLY}.json', 'w'), indent=1); sys.exit()
sf.write('audio/voice.wav', np.concatenate(out), SR)
json.dump(dict(dur=round(t, 2), marks=marks, paras=paras), open('audio/timings.json', 'w'), indent=1)
print('voice', round(t / 60, 2), 'min')
