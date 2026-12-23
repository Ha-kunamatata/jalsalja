"""새 낱말마다 목소리와 속도 후보를 만들어 받아쓰기로 들어 보고, 가장 정확히 들린 것을 words.json에 적는다.
python pick.py list.json <kokoro.onnx> <voices.bin> <whisper base.en 폴더>   (pip install kokoro-onnx sherpa-onnx)"""
import json, os, re, sys
import numpy as np
import sherpa_onnx
from kokoro_onnx import Kokoro

lst, model, voices, asr = sys.argv[1:5]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'words.json')
k = Kokoro(model, voices)
f = lambda n: os.path.join(asr, 'base.en-' + n)
rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f('encoder.int8.onnx'), decoder=f('decoder.int8.onnx'), tokens=f('tokens.txt'))
TRY = [(v, sp, form) for sp in (1.0, 0.92, 0.84)
       for v, form in (('af_heart', '{}'), ('af_bella', '{}.'), ('af_bella', '{}'), ('af_nicole', '{}.'), ('am_michael', '{}'))]
norm = lambda t: re.sub('[^a-z]', '', t.lower())


def dist(a, b):
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        c = [i]
        for j, y in enumerate(b, 1):
            c.append(min(p[j] + 1, c[-1] + 1, p[j - 1] + (x != y)))
        p = c
    return p[-1]


picks = json.load(open(OUT))
for x in json.load(open(lst)):
    if not x.get('word') or x['key'] in picks:
        continue
    best = None
    for v, sp, form in TRY:
        s, r = k.create(form.format(x['text']), voice=v, speed=sp, lang='en-us')
        pad = np.zeros(int(r * 0.1), np.float32)
        st = rec.create_stream()
        st.accept_waveform(r, np.concatenate([pad, s.astype(np.float32), pad]))
        rec.decode_stream(st)
        d = dist(norm(st.result.text), norm(x['text']))
        if best is None or d < best[0]:
            best = (d, v, sp, form, st.result.text)
        if d == 0:
            break
    if best[0]:
        print('확인 필요:', x['text'], '→', best[4])
    picks[x['key']] = list(best[1:4])
    json.dump(picks, open(OUT, 'w'), indent=0)
