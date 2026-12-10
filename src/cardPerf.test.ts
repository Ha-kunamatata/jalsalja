import { describe, it, expect } from 'vitest';
import { cardPerf } from './cardPerf';
import type { Card, Entry, LedgerData } from './types';

const card: Card = { id: 'c1', name: '삼성', payDay: 14, type: 'credit', perfGoal: 300000 };
const now = new Date(2026, 11, 10); // 12월 10일, 31일까지

describe('cardPerf', () => {
  it('조건이 없으면 null', () => {
    expect(cardPerf({ ...card, perfGoal: 0 }, [], {}, now)).toBeNull();
  });
  it('이번 달 이 카드 지출만 센다 (다른 카드, 지난 달, 앞날, 카드대금, 수입 제외)', () => {
    const L: LedgerData = {
      '2026-11-30': [{ id: 'a', type: 'expense', category: '식비', amount: 99000, cardId: 'c1' }],
      '2026-12-02': [
        { id: 'b', type: 'expense', category: '식비', amount: 50000, cardId: 'c1' },
        { id: 'c', type: 'expense', category: '식비', amount: 70000, cardId: 'c2' },
        { id: 'd', type: 'expense', category: '카드대금', amount: 400000, cardId: 'c1' },
        { id: 'e', type: 'income', category: '환불', amount: 10000, cardId: 'c1' },
      ],
      '2026-12-10': [{ id: 'f', type: 'expense', category: '쇼핑', amount: 100000, cardId: 'c1' }],
      '2026-12-11': [{ id: 'g', type: 'expense', category: '쇼핑', amount: 500000, cardId: 'c1' }],
    };
    const p = cardPerf(card, [], L, now)!;
    expect(p.spent).toBe(150000);
    expect(p.left).toBe(150000);
    expect(p.pct).toBe(50);
    expect(p.pace).toBe(Math.round((150000 / 10) * 31));
    expect(p.done).toBe(false);
    expect(p.daysLeft).toBe(22);
  });
  it('이 카드로 나가는 고정 지출은 기록으로 안 들어왔을 때만 더한다', () => {
    const entries = [
      { id: 'n', type: 'expense', category: '구독', name: '넷플릭스', amount: 17000, repeat: '매월', day: 5, card: 'c1' },
      { id: 'm', type: 'expense', category: '구독', name: '음악', amount: 11000, repeat: '매월', day: 20, card: 'c1' },
    ] as unknown as Entry[];
    expect(cardPerf(card, entries, { '2026-12-01': [{ id: 'z', type: 'expense', category: '식비', amount: 1000 }] }, now)!.spent).toBe(17000);
  });
  it('다 채우면 done, 막대는 100에서 멈춘다', () => {
    const p = cardPerf(card, [], { '2026-12-03': [{ id: 'a', type: 'expense', category: '식비', amount: 450000, cardId: 'c1' }] }, now)!;
    expect(p.done).toBe(true);
    expect(p.pct).toBe(100);
    expect(p.left).toBe(0);
  });
});
