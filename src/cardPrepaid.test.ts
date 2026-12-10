import { describe, it, expect } from 'vitest';
import { cardPrepaidByDay, isCardBillLine } from './cardPrepaid';
import type { Card, LedgerData } from './types';

const credit: Card = { id: 'c1', name: '삼성', payDay: 14, type: 'credit' };
const debit: Card = { id: 'd1', name: '체크', payDay: 1, type: 'debit' };
const spend = (amount: number, cardId = 'c1') => ({ id: Math.random().toString(36), type: 'expense' as const, category: '식비', amount, cardId });
const bill = (amount: number, memo = '삼성카드') => ({ id: Math.random().toString(36), type: 'expense' as const, category: '카드대금', amount, memo });

describe('cardPrepaidByDay', () => {
  it('대금 전 62일 안에 적은 신용카드 기록만큼 덮는다', () => {
    const L: LedgerData = { '2026-11-03': [spend(100000)], '2026-11-20': [spend(30000)], '2026-12-14': [bill(200000)] };
    expect(cardPrepaidByDay(L, [credit], '2026-12-31').get('2026-12-14')).toBe(130000);
  });
  it('대금보다 많이 적었으면 대금만큼만, 남은 건 다음 대금에', () => {
    const L: LedgerData = { '2026-10-20': [spend(300000)], '2026-11-14': [bill(200000)], '2026-12-14': [bill(150000)] };
    const m = cardPrepaidByDay(L, [credit], '2026-12-31');
    expect(m.get('2026-11-14')).toBe(200000);
    expect(m.get('2026-12-14')).toBe(100000);
  });
  it('62일보다 오래된 기록, 대금 당일이나 뒤에 쓴 기록, 체크카드는 안 센다', () => {
    const L: LedgerData = {
      '2026-09-01': [spend(50000)],
      '2026-12-14': [bill(200000), spend(40000)],
      '2026-12-01': [spend(70000, 'd1')],
    };
    expect(cardPrepaidByDay(L, [credit, debit], '2026-12-31').size).toBe(0);
  });
  it('오늘 뒤 기록과 다른 통장 줄은 안 본다', () => {
    const L: LedgerData = {
      '2026-12-01': [spend(50000)],
      '2026-12-14': [{ ...bill(60000), acct: 'a1' }],
      '2027-01-14': [bill(60000)],
    };
    expect(cardPrepaidByDay(L, [credit], '2026-12-31').size).toBe(0);
  });
  it('카드대금 줄 판별', () => {
    expect(isCardBillLine(bill(1))).toBe(true);
    expect(isCardBillLine({ id: 'x', type: 'expense', category: '이체', amount: 1, memo: '현대카드 결제' })).toBe(true);
    expect(isCardBillLine({ id: 'x', type: 'expense', category: '이체', amount: 1, memo: '엄마' })).toBe(false);
    expect(isCardBillLine(spend(1))).toBe(false);
  });
});
