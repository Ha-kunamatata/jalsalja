import { describe, it, expect } from 'vitest';
import { frequentEntries } from './frequent';

const e = (category: string, amount: number, memo = '', extra: Record<string, unknown> = {}) => ({ type: 'expense', category, amount, memo, ...extra });

describe('자주 적은 것', () => {
  it('두 번 넘게 똑같이 적은 지출만 많이 적은 순으로', () => {
    const ledger = {
      '2026-12-01': [e('카페', 4500, '스타벅스'), e('식비', 9000, '점심')],
      '2026-12-03': [e('카페', 4500, '스타벅스'), e('식비', 9000, '점심')],
      '2026-12-05': [e('카페', 4500, '스타벅스'), e('교통', 1500)],
      '2026-12-06': [{ type: 'income', category: '월급', amount: 3_000_000, memo: '' }],
    };
    const out = frequentEntries(ledger, '2026-12-10');
    expect(out.map((f) => [f.memo, f.count])).toEqual([['스타벅스', 3], ['점심', 2]]);
  });

  it('오래된 기록, 다른 통장 줄, 이체는 뺀다', () => {
    const ledger = {
      '2026-09-01': [e('카페', 4500), e('카페', 4500)],
      '2026-12-01': [e('이체', 100000, '', { peer: 'a1' }), e('식비', 8000, '', { acct: 'b' })],
      '2026-12-02': [e('이체', 100000, '', { peer: 'a1' }), e('식비', 8000, '', { acct: 'b' })],
    };
    expect(frequentEntries(ledger, '2026-12-10')).toEqual([]);
  });

  it('같은 횟수면 최근에 적은 것이 앞, 카드는 마지막 것을 쓴다', () => {
    const ledger = {
      '2026-12-01': [e('교통', 1500, '', { cardId: 'c1' }), e('편의점', 3000)],
      '2026-12-02': [e('편의점', 3000)],
      '2026-12-04': [e('교통', 1500, '', { cardId: 'c2' })],
    };
    const out = frequentEntries(ledger, '2026-12-10');
    expect(out[0]).toMatchObject({ category: '교통', cardId: 'c2', last: '2026-12-04' });
    expect(frequentEntries(ledger, '2026-12-10', { limit: 1 })).toHaveLength(1);
  });
});
