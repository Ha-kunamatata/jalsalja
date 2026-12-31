# 영어 레슨 음성

`public/en-audio`의 mp3는 공개 음성 모델 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)(Apache-2.0)으로 만들었다.
낱말은 짧아서 소리가 흐려지기 쉽다. 낱말마다 받아쓰기로 확인해 고른 목소리와 속도가 `words.json`에 있다.
영어 내용(`content.ts`, `content2.ts`, `decks.ts`, `patterns.ts`, `stories.ts`, `sounds.ts`, `missions.ts`)을 고치면 `engine.test.ts`가 빠진 음성을 알려 준다. 그때 다시 만든다.

1. `pip install kokoro-onnx`
2. [kokoro-onnx 릴리스](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)에서 `kokoro-v1.0.onnx`, `voices-v1.0.bin` 받기
3. `node scripts/en-audio/list.mjs > list.json`
4. 새 낱말이 있으면 `python scripts/en-audio/pick.py list.json kokoro-v1.0.onnx voices-v1.0.bin <whisper 폴더>` ([sherpa-onnx의 whisper base.en](https://github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models))
5. `python scripts/en-audio/make.py list.json kokoro-v1.0.onnx voices-v1.0.bin public/en-audio`

소리 구별(`sounds.ts`)의 낱말 쌍은 `pick_pairs.py`로 고른다. 짝 낱말로 들리면 안 되기 때문이다. 결과의 `picks`는 `words.json`에 더하고, 또렷한 것이 없어 `rest`에 남은 낱말과 목소리는 `sounds.ts`의 `WEAK`에 적는다.
