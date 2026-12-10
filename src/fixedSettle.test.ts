import { describe, it, expect } from 'vitest';
import { settledInMonth, fixedToCount, fixedRowsForDate, fixedCountForDate, biweeklySettled } from './fixedSync';
import { buildMonthList, settledNote } from './money/ledgerList';
import { monthSpendLines } from './monthSpend';
import type { Entry, LedgerData, LedgerItem } from './types';

let n = 0;
const it_ = (o: Partial<LedgerItem>): LedgerItem => ({ id: `x${n++}`, type: 'expense', category: '식비', amount: 0, ...o } as LedgerItem);
const allowance: Entry = { id: 'al', type: 'income', category: '기타수입', name: '수당', amount: 300000, repeat: '매월', day: 10, startMonth: '202601' };
const rent: Entry = { id: 'rt', type: 'expense', category: '주거', name: '월세', amount: 500000, repeat: '매월', day: 1, startMonth: '202601' };

describe('고정 항목과 실제 기록이 겹치면 한 번만 센다', () => {
  // 스크린샷 그대로: 고정 수당 30만원(10일) + 불러온 DKT11월수당 30.6만원, 다른 수입 4천원, 지출 16.8만원
  const ledger: LedgerData = {
    '2026-12-10': [
      it_({ type: 'income', category: '기타수입', amount: 4000, memo: 'KB체크할인 카드입금' }),
      it_({ type: 'expense', category: '쇼핑', amount: 168000, memo: '서울시네이버페이' }),
      it_({ type: 'income', category: '기타수입', amount: 306000, memo: 'DKT11월수당' }),
    ],
  };
  it('짝을 찾는다', () => {
    const s = settledInMonth(ledger, [allowance], 202612);
    expect(s.get('al')?.amount).toBe(306000);
  });
  it('그날 합계: 수입 31만원 (61만원이 아니라)', () => {
    const rows = fixedRowsForDate([allowance], ledger, '2026-12-10', 202601);
    expect(rows).toHaveLength(1);
    expect(rows[0].settled?.item.memo).toBe('DKT11월수당');
    expect(fixedCountForDate([allowance], ledger, '2026-12-10', 202601)).toHaveLength(0);
    const list = buildMonthList([allowance], ledger, 2026, 11);
    expect(list.income).toBe(310000);
    expect(list.expense).toBe(168000);
    // 고정 줄은 보이지만 합계에 안 들어간다
    expect(list.groups[0].rows.find((r) => r.kind === 'F')?.settled?.amount).toBe(306000);
  });
  it('기록이 없는 달은 고정 항목을 그대로 센다', () => {
    expect(fixedToCount([allowance], ledger, 202611, 202601).map((e) => e.id)).toEqual(['al']);
    expect(fixedToCount([allowance], ledger, 202612, 202601)).toHaveLength(0);
  });
  it('금액이 크게 다르면 다른 돈으로 본다', () => {
    const l: LedgerData = { '2026-12-10': [it_({ type: 'income', category: '기타수입', amount: 50000, memo: '중고판매' })] };
    expect(fixedToCount([allowance], l, 202612, 202601)).toHaveLength(1);
  });
  it('1일 월세가 전달 말일에 나가도 그 달 몫으로 맞춘다, 지출 합계도 한 번만', () => {
    const l: LedgerData = { '2026-11-30': [it_({ amount: 500000, category: '주거', memo: '월세' })] };
    expect(settledInMonth(l, [rent], 202612).get('rt')?.dk).toBe('2026-11-30');
    const lines = monthSpendLines([rent], l, 2026, 11);
    expect(lines.filter((x) => x.kind === 'F')).toHaveLength(0);
  });
  it('한 기록은 한 달 몫에만 쓴다', () => {
    const l: LedgerData = { '2026-12-10': [it_({ type: 'income', category: '기타수입', amount: 300000, memo: '수당' })] };
    const nov = settledInMonth(l, [allowance], 202611);
    const dec = settledInMonth(l, [allowance], 202612);
    expect(nov.has('al')).toBe(false);
    expect(dec.has('al')).toBe(true);
  });
  it('설명 문구', () => {
    expect(settledNote({ dk: '2026-12-10', name: 'DKT11월수당', amount: 306000 }, 'income')).toBe("12월 10일 'DKT11월수당' 30.6만원으로 들어와서 따로 세지 않아요");
  });
});

describe('격주 항목도 회차마다 실제 기록과 짝지어 두 번 세지 않는다', () => {
  const e = { id: 'b', type: 'income', category: '월급', name: '격주급', amount: 1000000, repeat: '격주', date: '2026-11-06' } as Entry;
  it('기록이 있는 회차만 빠진다', () => {
    const L: LedgerData = {
      '2026-11-06': [{ id: '1', type: 'income', category: '월급', amount: 1000000, memo: '격주급' }],
      '2026-11-19': [{ id: '2', type: 'income', category: '월급', amount: 990000 }],
    };
    expect(fixedToCount([e], L, 202611)).toHaveLength(0);
    // 12월: 4일, 18일 회차 중 기록 없음
    expect(fixedToCount([e], L, 202612)).toHaveLength(2);
  });
  it('한 기록은 한 회차에만 쓴다', () => {
    const L: LedgerData = { '2026-11-13': [{ id: '1', type: 'income', category: '월급', amount: 1000000, memo: '격주급' }] };
    // 6일과 20일 둘 다 ±5일 밖이라 짝 없음
    expect(fixedToCount([e], L, 202611)).toHaveLength(2);
    expect(biweeklySettled(L, e, '2026-11-20')).toBeNull();
  });
});
