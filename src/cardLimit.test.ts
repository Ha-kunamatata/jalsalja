import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { attachBatch, cardLimitNow, cardMonth, guessStatementCard, limitText, looseBatches, onCard } from './cardLimit';
import { buildMonthList } from './money/ledgerList';
import { issuerIn } from './bankImport';
import { ledgerCardTotal, state } from './state';
import { buildForecast } from './forecast';
import { cardTaxSpend } from './cardTax';
import { cardExtra } from './monthSpend';
import { moneyNotes } from './spaceNotes';
import { dateKey } from './utils';
import { buildSpendModel } from './spendModel';
import { findNewRecurring, settledInMonth } from './fixedSync';
import type { Card, Entry, LedgerData, LedgerItem } from './types';

const A: Card = { id: 'a', name: '신한 생활비', payDay: 14, type: 'credit', limit: 300000 };
const B: Card = { id: 'b', name: '국민', payDay: 25, type: 'debit' };
const cards = [A, B];
const now = new Date(2026, 11, 10);
const L = (): LedgerData => ({
  '2026-12-02': [
    { id: '1', type: 'expense', category: '식비', amount: 100000, cardId: 'a' },
    { id: '2', type: 'expense', category: '식비', amount: 70000, cardId: 'b' },
    { id: '3', type: 'expense', category: '식비', amount: 5000 },
  ],
  '2026-12-05': [
    { id: '4', type: 'income', category: '환불', amount: 20000, cardId: 'a', acct: 'card' },
    { id: '5', type: 'expense', category: '쇼핑', amount: 60000, acct: 'card', imp: 'imp_mjo0aaaa' },
    { id: '6', type: 'expense', category: '쇼핑', amount: 9000, cardId: 'gone' },
  ],
  '2026-12-20': [{ id: '7', type: 'expense', category: '여행', amount: 40000, cardId: 'a' }],
});
const E = [
  { id: 'n', type: 'expense', category: '구독', name: '음악', amount: 10000, repeat: '매월', day: 5, card: 'a' },
  { id: 'm', type: 'expense', category: '구독', name: '영화', amount: 15000, repeat: '매월', day: 25, card: 'a' },
] as unknown as Entry[];

describe('카드 거르기', () => {
  it('현금, 미지정, 카드로 나눈다. 빠지거나 겹치는 기록이 없다', () => {
    const known = new Set(['a', 'b']);
    for (const it of Object.values(L()).flat()) expect(['-', '?', 'a', 'b'].filter((p) => onCard(it, p, known))).toHaveLength(1);
  });
  it('내역도 그 카드 것만, 고정 지출까지', () => {
    const r = buildMonthList(E, L(), 2026, 11, { card: 'a', cards: new Set(['a', 'b']) });
    expect(r.groups.flatMap((g) => g.rows.map((x) => x.id)).sort()).toEqual(['1', '4', '7', 'm', 'n']);
  });
});

describe('카드 한도', () => {
  it('쓴 돈, 환불, 예정을 나눠 센다', () => {
    const m = cardLimitNow(A, cards, E, L(), now)!;
    expect(m).toMatchObject({ spent: 90000, planned: 55000, left: 210000, pct: 30, state: 'ok', daysLeft: 22 });
    expect(m.perDay).toBe(Math.floor((210000 - 55000) / 22));
    expect(cardLimitNow(B, cards, E, L(), now)).toBeNull();
  });
  it('80%부터 near, 넘으면 over. 지난 달은 하루 몫이 없다', () => {
    const at = (limit: number) => cardMonth('a', limit, cards, E, L(), 2026, 11, now);
    expect(at(112000).state).toBe('near');
    expect(at(90000).state).toBe('near');
    expect(at(80000).state).toBe('over');
    expect(limitText(at(80000), String)).toBe('한도를 10000 넘었어요');
    expect(limitText(at(120000), String)).toContain('예정된 지출');
    expect(cardMonth('a', 300000, cards, E, L(), 2026, 11, new Date(2027, 0, 3))).toMatchObject({ spent: 145000, planned: 0, daysLeft: 0 });
  });
  it('80%를 넘은 카드만 알린다', () => {
    const src = (limit: number) => moneyNotes({ assets: [], cards: [{ ...A, limit }, B], entries: E, ledger: L() }, '2026-12-10', String).filter((n) => n.key.startsWith('lim_'));
    expect(src(300000)).toEqual([]);
    expect(src(100000)[0].key).toBe('lim_near_a_2026-12');
    expect(src(50000)[0].title).toBe('카드 한도를 넘었어요');
  });
});

