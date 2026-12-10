import { describe, it, expect } from 'vitest';
import * as DS from './distractions';
import { emptyGrowth, normalizeGrowth, distractionsOf, type Distraction, type GrowthData } from './model';

let n = 0;
function add(g: GrowthData, date: string, focus: number | null, distractions: Distraction[] = []) {
  (g.sessions[date] ||= []).push({ id: `s${n++}`, subjectId: null, minutes: 30, at: null, ...(focus != null ? { focus } : {}), ...(distractions.length ? { distractions } : {}) });
}

describe('distractionsOf', () => {
  it('keeps known values once, in a fixed order', () => {
    expect(distractionsOf(['noise', 'phone', 'phone', 'bad', 3])).toEqual(['phone', 'noise']);
    expect(distractionsOf('phone')).toEqual([]);
    expect(distractionsOf(undefined)).toEqual([]);
  });
});

describe('toggleDistraction', () => {
  it('adds and removes keeping the order', () => {
    expect(DS.toggleDistraction(undefined, 'noise')).toEqual(['noise']);
    expect(DS.toggleDistraction(['noise'], 'phone')).toEqual(['phone', 'noise']);
    expect(DS.toggleDistraction(['phone', 'noise'], 'phone')).toEqual(['noise']);
  });
});

describe('distractionInsight', () => {
  it('counts distractions in the range, most first', () => {
    const g = emptyGrowth();
    add(g, '2026-12-01', 3, ['phone', 'sleepy']);
    add(g, '2026-12-02', null, ['sleepy']);
    add(g, '2026-12-03', 4, ['noise', 'sleepy']);
    add(g, '2026-12-04', 5);
    add(g, '2026-10-01', 2, ['people']);
    const d = DS.distractionInsight(g, '2026-11-11', '2026-12-10');
    expect(d.tagged).toBe(3);
    expect(d.top.map((x) => [x.key, x.n])).toEqual([['sleepy', 3], ['phone', 1], ['noise', 1]]);
    expect(d.top[0].label).toBe('졸림');
    expect(d.phone).toBeNull();
  });

  it('compares focus with and without the phone when both have 3 or more', () => {
    const g = emptyGrowth();
    for (const v of [2, 3, 2]) add(g, '2026-12-01', v, ['phone']);
    for (const v of [4, 5]) add(g, '2026-12-02', v);
    add(g, '2026-12-02', null);
    expect(DS.distractionInsight(g, '2026-12-01', '2026-12-10').phone).toBeNull();
    add(g, '2026-12-03', 4, ['noise']);
    const d = DS.distractionInsight(g, '2026-12-01', '2026-12-10');
    expect(d.phone?.with.n).toBe(3);
    expect(d.phone?.with.avg).toBeCloseTo(7 / 3);
    expect(d.phone?.without.n).toBe(3);
    expect(d.phone?.without.avg).toBeCloseTo(13 / 3);
  });

  it('is empty without any tags', () => {
    const d = DS.distractionInsight(emptyGrowth(), '2026-12-01', '2026-12-10');
    expect(d).toEqual({ tagged: 0, top: [], phone: null });
  });

  it('distrText joins labels with commas', () => {
    expect(DS.distrText(['phone', 'thoughts'])).toBe('휴대폰, 잡생각');
    expect(DS.distrText(undefined)).toBe('');
  });
});

describe('normalizeGrowth distractions', () => {
  it('loads old sessions and cleans broken tags', () => {
    const g = normalizeGrowth({ sessions: { '2026-12-01': [
      { id: 'a', minutes: 30 },
      { id: 'b', minutes: 30, distractions: ['people', 'x', 'phone'] },
      { id: 'c', minutes: 30, distractions: [] },
      { id: 'd', minutes: 30, distractions: 'phone' },
    ] } });
    const list = g.sessions['2026-12-01'];
    expect(list[0].distractions).toBeUndefined();
    expect(list[1].distractions).toEqual(['phone', 'people']);
    expect(list[2].distractions).toBeUndefined();
    expect(list[3].distractions).toBeUndefined();
  });
});
