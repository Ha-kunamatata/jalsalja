import { describe, it, expect } from 'vitest';
import { buildMonthList, rowMatches } from './ledgerList';
import type { Entry, LedgerData } from '../types';

const entries = [
  { id: 'f1', type: 'expense', name: '월세', category: '주거', amount: 500000, repeat: '매월', day: 31 },
  { id: 'f2', type: 'income', name: '월급', category: '급여', amount: 3000000, repeat: '매월', day: 25 },
  { id: 'f3', type: 'expense', name: '끝난 구독', category: '구독', amount: 9900, repeat: '매월', day: 5, endMonth: '202610' },
] as unknown as Entry[];

const ledger: LedgerData = {
  '2026-11-03': [
    { id: 'a', type: 'expense', category: '카페', amount: 4500, memo: '스타벅스' },
    { id: 'b', type: 'expense', category: '외식', amount: 12000 },
  ],
  '2026-11-25': [{ id: 'c', type: 'income', category: '용돈', amount: 50000, memo: '' }],
  '2026-12-01': [{ id: 'z', type: 'expense', category: '카페', amount: 3000 }],
};

describe('buildMonthList', () => {
  it('최근 날짜부터 묶고 고정 항목도 그날에 넣는다', () => {
    const r = buildMonthList(entries, ledger, 2026, 10);
    expect(r.groups.map((g) => g.dk)).toEqual(['2026-11-30', '2026-11-25', '2026-11-03']);
    // 31일 월세는 30일까지인 달에 30일로
    expect(r.groups[0].rows[0]).toMatchObject({ kind: 'F', id: 'f1', amount: 500000 });
    expect(r.groups[1].rows.map((x) => x.id)).toEqual(['c', 'f2']);
    expect(r.expense).toBe(516500);
    expect(r.income).toBe(3050000);
    expect(r.count).toBe(5);
  });

  it('끝난 고정 항목은 빼고, 메모가 없으면 분류를 이름으로 쓴다', () => {
    const r = buildMonthList(entries, ledger, 2026, 10);
    const all = r.groups.flatMap((g) => g.rows);
    expect(all.find((x) => x.id === 'f3')).toBeUndefined();
    expect(all.find((x) => x.id === 'b')?.name).toBe('외식');
  });

  it('지출, 수입 필터와 검색', () => {
    expect(buildMonthList(entries, ledger, 2026, 10, { filter: 'income' }).count).toBe(2);
    const s = buildMonthList(entries, ledger, 2026, 10, { q: '스타 벅스' });
    expect(s.count).toBe(1);
    expect(s.expense).toBe(4500);
    expect(buildMonthList(entries, ledger, 2026, 10, { q: '12,000' }).groups[0].rows[0].id).toBe('b');
    expect(buildMonthList(entries, ledger, 2026, 10, { q: '없는말' }).groups).toEqual([]);
  });
});

describe('rowMatches', () => {
  const row = { kind: 'L' as const, id: 'x', dk: '2026-11-01', type: 'expense' as const, name: 'GS25', category: '편의점', amount: 3200 };
  it('대소문자와 분류', () => {
    expect(rowMatches(row, 'gs')).toBe(true);
    expect(rowMatches(row, '편의')).toBe(true);
    expect(rowMatches(row, '32')).toBe(true);
    expect(rowMatches(row, '카페')).toBe(false);
    expect(rowMatches(row, '')).toBe(true);
  });
});

describe('통장 거르기', () => {
  it('가계부 통장, 카드 명세서, 다른 통장을 나눠 본다', async () => {
    const { buildMonthList: b, monthAccounts } = await import('./ledgerList');
    const ledger = {
      '2026-12-01': [
        { id: 'a', type: 'expense' as const, category: '식비', amount: 1000 },
        { id: 'b', type: 'expense' as const, category: '식비', amount: 2000, acct: 'card' },
        { id: 'c', type: 'income' as const, category: '이자', amount: 300, acct: 'sav' },
      ],
    };
    expect(monthAccounts(ledger, 2026, 11).sort()).toEqual(['card', 'sav']);
    expect(b([], ledger, 2026, 11, { acct: 'ledger' }).count).toBe(1);
    expect(b([], ledger, 2026, 11, { acct: 'card' }).expense).toBe(2000);
    expect(b([], ledger, 2026, 11, { acct: 'sav' }).income).toBe(300);
    expect(b([], ledger, 2026, 11, {}).count).toBe(3);
  });
});
