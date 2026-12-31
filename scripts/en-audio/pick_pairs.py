"""소리 구별에 쓰는 낱말마다 목소리와 속도 후보를 만들어 받아쓰기로 들어 보고 고른다. 짝이 되는 낱말로 들린 것은 버린다.
같은 소리인지는 발음 기호로 본다 (rays와 raise는 같은 소리).
python pick_pairs.py list.json <kokoro.onnx> <voices.bin> <whisper base.en 폴더> 결과.json [몫 번호 몫 수]"""
import json, os, re, sys
import numpy as np
import onnxruntime as ort
import sherpa_onnx
from kokoro_onnx import Kokoro

lst, model, voices, asr, out = sys.argv[1:6]
part, parts = (int(sys.argv[6]), int(sys.argv[7])) if len(sys.argv) > 7 else (0, 1)
so = ort.SessionOptions(); so.intra_op_num_threads = 1 if parts > 1 else 0
k = Kokoro.from_session(ort.InferenceSession(model, so, providers=['CPUExecutionProvider']), voices)
f = lambda n: os.path.join(asr, 'base.en-' + n)
rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=f('encoder.int8.onnx'), decoder=f('decoder.int8.onnx'), tokens=f('tokens.txt'), num_threads=1)
# 목소리 자리마다 대신 쓸 수 있는 비슷한 사람. 앞에 있을수록 먼저
WHO = {'f': ['af_heart', 'af_bella', 'af_sarah'], 'm': ['am_michael', 'am_fenrir', 'am_puck'],
       'e': ['bf_emma', 'bf_isabella', 'af_kore'], 'g': ['bm_george', 'am_eric', 'bm_lewis', 'am_liam']}
FORM = [(0.9, '{}.'), (1.0, '{}'), (0.8, '{}.'), (0.85, '{}!')]
ph = lambda t: re.sub('[^a-zɑæʌɔəɚɜɪʊɛŋʃʒθðɹɾɡɐɒᵻ]', '', k.tokenizer.phonemize(t, 'en-us').replace('ɔː', 'ɑ').replace('ɚ', 'ɹ'))


def dist(a, b):
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        c = [i]
        for j, y in enumerate(b, 1):
            c.append(min(p[j] + 1, c[-1] + 1, p[j - 1] + (x != y)))
        p = c
    return p[-1]


picks, rest = {}, []
for i, x in enumerate(y for y in json.load(open(lst)) if y.get('pair')):
    if i % parts != part:
        continue
    want, no, best = ph(x['text']), [ph(w) for w in x['not']], None
    for sp, form in FORM:
        for v in WHO[x['voice']]:
            s, r = k.create(form.format(x['text']), voice=v, speed=sp, lang='en-gb' if v[0] == 'b' else 'en-us')
            pad = np.zeros(int(r * 0.2), np.float32)
            st = rec.create_stream()
            st.accept_waveform(r, np.concatenate([pad, s.astype(np.float32), pad]))
            rec.decode_stream(st)
            heard = re.sub(r"[^a-z' ]", '', st.result.text.lower()).strip()
            bare = re.sub(r"^(a|an|the|i) ", '', heard)
            h = ph(bare)
            # 짝보다 제 소리에 가까울 때만 쓸 만하다
            d = 0 if h == want else dist(h, want) - min(dist(h, w) for w in no) + 5
            if bare != heard:
                d += 0.5
            if best is None or d < best[0]:
                best = (d, v, sp, form, heard)
            if d == 0:
                break
        if best[0] <= 0.5:
            break
    picks[x['key']] = list(best[1:4])
    if best[0] > 0.5:
        rest.append([x['text'], x['voice'], best[4], best[0]])
json.dump({'picks': picks, 'rest': rest}, open(out, 'w'), indent=0, ensure_ascii=False)
