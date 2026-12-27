// 미리 만들어 둔 영어 음성 파일의 이름과 목록 (public/en-audio, 만드는 법은 scripts/en-audio/README.md)
import { UNITS } from './content';
import { TALKS, TIPS } from './content2';
import { DECKS } from './decks';

/** 글마다 정해진 파일 이름 (FNV-1a 두 번, 짧은 16진수) */
export function audioKey(text: string, voice = ''): string {
  const run = (seed: number) => {
    let h = seed >>> 0;
    for (const c of `${voice}|${text}`) { h ^= c.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, '0');
  };
  return run(0x811c9dc5) + run(0x1b873593).slice(0, 4);
}
export const audioUrl = (text: string, voice = '') => `/en-audio/${audioKey(text, voice)}.mp3`;

/** A가 여자, B가 남자 목소리인 대화. 나머지는 반대 */
const A_FEMALE = ['hello', 'family', 'day', 'food', 'way', 'health', 'hobby', 'cook', 'flight', 'tech', 'past', 'phone', 'claim', 'news2', 'story'];
export const talkVoice = (unitId: string, who: 'A' | 'B'): 'f' | 'm' => ((who === 'A') === A_FEMALE.includes(unitId) ? 'f' : 'm');

/** 만들어야 할 음성 전부: 낱말은 또렷한 한 목소리, 문장은 두 목소리를 번갈아 */
export function audioList(): { key: string; text: string; voice: 'f' | 'm'; word?: true }[] {
  const out = new Map<string, { key: string; text: string; voice: 'f' | 'm'; word?: true }>();
  const add = (text: string, tag: string, voice: 'f' | 'm', word = false) => {
    const key = audioKey(text, tag);
    if (!out.has(key)) out.set(key, { key, text, voice, ...(word ? { word: true as const } : {}) });
  };
  for (const u of UNITS) {
    for (const w of u.words) { add(w.en, '', 'f', true); add(w.ex, '', out.size % 2 ? 'f' : 'm'); }
    for (const s of u.sentences) add(s.en, '', out.size % 2 ? 'f' : 'm');
    for (const x of TIPS[u.id]?.ex || []) add(x.en, '', 'f');
    for (const l of TALKS[u.id]?.lines || []) { const v = talkVoice(u.id, l.who); add(l.en, v, v); }
  }
  for (const d of DECKS) for (const w of d.words) { add(w.en, '', 'f', true); add(w.ex, '', out.size % 4 < 2 ? 'f' : 'm'); }
  for (const d of DECKS) for (const x of TIPS[d.id]?.ex || []) add(x.en, '', 'f');
  return [...out.values()];
}
