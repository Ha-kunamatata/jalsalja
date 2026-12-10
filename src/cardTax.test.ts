import { describe, it, expect } from 'vitest';
import { cardTaxDeduction, cardTaxSpend, taxBucket, projectYear, marginalRate, cardTaxTip } from './cardTax';
import type { Card, LedgerData } from './types';

const cards: Card[] = [
  { id: 'c', name: '신용', payDay: 15, type: 'credit' },
  { id: 'd', name: '체크', payDay: 1, type: 'debit' },
  { id: 'u', name: '종류 모름', payDay: 1 },
];

describe('cardTaxDeduction', () => {
  it('문턱 전이면 공제 0', () => {
    const r = cardTaxDeduction(40_000_000, { credit: 9_000_000, debit: 0, culture: 0, transit: 0 });
    expect(r.threshold).toBe(10_000_000);
    expect(r.toThreshold).toBe(1_000_000);
    expect(r.deduction).toBe(0);
  });

  it('문턱은 신용카드부터 채운다', () => {
    // 문턱 1000만: 신용 800만 다 쓰고 체크 200만, 체크 남은 800만 × 30% = 240만
    const r = cardTaxDeduction(40_000_000, { credit: 8_000_000, debit: 10_000_000, culture: 0, transit: 0 });
    expect(r.raw).toBe(2_400_000);
    expect(r.deduction).toBe(2_400_000);
  });

  it('기본 한도 300만, 넘은 몫은 대중교통 공제분 안에서만', () => {
    // 문턱 1000만. 신용 3000만 → 2000만 × 15% = 300만, 대중교통 100만 × 40% = 40만
    const r = cardTaxDeduction(40_000_000, { credit: 30_000_000, debit: 0, culture: 0, transit: 1_000_000 });
    expect(r.raw).toBe(3_400_000);
    expect(r.deduction).toBe(3_400_000);
    // 신용만 많이 쓰면 300만에서 멈춘다
    const r2 = cardTaxDeduction(40_000_000, { credit: 50_000_000, debit: 0, culture: 0, transit: 0 });
    expect(r2.deduction).toBe(3_000_000);
    expect(r2.capped).toBe(true);
  });

  it('7천만 원 넘으면 한도 250만, 추가 한도 200만', () => {
    const r = cardTaxDeduction(80_000_000, { credit: 80_000_000, debit: 0, culture: 0, transit: 10_000_000 });
    expect(r.baseLimit).toBe(2_500_000);
    expect(r.deduction).toBe(4_500_000);
  });

  it('잘못된 값은 0으로', () => {
    const r = cardTaxDeduction(NaN, { credit: -5, debit: NaN, culture: 0, transit: 0 });
    expect(r.deduction).toBe(0);
    expect(r.saved).toBe(0);
    expect(cardTaxTip(r)).toBe('');
  });
});

describe('taxBucket', () => {
  it('카드 종류와 분류로 나눈다', () => {
    expect(taxBucket({ type: 'expense', category: '외식', cardId: 'c' }, cards, 4e7)).toBe('credit');
    expect(taxBucket({ type: 'expense', category: '외식', cardId: 'd' }, cards, 4e7)).toBe('debit');
    expect(taxBucket({ type: 'expense', category: '외식', cardId: 'u' }, cards, 4e7)).toBe('credit');
    expect(taxBucket({ type: 'expense', category: '대중교통', cardId: 'd' }, cards, 4e7)).toBe('transit');
    expect(taxBucket({ type: 'expense', category: '도서', cardId: 'c' }, cards, 4e7)).toBe('culture');
    expect(taxBucket({ type: 'expense', category: '도서', cardId: 'c' }, cards, 9e7)).toBe('credit');
    expect(taxBucket({ type: 'expense', category: '쇼핑', acct: 'card' }, cards, 4e7)).toBe('credit');
  });
  it('공제 대상 아닌 것은 뺀다', () => {
    expect(taxBucket({ type: 'expense', category: '보험', cardId: 'c' }, cards, 4e7)).toBeNull();
    expect(taxBucket({ type: 'expense', category: '인터넷, 통신', cardId: 'c' }, cards, 4e7)).toBeNull();
    expect(taxBucket({ type: 'expense', category: '카드대금', cardId: 'c' }, cards, 4e7)).toBeNull();
    expect(taxBucket({ type: 'expense', category: '외식' }, cards, 4e7)).toBeNull();
    expect(taxBucket({ type: 'expense', category: '외식', cardId: 'gone' }, cards, 4e7)).toBeNull();
    expect(taxBucket({ type: 'income', category: '월급', cardId: 'c' }, cards, 4e7)).toBeNull();
  });
});

describe('cardTaxSpend', () => {
  it('그 해 오늘까지만 센다', () => {
    const ledger: LedgerData = {
      '2025-12-31': [{ id: '1', type: 'expense', category: '외식', amount: 1000, cardId: 'c' }],
      '2026-01-05': [{ id: '2', type: 'expense', category: '외식', amount: 2000, cardId: 'c' }],
      '2026-03-01': [{ id: '3', type: 'expense', category: '외식', amount: 3000, cardId: 'd' }],
      '2026-03-02': [{ id: '4', type: 'expense', category: '외식', amount: 4000, cardId: 'd' }],
    };
    const s = cardTaxSpend(ledger, [], cards, 2026, '2026-03-01', 4e7);
    expect(s).toEqual({ credit: 2000, debit: 3000, culture: 0, transit: 0 });
  });
});

describe('projectYear', () => {
  it('1월에는 null, 그 뒤엔 날 수 비율로', () => {
    const s = { credit: 1000, debit: 0, culture: 0, transit: 0 };
    expect(projectYear(s, new Date(2026, 0, 20))).toBeNull();
    // 2026-07-02 는 183번째 날, 365 / 183
    expect(projectYear(s, new Date(2026, 6, 2))!.credit).toBe(Math.round(1000 * 365 / 183));
  });
});

describe('cardTaxTip', () => {
  const at = (credit: number) => cardTaxDeduction(40_000_000, { credit, debit: 0, culture: 0, transit: 0 });
  it('연말 어림 기준으로 고른다', () => {
    expect(cardTaxTip(at(5_000_000))).toContain('못 넘을');
    expect(cardTaxTip(at(15_000_000), at(5_000_000))).toContain('넘을 것 같아요');
    expect(cardTaxTip(at(15_000_000))).toContain('넘었어요');
    expect(cardTaxTip(at(40_000_000))).toContain('한도');
  });
});

describe('marginalRate', () => {
  it('총급여가 오를수록 세율이 오른다', () => {
    expect(marginalRate(25_000_000)).toBe(0.066);
    expect(marginalRate(50_000_000)).toBe(0.165);
    expect(marginalRate(100_000_000)).toBe(0.264);
  });
});
