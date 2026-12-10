import { describe, it, expect } from 'vitest';
import { pickClear, scopePrefix, scopeLabel, isDeleteWord } from './ledgerClearPick';
import type { LedgerData } from '../types';

const it_ = (id: string, type: 'expense' | 'income', amount: number, imp?: string) => ({ id, type, category: '식비', amount, ...(imp ? { imp } : {}) });
const data: LedgerData = {
  '2025-12-31': [it_('a', 'expense', 1000)],
  '2026-11-03': [it_('b', 'expense', 2000, 'imp_1'), it_('c', 'income', 50000)],
  '2026-12-01': [it_('d', 'expense', 3000, 'imp_1'), it_('e', 'expense', 4000)],
};

describe('가계부 한꺼번에 지우기', () => {
  it('범위 앞부분과 이름', () => {
    expect(scopePrefix({ kind: 'month', y: 2026, m: 0 })).toBe('2026-01');
    expect(scopePrefix({ kind: 'year', y: 2026 })).toBe('2026');
    expect(scopePrefix({ kind: 'all' })).toBe('');
    expect(scopeLabel({ kind: 'month', y: 2026, m: 11 })).toBe('2026년 12월');
  });
  it('한 달만 지운다', () => {
    const r = pickClear(data, { kind: 'month', y: 2026, m: 11 }, false);
    expect(r.count).toBe(2);
    expect(r.expense).toBe(7000);
    expect(r.next['2026-12-01']).toBeUndefined();
    expect(r.next['2026-11-03']).toHaveLength(2);
    expect(r.next['2025-12-31']).toHaveLength(1);
  });
  it('한 해에서 불러온 것만 지운다', () => {
    const r = pickClear(data, { kind: 'year', y: 2026 }, true);
    expect(r.count).toBe(2);
    expect(r.imported).toBe(2);
    expect(r.next['2026-11-03'].map((i) => i.id)).toEqual(['c']);
    expect(r.next['2026-12-01'].map((i) => i.id)).toEqual(['e']);
  });
  it('전체를 지우면 남는 게 없고, 원래 가계부는 그대로다', () => {
    const r = pickClear(data, { kind: 'all' }, false);
    expect(r.count).toBe(5);
    expect(r.income).toBe(50000);
    expect(Object.keys(r.next)).toHaveLength(0);
    expect(data['2026-12-01']).toHaveLength(2);
  });
});

describe('isDeleteWord', () => {
  it("정확히 '삭제'일 때만", () => {
    expect(isDeleteWord('삭제')).toBe(true);
    expect(isDeleteWord(' 삭제 ')).toBe(true);
    expect(isDeleteWord('삭')).toBe(false);
    expect(isDeleteWord('삭제해')).toBe(false);
    expect(isDeleteWord('')).toBe(false);
    expect(isDeleteWord(null)).toBe(false);
  });
});
