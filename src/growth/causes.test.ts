import { describe, it, expect } from 'vitest';
import * as CA from './causes';
import * as C from './cards';
import { normalizeGrowth, type Card, type Cause } from './model';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
let n = 0;
function card(cause?: Cause, lapses = 0): Card {
  return { ...C.newCard(`c${n++}`, '문제', '답', null, '2026-12-01'), lapses, ...(cause ? { cause } : {}) };
}

describe('roundPercents', () => {
  it('always sums to 100 with largest remainders', () => {
    expect(CA.roundPercents([1, 1, 1])).toEqual([34, 33, 33]);
    expect(CA.roundPercents([2, 1])).toEqual([67, 33]);
    expect(CA.roundPercents([1, 1, 1, 1, 1, 1, 1])).toEqual([15, 15, 14, 14, 14, 14, 14]);
    // 단순 반올림이면 33.3+33.3+33.3 → 99, 16.7*6 → 102가 된다
    expect(sum(CA.roundPercents([1, 1, 1, 1, 1, 1]))).toBe(100);
    expect(CA.roundPercents([5])).toEqual([100]);
    expect(CA.roundPercents([3, 0, 1])).toEqual([75, 0, 25]);
  });

  it('many random sets sum to 100', () => {
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let i = 0; i < 300; i++) {
      const vals = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => Math.floor(rnd() * 50));
      const out = CA.roundPercents(vals);
      if (sum(vals) > 0) expect(sum(out)).toBe(100);
      else expect(out.every((v) => v === 0)).toBe(true);
      out.forEach((v, k) => expect(Math.abs(v - (sum(vals) ? (vals[k] / sum(vals)) * 100 : 0))).toBeLessThan(1));
    }
  });

  it('all zero or empty', () => {
    expect(CA.roundPercents([0, 0])).toEqual([0, 0]);
    expect(CA.roundPercents([])).toEqual([]);
  });
});

describe('causeBreakdown', () => {
  it('counts cards per cause, most first, skipping untagged', () => {
    const cards = [card('concept'), card('concept'), card('mistake'), card('time'), card(), card()];
    const b = CA.causeBreakdown(cards);
    expect(b.tagged).toBe(4);
    expect(b.untagged).toBe(2);
    expect(b.rows.map((r) => [r.key, r.cards, r.pct])).toEqual([['concept', 2, 50], ['mistake', 1, 25], ['time', 1, 25]]);
    expect(b.rows[0].label).toBe('개념 부족');
  });

  it('weights by lapses (1 + lapses per card)', () => {
    const cards = [card('concept', 0), card('concept', 0), card('memory', 4)];
    const plain = CA.causeBreakdown(cards);
    expect(plain.rows.map((r) => r.key)).toEqual(['concept', 'memory']);
    const w = CA.causeBreakdown(cards, true);
    expect(w.rows.map((r) => [r.key, r.weight, r.cards, r.pct])).toEqual([['memory', 5, 1, 71], ['concept', 2, 2, 29]]);
  });

  it('percentages sum to 100 for thirds', () => {
    const b = CA.causeBreakdown([card('concept'), card('mistake'), card('other')]);
    expect(sum(b.rows.map((r) => r.pct))).toBe(100);
  });

  it('no tagged cards', () => {
    expect(CA.causeBreakdown([card(), card()])).toEqual({ rows: [], tagged: 0, untagged: 2 });
    expect(CA.causeBreakdown([])).toEqual({ rows: [], tagged: 0, untagged: 0 });
  });
});

describe('normalize card cause', () => {
  it('keeps known causes only; old cards load fine', () => {
    const g = normalizeGrowth({
      cards: [
        { id: 'a', front: 'A', cause: 'concept' },
        { id: 'b', front: 'B', cause: 'lazy' },
        { id: 'c', front: 'C' },
      ],
    });
    expect(g.cards.map((c) => c.cause)).toEqual(['concept', undefined, undefined]);
    expect('cause' in g.cards[2]).toBe(false);
  });
});
