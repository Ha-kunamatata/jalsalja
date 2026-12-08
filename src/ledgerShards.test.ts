import { describe, it, expect } from 'vitest';
import { splitLedger, mergeLedger, shardsToWrite, stampOf, shardId, shardYear, daysOf } from './ledgerShards';

const it1 = (id: string, amt = 1000) => ({ id, amount: amt, memo: '커피' });
const ledger = {
  '2021-03-01': [it1('a')],
  '2023-12-31': [it1('b')],
  '2025-01-02': [it1('c')],
  '2026-11-30': [it1('d'), it1('e')],
  memo: ['날짜 아닌 키'],
};

describe('splitLedger', () => {
  it('올해와 작년은 main, 그보다 오래된 해는 따로', () => {
    const { main, years } = splitLedger({ balance: 5, ledgerData: ledger }, 2026);
    expect(Object.keys(main.ledgerData as object).sort()).toEqual(['2025-01-02', '2026-11-30', 'memo']);
    expect(Object.keys(years).sort()).toEqual(['2021', '2023']);
    expect(years['2023']).toEqual({ '2023-12-31': [it1('b')] });
    expect(main.balance).toBe(5);
    expect(main.ledgerStamp).toEqual({ '2021': stampOf(years['2021']), '2023': stampOf(years['2023']) });
  });

  it('원본은 건드리지 않는다', () => {
    const payload = { ledgerData: { ...ledger } };
    splitLedger(payload, 2026);
    expect(Object.keys(payload.ledgerData)).toHaveLength(5);
  });

  it('가계부가 없어도 된다', () => {
    const { main, years } = splitLedger({ balance: 1 }, 2026);
    expect(main.ledgerData).toEqual({});
    expect(years).toEqual({});
  });
});

describe('mergeLedger', () => {
  it('나눈 것을 합치면 원래대로', () => {
    const { main, years } = splitLedger({ balance: 5, ledgerData: ledger }, 2026);
    const back = mergeLedger(main, years);
    expect(back.ledgerData).toEqual(ledger);
    expect(back.balance).toBe(5);
    expect('ledgerStamp' in back).toBe(false);
  });

  it('날짜 순으로 합치고, 겹치면 main 쪽', () => {
    const back = mergeLedger(
      { ledgerData: { '2026-01-01': [it1('x')], '2020-01-01': [it1('new')] } },
      { '2020': { '2020-01-01': [it1('old')], '2020-05-05': [it1('y')] } },
    );
    expect(Object.keys(back.ledgerData as object)).toEqual(['2020-01-01', '2020-05-05', '2026-01-01']);
    expect((back.ledgerData as Record<string, unknown[]>)['2020-01-01']).toEqual([it1('new')]);
  });

  it('예전 방식 main 문서(전부 한 문서)도 그대로 읽힌다', () => {
    expect(mergeLedger({ ledgerData: ledger }, {}).ledgerData).toEqual(
      Object.fromEntries(Object.keys(ledger).sort().map((k) => [k, ledger[k as keyof typeof ledger]])),
    );
  });
});

describe('shardsToWrite', () => {
  it('지문이 바뀐 해만 쓴다', () => {
    const years = { '2021': { '2021-03-01': [it1('a')] }, '2023': { '2023-12-31': [it1('b')] } };
    const known = { '2021': stampOf(years['2021']), '2023': 'old' };
    expect(Object.keys(shardsToWrite(years, known))).toEqual(['2023']);
    expect(Object.keys(shardsToWrite(years, {})).sort()).toEqual(['2021', '2023']);
  });

  it('지문은 키 순서와 상관없고 내용이 바뀌면 달라진다', () => {
    const a = { '2021-01-01': [it1('a')], '2021-02-01': [it1('b')] };
    const b = { '2021-02-01': [it1('b')], '2021-01-01': [it1('a')] };
    expect(stampOf(a)).toBe(stampOf(b));
    expect(stampOf(a)).not.toBe(stampOf({ ...a, '2021-01-01': [it1('a', 2000)] }));
  });
});

describe('문서 이름', () => {
  it('ledger-YYYY 만 연도 문서로 본다', () => {
    expect(shardId('2021')).toBe('ledger-2021');
    expect(shardYear('ledger-2021')).toBe('2021');
    expect(shardYear('main')).toBeNull();
    expect(shardYear('health')).toBeNull();
    expect(shardYear('ledger-21')).toBeNull();
  });
  it('연도 문서 본문 읽기', () => {
    expect(daysOf({ year: 2021, days: { '2021-01-01': [] } })).toEqual({ '2021-01-01': [] });
    expect(daysOf(undefined)).toEqual({});
  });
});
