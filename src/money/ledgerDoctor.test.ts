import { describe, it, expect } from 'vitest';
import { diagnose, applyDoctor } from './ledgerDoctor';
import type { LedgerData, LedgerItem } from '../types';

let n = 0;
const L = (o: Partial<LedgerItem>): LedgerItem => ({ id: `i${n++}`, type: 'expense', category: '외식', amount: 0, ...o } as LedgerItem);

describe('겹친 거래', () => {
  it('두 번 불러온 같은 거래를 찾고, 직접 적은 것을 남긴다', () => {
    const mine = L({ amount: 12000, memo: '김밥천국' });
    const imp1 = L({ amount: 12000, memo: '김밥천국 강남점', imp: 'a' });
    const imp2 = L({ amount: 12000, memo: '김밥천국', imp: 'b' });
    const ledger: LedgerData = { '2026-12-01': [mine, imp1], '2026-12-02': [imp2] };
    const r = diagnose(ledger);
    expect(r.dups).toHaveLength(1);
    expect(r.dups[0].keep.item).toBe(mine);
    expect(r.dups[0].drop.map((d) => d.item)).toEqual([imp1, imp2]);
  });
  it('같은 파일 안 똑같은 두 줄, 직접 적은 커피 두 잔은 그대로', () => {
    const ledger: LedgerData = {
      '2026-12-01': [L({ amount: 4500, memo: '스타벅스', imp: 'a' }), L({ amount: 4500, memo: '스타벅스', imp: 'a' })],
      '2026-12-03': [L({ amount: 4500, memo: '스타벅스' }), L({ amount: 4500, memo: '스타벅스' })],
    };
    expect(diagnose(ledger).dups).toHaveLength(0);
  });
  it('이틀 넘게 떨어지거나 이름, 금액이 다르면 다른 거래', () => {
    const ledger: LedgerData = {
      '2026-12-01': [L({ amount: 12000, memo: '김밥천국', imp: 'a' })],
      '2026-12-03': [L({ amount: 12000, memo: '김밥천국', imp: 'b' })],
      '2026-12-04': [L({ amount: 12000, memo: '스타벅스', imp: 'c' }), L({ amount: 13000, memo: '김밥천국', imp: 'd' })],
    };
    expect(diagnose(ledger).dups).toHaveLength(0);
  });
});

describe('내 통장끼리 오간 돈', () => {
  it('한 통장에서 나가고 다른 통장에 들어온 같은 금액', () => {
    const out = L({ amount: 500000, memo: '홍길동', category: '기타', imp: 'a' });
    const inn = L({ type: 'income', amount: 500000, memo: '홍길동', category: '기타수입', imp: 'b', acct: 'x' });
    const r = diagnose({ '2026-12-05': [out], '2026-12-06': [inn] });
    expect(r.pairs).toHaveLength(1);
    const a = applyDoctor({ '2026-12-05': [out], '2026-12-06': [inn] }, r, new Set([r.pairs[0].id]));
    expect(a.retyped).toBe(2);
    expect(a.next['2026-12-05'][0].category).toBe('이체');
    expect(a.next['2026-12-06'][0].category).toBe('이체');
    expect(out.category).toBe('기타'); // 원래 기록은 그대로 (되돌리기용)
  });
  it('직접 적은 것끼리, 같은 출처, 이미 이체, 카드 결제는 안 본다', () => {
    const r = diagnose({
      '2026-12-05': [
        L({ amount: 500000, category: '기타' }), L({ type: 'income', amount: 500000, category: '기타수입' }),
        L({ amount: 300000, imp: 'a' }), L({ type: 'income', amount: 300000, imp: 'a' }),
        L({ amount: 200000, imp: 'b', cardId: 'c' }), L({ type: 'income', amount: 200000, imp: 'c' }),
      ],
    });
    expect(r.pairs).toHaveLength(0);
  });
});

describe('고치기', () => {
  it('고른 것만 지우고 지운 목록을 돌려준다', () => {
    const a = L({ amount: 12000, memo: '김밥', imp: 'a' });
    const b = L({ amount: 12000, memo: '김밥', imp: 'b' });
    const c = L({ amount: 9000, memo: '국밥', imp: 'a' });
    const d = L({ amount: 9000, memo: '국밥', imp: 'b' });
    const ledger: LedgerData = { '2026-12-01': [a, b, c, d] };
    const r = diagnose(ledger);
    expect(r.dups).toHaveLength(2);
    const res = applyDoctor(ledger, r, new Set([r.dups[0].id]));
    expect(res.removed).toHaveLength(1);
    expect(res.next['2026-12-01']).toHaveLength(3);
    expect(ledger['2026-12-01']).toHaveLength(4);
  });
});
