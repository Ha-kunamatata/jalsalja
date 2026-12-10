import { describe, it, expect } from 'vitest';
import * as SY from './syllabus';
import { normalizeGrowth, CHAPTER_MAX, type Chapter } from './model';

const ch = (id: string, rounds: number, hard = false): Chapter => ({ id, name: `단원 ${id}`, rounds, ...(hard ? { hard: true as const } : {}) });

describe('parseChapterLines', () => {
  it('splits lines, strips bullets, drops blanks and duplicates', () => {
    const r = SY.parseChapterLines('- 1장 요구사항\n\n* 2장 데이터\n• 3장 통합 구현\n2장 데이터\n  기존 단원  ', ['기존 단원']);
    expect(r.names).toEqual(['1장 요구사항', '2장 데이터', '3장 통합 구현']);
    expect(r.dup).toBe(2);
    expect(r.over).toBe(0);
  });

  it('cuts names at 40 chars and stops at the room left', () => {
    const long = '가'.repeat(50);
    expect(SY.parseChapterLines(long).names[0]).toHaveLength(40);
    const r = SY.parseChapterLines('a\nb\nc\nd', [], 2);
    expect(r.names).toEqual(['a', 'b']);
    expect(r.over).toBe(2);
    expect(SY.parseChapterLines('a', [], -1).names).toEqual([]);
  });

  it('handles windows line breaks', () => {
    expect(SY.parseChapterLines('a\r\nb\r\n').names).toEqual(['a', 'b']);
  });
});

describe('bump', () => {
  it('keeps rounds within 0~9', () => {
    expect(SY.bump(ch('a', 0), -1).rounds).toBe(0);
    expect(SY.bump(ch('a', 0), 1).rounds).toBe(1);
    expect(SY.bump(ch('a', 9), 1).rounds).toBe(9);
    expect(SY.clampRounds(NaN)).toBe(0);
  });
});

describe('coverage', () => {
  it('counts chapters seen at least once and the average', () => {
    const c = SY.coverage([ch('a', 0), ch('b', 1), ch('c', 3, true), ch('d', 2)]);
    expect(c.total).toBe(4);
    expect(c.covered).toBe(3);
    expect(c.ratio).toBe(0.75);
    expect(c.avg).toBe(1.5);
    expect(c.min).toBe(0);
    expect(c.hard).toBe(1);
  });

  it('is empty without chapters', () => {
    expect(SY.coverage([])).toEqual({ total: 0, covered: 0, ratio: 0, avg: 0, min: 0, hard: 0 });
  });
});

describe('nextChapter', () => {
  it('picks the fewest rounds, difficult first, then list order', () => {
    expect(SY.nextChapter([ch('a', 2), ch('b', 1), ch('c', 1)])?.id).toBe('b');
    expect(SY.nextChapter([ch('a', 2), ch('b', 1), ch('c', 1, true)])?.id).toBe('c');
    expect(SY.nextChapter([ch('a', 1, true), ch('b', 1, true)])?.id).toBe('a');
    expect(SY.nextChapter([ch('a', 3), ch('b', 0)])?.id).toBe('b');
  });

  it('returns null when everything is at 9 or empty', () => {
    expect(SY.nextChapter([ch('a', 9)])).toBeNull();
    expect(SY.nextChapter([])).toBeNull();
  });
});

describe('roundPlan', () => {
  const list = [ch('a', 1), ch('b', 1), ch('c', 2), ch('d', 1), ch('e', 1), ch('f', 1)];
  it('spreads chapters below the next round over the days left', () => {
    // 1회독인 단원 5개를 3일에: 하루 2단원
    expect(SY.roundPlan(list, '2026-12-13', '2026-12-10')).toEqual({ kind: 'plan', days: 3, perDay: 2, level: 2, left: 5 });
    expect(SY.roundPlan(list, '2026-12-30', '2026-12-10')).toMatchObject({ perDay: 1, days: 20 });
  });

  it('counts unseen chapters for the first round', () => {
    expect(SY.roundPlan([ch('a', 0), ch('b', 0), ch('c', 1)], '2026-12-11', '2026-12-10')).toEqual({ kind: 'plan', days: 1, perDay: 2, level: 1, left: 2 });
  });

  it('handles exam day, past exams, all done and no chapters', () => {
    expect(SY.roundPlan(list, '2026-12-10', '2026-12-10')).toEqual({ kind: 'today' });
    expect(SY.roundPlan(list, '2026-12-01', '2026-12-10')).toEqual({ kind: 'past' });
    expect(SY.roundPlan([ch('a', 9)], '2026-12-20', '2026-12-10')).toEqual({ kind: 'max' });
    expect(SY.roundPlan([], '2026-12-20', '2026-12-10')).toBeNull();
  });
});

describe('normalizeGrowth chapters', () => {
  const goal = (chapters: unknown) => ({ id: 'g1', kind: 'exam', name: '시험', date: '2026-12-31', status: 'active', steps: [], chapters });

  it('loads old goals without chapters', () => {
    const g = normalizeGrowth({ goals: [{ id: 'g1', kind: 'exam', name: '시험', status: 'active', steps: [] }] });
    expect(g.goals[0].chapters).toBeUndefined();
  });

  it('cleans broken chapters', () => {
    const g = normalizeGrowth({
      goals: [goal([
        { id: 'a', name: '  1장  ', rounds: 3, hard: true },
        { id: 'b', name: '2장', rounds: 15 },
        { id: 'c', name: '3장', rounds: -2, hard: 'yes' },
        { id: 'd', name: '' },
        { name: '이름만' },
        { id: 'a', name: '겹친 id' },
        { id: 'e', name: 'x'.repeat(60), rounds: '2' },
        'junk',
      ])],
    });
    expect(g.goals[0].chapters).toEqual([
      { id: 'a', name: '1장', rounds: 3, hard: true },
      { id: 'b', name: '2장', rounds: 9 },
      { id: 'c', name: '3장', rounds: 0 },
      { id: 'e', name: 'x'.repeat(40), rounds: 2 },
    ]);
  });

  it('keeps at most 200 chapters', () => {
    const many = Array.from({ length: 250 }, (_, i) => ({ id: `c${i}`, name: `${i}`, rounds: 0 }));
    expect(normalizeGrowth({ goals: [goal(many)] }).goals[0].chapters).toHaveLength(CHAPTER_MAX);
  });

  it('drops an empty list', () => {
    expect(normalizeGrowth({ goals: [goal([])] }).goals[0].chapters).toBeUndefined();
    expect(normalizeGrowth({ goals: [goal('nope')] }).goals[0].chapters).toBeUndefined();
  });
});
