"""목록의 영어를 Kokoro 음성으로 만들어 mp3로 저장한다. 이미 있는 파일은 건너뛴다.
python make.py list.json <kokoro.onnx> <voices.bin> <저장 폴더> [몫 번호 몫 수]"""
import json, os, subprocess, sys
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

lst, model, voices, out = sys.argv[1:5]
part, parts = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (0, 1)
so = ort.SessionOptions(); so.intra_op_num_threads = 1 if parts > 1 else 0
k = Kokoro.from_session(ort.InferenceSession(model, so, providers=['CPUExecutionProvider']), voices)
VOICE = {'f': 'af_heart', 'm': 'am_michael', 'n': 'af_bella', 'e': 'bf_emma', 'g': 'bm_george'}
# 낱말은 하나씩 받아쓰기로 확인해 가장 또렷한 목소리, 속도, 글 꼴을 골라 두었다
PICK = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'words.json')))
for i, x in enumerate(json.load(open(lst))):
    p = f"{out}/{x['key']}.mp3"
    if i % parts != part or os.path.exists(p):
        continue
    voice, speed, form = PICK.get(x['key'], ['af_heart', 1.0, '{}'] if x.get('word') else [VOICE[x['voice']], 0.9, '{}.'] if x.get('pair') else [VOICE[x['voice']], 0.94, '{}'])
    s, r = k.create(form.format(x['text']), voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us')
    s = s / max(1e-4, np.abs(s).max()) * 0.89
    pad = np.zeros(int(r * 0.08), dtype=np.float32)
    s = np.concatenate([pad, s.astype(np.float32), pad])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(r), '-ac', '1', '-i', '-', '-b:a', '40k', '-map_metadata', '-1', p], input=s.tobytes(), check=True)
