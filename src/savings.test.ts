import { describe, it, expect } from 'vitest';
import { savingsCalc, monthsBetween, withholdTax, assetSavings } from './savings';

describe('savingsCalc', () => {
  it('예금 단리 1년', () => {
    const r = savingsCalc({ kind: 'deposit', amount: 10_000_000, rate: 3, start: '2025-03-01', maturity: '2026-03-01' }, '2025-12-01')!;
    expect(r.interest).toBe(300_000);
    expect(r.tax).toBe(46_200);
    expect(r.payout).toBe(10_253_800);
    expect(r.months).toBe(12);
    expect(r.daysLeft).toBe(90);
  });

  it('예금 월복리', () => {
    const r = savingsCalc({ kind: 'deposit', amount: 10_000_000, rate: 3, start: '2025-03-01', maturity: '2026-03-01', compound: true, tax: 'free' }, '2025-03-01')!;
    expect(r.interest).toBe(304_159);
    expect(r.tax).toBe(0);
  });

  it('적금 단리: 첫 달 돈은 12개월, 마지막 달 돈은 1개월 이자', () => {
    const r = savingsCalc({ kind: 'installment', amount: 0, monthly: 100_000, rate: 3, start: '2026-01-10', maturity: '2027-01-10' }, '2026-03-10')!;
    expect(r.principal).toBe(1_200_000);
    expect(r.interest).toBe(19_500);
    expect(r.tax).toBe(3_000); // 2,730 + 270 (10원 아래 버림)
    expect(r.payout).toBe(1_216_500);
    expect(r.paidSoFar).toBe(300_000); // 1월, 2월, 3월
  });

  it('적금 월복리가 단리보다 조금 많다', () => {
    const base = { kind: 'installment' as const, amount: 0, monthly: 100_000, rate: 3, start: '2026-01-10', maturity: '2027-01-10' };
    const s = savingsCalc(base, '2026-01-10')!;
    const c = savingsCalc({ ...base, compound: true }, '2026-01-10')!;
    expect(c.interest).toBeGreaterThan(s.interest);
    expect(c.interest - s.interest).toBeLessThan(300);
  });

  it('세금우대 9.5%', () => {
    expect(withholdTax(19_500, 'favored')).toBe(1_750 + 90);
  });

  it('잘못된 값은 null', () => {
    const ok = { kind: 'deposit' as const, amount: 1000, rate: 3, start: '2026-01-01', maturity: '2027-01-01' };
    expect(savingsCalc({ ...ok, maturity: '2025-01-01' }, '2026-01-01')).toBeNull();
    expect(savingsCalc({ ...ok, rate: -1 }, '2026-01-01')).toBeNull();
    expect(savingsCalc({ ...ok, amount: 0 }, '2026-01-01')).toBeNull();
    expect(savingsCalc({ ...ok, start: '2026-13-40' }, '2026-01-01')).toBeNull();
    expect(savingsCalc({ ...ok, kind: 'installment' }, '2026-01-01')).toBeNull();
    expect(savingsCalc({ ...ok, rate: 0 }, '2026-01-01')!.interest).toBe(0);
  });

  it('가입 전이면 낸 돈 0, 만기 지나면 다 낸 것으로', () => {
    const base = { kind: 'installment' as const, amount: 0, monthly: 50_000, rate: 4, start: '2026-05-01', maturity: '2026-11-01' };
    expect(savingsCalc(base, '2026-04-30')!.paidSoFar).toBe(0);
    expect(savingsCalc(base, '2027-01-01')!.paidSoFar).toBe(300_000);
  });
});

describe('monthsBetween', () => {
  it('날짜가 덜 차면 한 달 덜', () => {
    expect(monthsBetween('2026-01-31', '2026-02-28')).toBe(0);
    expect(monthsBetween('2026-01-15', '2026-07-15')).toBe(6);
  });
});

describe('assetSavings', () => {
  it('적금/예금 유형이고 정보가 다 있어야 계산', () => {
    const a = { id: 'a', type: 'savings', purpose: '저축', name: '정기예금', amount: 10_000_000, rate: 3, savKind: 'deposit' as const, start: '2025-03-01', maturity: '2026-03-01' };
    expect(assetSavings(a, '2025-12-01')!.payout).toBe(10_253_800);
    expect(assetSavings({ ...a, type: 'bank' }, '2025-12-01')).toBeNull();
    expect(assetSavings({ ...a, start: undefined }, '2025-12-01')).toBeNull();
  });
});
