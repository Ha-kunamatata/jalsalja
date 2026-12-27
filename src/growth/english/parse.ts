// 한 줄에 하나씩 | 로 나눠 쓴 영어 내용을 읽는다
import type { Sentence, Talk, Tip, Unit, Word } from './content';

const words = (t: string): Word[] => t.trim().split('\n').map((l) => {
  const [en, ko, ex, exKo, alt] = l.trim().split('|');
  return { en, ko, ex, exKo, ...(alt ? { alt: alt.split(',') } : {}) };
});
const sents = (t: string): Sentence[] => t.trim().split('\n').map((l) => { const [en, ko] = l.trim().split('|'); return { en, ko }; });
export const unit = (id: string, title: string, mark: string, level: Unit['level'], w: string, s: string): Unit => ({ id, title, mark, level, words: words(w), sentences: sents(s) });

export const tip = (title: string, body: string, ...ex: string[]): Tip => ({ title, body, ex: ex.map((x) => { const [en, ko] = x.split('|'); return { en, ko }; }) });

export const talk = (place: string, lines: string, ...qs: string[]): Talk => ({
  place,
  lines: lines.trim().split('\n').map((l) => { const [who, en, ko] = l.trim().split('|'); return { who: who as 'A' | 'B', en, ko }; }),
  // 보기의 첫째가 정답 (문제로 낼 때 섞는다)
  qs: qs.map((x) => { const [q, ...opts] = x.split('|'); return { q, opts }; }),
});

export interface Deck { id: string; title: string; mark: string; level: Unit['level']; words: Word[] }
export const deck = (id: string, title: string, mark: string, level: Unit['level'], t: string): Deck => ({
  id, title, mark, level,
  words: t.trim().split('\n').map((l) => {
    const [en, ko, ex, exKo, alt] = l.trim().split('|');
    // [ ] 로 표시한 곳은 빈칸 문제에서 채울 말
    const gap = [...ex.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
    return { en, ko, ex: ex.replace(/[[\]]/g, ''), exKo, ...(gap.length ? { gap } : {}), ...(alt ? { alt: alt.split(',') } : {}) };
  }),
});
