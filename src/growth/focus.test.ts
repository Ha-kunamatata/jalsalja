import { describe, it, expect } from 'vitest';
import * as F from './focus';
import { emptyGrowth, normalizeGrowth, type GrowthData } from './model';

let n = 0;
function add(g: GrowthData, date: string, at: string | null, focus?: number) {
  (g.sessions[date] ||= []).push({ id: `s${n++}`, subjectId: null, minutes: 30, at, ...(focus != null ? { focus } : {}) });
}

describe('bucketOf', () => {
  it('splits the day into four buckets by start hour', () => {
    expect(F.bucketOf('00:00')).toBe('dawn');
    expect(F.bucketOf('05:59')).toBe('dawn');
    expect(F.bucketOf('06:00')).toBe('morning');
    expect(F.bucketOf('11:59')).toBe('morning');
    expect(F.bucketOf('12:00')).toBe('afternoon');
    expect(F.bucketOf('17:59')).toBe('afternoon');
    expect(F.bucketOf('18:00')).toBe('evening');
    expect(F.bucketOf('23:59')).toBe('evening');
    expect(F.bucketOf(null)).toBeNull();
    expect(F.bucketOf('7:00')).toBeNull();
    expect(F.bucketOf('25:00')).toBeNull();
  });
});

describe('focusInsight', () => {
  it('shows only buckets with 3 or more rated sessions', () => {
    const g = emptyGrowth();
    add(g, '2026-12-01', '07:00', 5); add(g, '2026-12-02', '08:00', 4); add(g, '2026-12-03', '09:30', 5);
    add(g, '2026-12-01', '21:00', 3); add(g, '2026-12-02', '22:00', 2);
    add(g, '2026-12-03', null, 1);
    add(g, '2026-12-03', '13:00');
    const f = F.focusInsight(g, '2026-12-01', '2026-12-10');
    expect(f.rated).toBe(6);
    expect(f.avg).toBeCloseTo(20 / 6);
    expect(f.buckets.map((b) => b.key)).toEqual(['morning']);
    expect(f.buckets[0].avg).toBeCloseTo(14 / 3);
    // 한 시간대만으로는 견주지 않는다
    expect(f.best).toBeNull();
  });

  it('names the best bucket when the gap is at least 0.5', () => {
    const g = emptyGrowth();
    for (const v of [4, 4, 5]) add(g, '2026-12-01', '07:00', v); // 4.33
    for (const v of [4, 4, 3]) add(g, '2026-12-01', '20:00', v); // 3.67
    const f = F.focusInsight(g, '2026-12-01', '2026-12-01');
    expect(f.best?.key).toBe('morning');
    expect(f.worst?.key).toBe('evening');
  });

  it('exactly 0.5 counts as a gap', () => {
    const g = emptyGrowth();
    for (const v of [4, 4, 4, 4]) add(g, '2026-12-01', '14:00', v);
    for (const v of [3, 4, 3, 4]) add(g, '2026-12-01', '03:00', v); // 3.5
    const f = F.focusInsight(g, '2026-12-01', '2026-12-01');
    expect(f.best?.key).toBe('afternoon');
    expect(f.worst?.key).toBe('dawn');
  });

  it('stays quiet when buckets are close', () => {
    const g = emptyGrowth();
    for (const v of [4, 4, 4]) add(g, '2026-12-01', '07:00', v);
    for (const v of [4, 4, 3]) add(g, '2026-12-01', '20:00', v); // 차이 0.33
    const f = F.focusInsight(g, '2026-12-01', '2026-12-01');
    expect(f.buckets).toHaveLength(2);
    expect(f.best).toBeNull();
  });

  it('respects the date range', () => {
    const g = emptyGrowth();
    for (const v of [5, 5, 5]) add(g, '2026-11-01', '07:00', v);
    add(g, '2026-12-05', '07:00', 2);
    const f = F.focusInsight(g, '2026-12-01', '2026-12-10');
    expect(f.rated).toBe(1);
    expect(f.buckets).toEqual([]);
  });

  it('nothing rated', () => {
    const g = emptyGrowth();
    add(g, '2026-12-01', '07:00');
    expect(F.focusInsight(g, '2026-12-01', '2026-12-01')).toMatchObject({ rated: 0, avg: null, buckets: [], best: null });
  });
});

describe('normalize session focus', () => {
  it('keeps 1~5 integers and drops the rest, old sessions load fine', () => {
    const g = normalizeGrowth({
      sessions: {
        '2026-12-01': [
          { id: 'a', minutes: 30, at: '07:00', focus: 4 },
          { id: 'b', minutes: 30, focus: 7 },
          { id: 'c', minutes: 30, focus: 2.5 },
          { id: 'd', minutes: 30, focus: '3' },
          { id: 'e', minutes: 30 },
        ],
      },
    });
    const list = g.sessions['2026-12-01'];
    expect(list.map((s) => s.focus)).toEqual([4, undefined, undefined, 3, undefined]);
    expect('focus' in list[4]).toBe(false);
  });
});
