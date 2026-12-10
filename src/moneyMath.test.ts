import { describe, it, expect } from 'vitest';
import { syncCardAuto, guessCardAuto, ledgerCardTotal } from './state';
import { fixedForDate, fixedToCount } from './fixedSync';
import { fixedMatcher } from './spendModel';
import { cardExtra } from './monthSpend';
import { isSpendItem, isEarnItem } from './insights';
import type { Entry, LedgerData, LedgerItem } from './types';

const L = (o: Partial<LedgerItem>): LedgerItem => ({ id: Math.random().toString(36).slice(2), type: 'expense', category: '식비', amount: 0, ...o } as LedgerItem);

describe('카드값: 직접 적은 값은 가계부 기록으로 덮어쓰지 않는다', () => {
  it('직접 적은 80만원은 커피 5천원 기록 뒤에도 80만원', () => {
    const s = { cardData: { '202612': { shinhan: 800000 } }, ledgerData: { '2026-12-03': [L({ amount: 5000, cardId: 'shinhan' })] } as LedgerData, cardAuto: {} };
    syncCardAuto(s, '202612', 'shinhan');
    expect(s.cardData['202612'].shinhan).toBe(800000);
  });
  it('자동으로 채운 칸은 기록을 따라가고, 다 지우면 칸도 지운다', () => {
    const ledger: LedgerData = { '2026-12-03': [L({ amount: 5000, cardId: 'k' })] };
    const s = { cardData: {} as Record<string, Record<string, number>>, ledgerData: ledger, cardAuto: {} as Record<string, 1> };
    syncCardAuto(s, '202612', 'k');
    expect(s.cardData['202612'].k).toBe(5000);
    ledger['2026-12-04'] = [L({ amount: 7000, cardId: 'k' })];
    syncCardAuto(s, '202612', 'k');
    expect(s.cardData['202612'].k).toBe(12000);
    delete ledger['2026-12-03']; delete ledger['2026-12-04'];
    syncCardAuto(s, '202612', 'k');
    expect(s.cardData['202612']).toBeUndefined();
    expect(s.cardAuto['202612|k']).toBeUndefined();
  });
  it('예전 데이터: 가계부 합계와 같은 값만 자동으로 본다', () => {
    const ledger: LedgerData = { '2026-12-03': [L({ amount: 5000, cardId: 'a' })] };
    expect(ledgerCardTotal(ledger, '202612', 'a')).toBe(5000);
    expect(guessCardAuto({ '202612': { a: 5000, b: 300000 } }, ledger)).toEqual({ '202612|a': 1 });
  });
});

describe('격주 고정 항목도 달 합계에 들어간다', () => {
  const bi: Entry = { id: 'b', type: 'income', category: '기타수입', name: '알바', amount: 400000, repeat: '격주', date: '2026-12-04' } as Entry;
  it('시작일부터 14일마다', () => {
    expect(fixedForDate([bi], '2026-12-04')).toHaveLength(1);
    expect(fixedForDate([bi], '2026-12-18')).toHaveLength(1);
    expect(fixedForDate([bi], '2026-12-11')).toHaveLength(0);
    expect(fixedForDate([bi], '2026-11-20')).toHaveLength(0);
  });
  it('12월은 4, 18일 두 번 = 80만원', () => {
    expect(fixedToCount([bi], {}, 202612).reduce((s, e) => s + e.amount, 0)).toBe(800000);
  });
  it('1회성은 달 합계에 넣지 않는다 (예측에만)', () => {
    const once = { id: 'o', type: 'expense', category: '여행', name: '항공권', amount: 400000, repeat: '1회성', date: '2026-12-02' } as Entry;
    expect(fixedForDate([once], '2026-12-02')).toHaveLength(0);
  });
});

describe('생활비 추정에서 고정 지출 빼기', () => {
  it('이름이 달라도 매달 같은 날 같은 금액이면 고정 월세로 본다', () => {
    const rent: Entry = { id: 'r', type: 'expense', category: '주거', name: '월세', amount: 500000, repeat: '매월', day: 25 };
    const ledger: LedgerData = {};
    for (const m of ['09', '10', '11']) ledger[`2026-${m}-25`] = [L({ amount: 500000, category: '주거', memo: '홍길동' })];
    const isFixed = fixedMatcher([rent], 'expense', ledger, new Date(2026, 11, 10));
    expect(isFixed(ledger['2026-10-25'][0])).toBe(true);
    expect(isFixed(L({ amount: 12000, memo: '김밥' }))).toBe(false);
  });
});

describe('쓴 돈, 번 돈 기준', () => {
  it('이체, 카드대금, 저축은 지출이 아니고, 이체 입금은 수입이 아니다', () => {
    expect(isSpendItem({ type: 'expense', category: '이체' })).toBe(false);
    expect(isSpendItem({ type: 'expense', category: '카드대금' })).toBe(false);
    expect(isSpendItem({ type: 'expense', category: '식비' })).toBe(true);
    expect(isEarnItem({ type: 'income', category: '이체' })).toBe(false);
    expect(isEarnItem({ type: 'income', category: '월급' })).toBe(true);
  });
});

describe('카드값과 불러온 카드 명세서', () => {
  it('명세서 줄만큼 직접 적은 카드값에서 빼서 두 번 세지 않는다', () => {
    const led: LedgerData = { '2026-11-05': [L({ amount: 500000, acct: 'card' }), L({ amount: 300000, acct: 'card' })] };
    expect(cardExtra({ '202611': { a: 800000 } }, led, 202611)).toBe(0);
    expect(cardExtra({ '202611': { a: 1000000 } }, led, 202611)).toBe(200000);
    expect(cardExtra({ '202611': { a: 500000 } }, led, 202611)).toBe(0);
  });
});

describe('fixedMatcher: 기타지출 고정 항목', () => {
  it('분류와 금액만 같은 보통 지출은 고정으로 보지 않는다', () => {
    const e = [{ id: 'g', type: 'expense', category: '기타지출', name: '헬스장', amount: 30000, repeat: '매월', day: 5 }] as Entry[];
    const f = fixedMatcher(e, 'expense');
    expect(f(L({ category: '식비', amount: 30000, memo: '고깃집' }))).toBe(false);
    expect(f(L({ category: '쇼핑', amount: 29500, memo: '유니클로' }))).toBe(false);
    expect(f(L({ category: '운동', amount: 30000, memo: '헬스장 이용료' }))).toBe(true);
  });
});
