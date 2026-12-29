import { describe, it, expect } from 'vitest';
import { spendPace } from './spendPace';
import type { Entry, LedgerData } from './types';

const it1 = (id: string, amount: number) => ({ id, type: 'expense' as const, category: '식비', amount, memo: id });
const ledger: LedgerData = {
  '2026-11-03': [it1('a', 100000)], '2026-11-25': [it1('b', 400000)],
  '2026-12-02': [it1('c', 130000)], '2026-12-20': [it1('d', 999000)],
};
describe('spendPace', () => {
  it('compares with the same day of last month, not its total', () => {
    const p = spendPace([], ledger, {}, new Date(2026, 11, 10));
    expect(p.diff).toBe(30000);
    expect(p.cur).toHaveLength(10);
    expect(p.prev[29]).toBe(500000);
  });
  it('counts a fixed payment only from its day', () => {
    const rent: Entry[] = [{ id: 'r', type: 'expense', category: '주거', name: '월세', amount: 500000, repeat: '매월', day: 15 }];
    expect(spendPace(rent, ledger, {}, new Date(2026, 11, 10)).cur[9]).toBe(130000);
    expect(spendPace(rent, ledger, {}, new Date(2026, 11, 16)).cur[15]).toBe(630000);
  });
  it('has nothing to compare without last month, and survives the 31st', () => {
    expect(spendPace([], { '2026-12-02': [it1('c', 1000)] }, {}, new Date(2026, 11, 10)).diff).toBeNull();
    expect(spendPace([], ledger, {}, new Date(2026, 11, 31)).diff).toBe(130000 + 999000 - 500000);
  });
});
