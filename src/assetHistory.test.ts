import { describe, it, expect } from 'vitest';
import type { Asset } from './types';
import { recordAssetValue, trackAssetHistory, markChecked, valueAt, assetChange, staleDays, groupAssets, suggestPurpose, netWorthChange, applyBulkUpdate, isAutoAsset, HISTORY_MAX, shiftDay, daysBetween } from './assetHistory';

const mk = (o: Partial<Asset> = {}): Asset => ({ id: 'a', type: 'bank', purpose: '자유', name: '통장', amount: 100, ...o });

describe('recordAssetValue', () => {
  it('처음엔 기록하고, 같은 금액이면 다시 안 남긴다', () => {
    const a = mk();
    expect(recordAssetValue(a, '2026-12-01')).toBe(true);
    expect(recordAssetValue(a, '2026-12-05')).toBe(false);
    expect(a.history).toEqual([{ d: '2026-12-01', v: 100 }]);
  });
  it('같은 날 여러 번 바뀌면 마지막 금액만 남고, 되돌리면 합친다', () => {
    const a = mk({ history: [{ d: '2026-11-01', v: 100 }] });
    recordAssetValue(a, '2026-12-01', 150);
    recordAssetValue(a, '2026-12-01', 170);
    expect(a.history).toEqual([{ d: '2026-11-01', v: 100 }, { d: '2026-12-01', v: 170 }]);
    recordAssetValue(a, '2026-12-01', 100);
    expect(a.history).toEqual([{ d: '2026-11-01', v: 100 }]);
  });
  it('기록은 최근 60개만 두고, 날짜가 뒤로 가면 건드리지 않는다', () => {
    const a = mk({ history: [] });
    for (let i = 0; i < 70; i++) recordAssetValue(a, shiftDay('2026-01-01', i), i);
    expect(a.history!.length).toBe(HISTORY_MAX);
    expect(recordAssetValue(a, '2025-01-01', 999)).toBe(false);
  });
  it('깨진 기록은 걸러 낸다', () => {
    const a = mk({ history: [null as never, { d: 'x', v: 1 }, { d: '2026-11-01', v: 100 }] });
    trackAssetHistory([a], '2026-12-01');
    expect(a.history).toEqual([{ d: '2026-11-01', v: 100 }]);
  });
});

describe('변화와 오래된 금액', () => {
  const a = mk({ amount: 300, history: [{ d: '2026-10-01', v: 100 }, { d: '2026-11-20', v: 200 }, { d: '2026-12-08', v: 300 }] });
  it('그날 금액과 한 달 전 대비', () => {
    expect(valueAt(a, '2026-09-30')).toBeNull();
    expect(valueAt(a, '2026-11-25')).toBe(200);
    expect(assetChange(a, '2026-12-10')).toEqual({ delta: 200, from: 100, since: '2026-11-10' });
    expect(assetChange(mk({ history: [{ d: '2026-12-01', v: 100 }] }), '2026-12-10')).toBeNull();
  });
  it('통장은 30일, 부동산은 1년 지나야 다시 확인하라고 한다', () => {
    expect(staleDays(mk({ history: [{ d: '2026-11-01', v: 100 }] }), '2026-12-10')).toBe(39);
    expect(staleDays(mk({ history: [{ d: '2026-11-20', v: 100 }] }), '2026-12-10')).toBeNull();
    expect(staleDays(mk({ type: 'real_estate', history: [{ d: '2026-01-01', v: 100 }] }), '2026-12-10')).toBeNull();
    expect(staleDays(mk({ history: [{ d: '2026-10-01', v: 100 }], checkedAt: '2026-12-01' }), '2026-12-10')).toBeNull();
  });
  it('가계부 연동과 적금 자동은 확인하라고 하지 않는다', () => {
    const linked = mk({ link: 'ledger', history: [{ d: '2026-01-01', v: 1 }] });
    const inst = mk({ type: 'savings', savKind: 'installment', autoPaid: true });
    expect(isAutoAsset(linked) && isAutoAsset(inst)).toBe(true);
    expect(staleDays(linked, '2026-12-10')).toBeNull();
  });
  it('날짜 계산', () => {
    expect(daysBetween('2026-02-27', '2026-03-01')).toBe(2);
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('목록과 업데이트', () => {
  it('유형별로 묶고 큰 묶음, 큰 금액 순', () => {
    const g = groupAssets([mk({ id: '1', amount: 10 }), mk({ id: '2', type: 'investment', amount: 500 }), mk({ id: '3', amount: 30 }), mk({ id: '4', type: 'weird', amount: 1 })]);
    expect(g.map((x) => x.type)).toEqual(['investment', 'bank', 'other']);
    expect(g[1].total).toBe(40);
    expect(g[1].items.map((a) => a.id)).toEqual(['3', '1']);
  });
  it('유형으로 용도를 골라 준다', () => {
    expect(suggestPurpose('investment')).toBe('투자금');
    expect(suggestPurpose('savings')).toBe('저축');
    expect(suggestPurpose('real_estate')).toBe('자유');
  });
  it('순자산 지난달 대비', () => {
    expect(netWorthChange([{ ym: 202610, net: 100 }, { ym: 202612, net: 250 }], 202612)).toEqual({ delta: 150, prevYm: 202610 });
    expect(netWorthChange([{ ym: 202612, net: 250 }], 202612)).toBeNull();
  });
  it('한꺼번에 업데이트는 바뀐 것만 세고, 자동 자산은 건너뛴다', () => {
    const a = mk({ id: 'a', amount: 100 }), b = mk({ id: 'b', amount: 50 }), c = mk({ id: 'c', link: 'ledger', amount: 9 });
    const n = applyBulkUpdate([a, b, c], { a: 120, b: 50, c: 0 }, '2026-12-10');
    expect(n).toBe(1);
    expect(a.amount).toBe(120);
    expect(b.checkedAt).toBe('2026-12-10');
    expect(c.amount).toBe(9);
  });
  it('markChecked 는 금액과 확인 날짜를 같이 적는다', () => {
    const a = mk();
    markChecked(a, '2026-12-10', 77);
    expect(a).toMatchObject({ amount: 77, checkedAt: '2026-12-10', history: [{ d: '2026-12-10', v: 77 }] });
  });
});