describe('명세서에 카드 붙이기', () => {
  it('묶음을 찾아 붙이고, 되돌릴 값을 준다', () => {
    const led = L();
    expect(looseBatches(led, cards)).toMatchObject([{ imp: 'imp_mjo0aaaa', count: 1, total: 60000 }]);
    const done = attachBatch(led, 'imp_mjo0aaaa', 'a', cards);
    expect(done).toHaveLength(1);
    expect(done[0].before).toBeNull();
    expect(looseBatches(led, cards)).toEqual([]);
    expect(cardLimitNow(A, cards, [], led, now)!.spent).toBe(140000);
  });
  it('어느 카드인지 어림한다', () => {
    expect(guessStatementCard(cards, null)).toBe('a');
    expect(guessStatementCard(cards, null, true)).toBe('');
    expect(guessStatementCard([A, { ...A, id: 'c' }], null)).toBe('');
    expect([issuerIn('신한카드_이용내역.pdf'), issuerIn('KB_202612.xlsx'), issuerIn('samsungcard.pdf'), issuerIn('명세서.pdf'), issuerIn('nhome.pdf')]).toEqual(['신한', 'KB국민', '삼성', '', '']);
  });
  describe('붙여도 돈 계산은 그대로다', () => {
    // 카드대금 전 결제일이 남은 달, 매달 같은 가게와 고정 항목이 있는 명세서
    const T = new Date(2026, 11, 10);
    beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(T); });
    afterEach(() => vi.useRealTimers());
    const fixed = [{ id: 'ins', type: 'expense', category: '보험', name: '내 보험', amount: 50000, repeat: '매월', day: 5, startMonth: '202601' }] as unknown as Entry[];
    const build = (): LedgerData => {
      const led: LedgerData = {};
      const put = (d: Date, it: Partial<LedgerItem>) => (led[dateKey(d)] ||= []).push({ id: `${dateKey(d)}${it.memo}`, type: 'expense', category: '식비', amount: 0, acct: 'card', imp: 'imp_x', ...it } as LedgerItem);
      for (let i = 1; i <= 150; i++) put(new Date(2026, 11, 10 - i), { amount: 9000 + (i % 9) * 1700, memo: `가게${i}` });
      for (let m = 6; m <= 11; m++) { put(new Date(2026, m, 5), { amount: 50000, category: '보험', memo: '삼성화재' }); put(new Date(2026, m, 3), { amount: 13900, category: '교육', memo: '구몬학습지' }); }
      return led;
    };
    const both = (f: (led: LedgerData) => unknown) => {
      const a = build(), b = build();
      expect(attachBatch(b, 'imp_x', 'a', cards).length).toBeGreaterThan(150);
      const x = f(a), y = f(b);
      expect(y).toEqual(x);
      return x;
    };
    it('카드값, 세금', () => {
      expect(both((l) => ledgerCardTotal(l, '202612', 'a'))).toBe(0);
      expect(both((l) => cardExtra({ 202612: { a: 900000 } }, l, 202612))).toBeGreaterThan(0);
      expect((both((l) => cardTaxSpend(l, fixed, cards, 2026, '2026-12-10', 50000000)) as { credit: number }).credit).toBeGreaterThan(0);
    });
    it('고정 항목 짝짓기와 새로 찾은 고정 지출', () => {
      expect(both((l) => [...settledInMonth(l, fixed, 202612).keys()])).toEqual(['ins']);
      expect(both((l) => findNewRecurring(l, fixed, T, cards).map((x) => JSON.stringify([x.name, x.amount])))).not.toEqual([]);
    });
    it('생활비 추정과 잔고 예측', () => {
      expect((both((l) => buildSpendModel(l, fixed, cards, T)) as { ok: boolean }).ok).toBe(true);
      const fc = both((l) => {
        Object.assign(state, { cards, entries: fixed, ledgerData: l, cardData: { 202612: { a: 900000 } }, cardAuto: {}, balance: 3000000 });
        return buildForecast(20, [], { estimate: false }).map((f) => f.balance);
      }) as number[];
      expect(fc[fc.length - 1]).toBe(2100000);
    });
  });
});
