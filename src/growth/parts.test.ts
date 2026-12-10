import { describe, it, expect } from 'vitest';
import * as PT from './parts';
import * as S from './scores';
import { normalizeGrowth, PARTS_MAX, type Goal, type ScoreEntry, type ScorePart } from './model';

const goal = (p: Partial<Goal> = {}): Goal => ({
  id: 'g1', kind: 'exam', name: '9급 공무원', subjectId: null, date: '2027-04-05', targetHours: null,
  createdOn: '2026-09-01', status: 'active', closedOn: null, steps: [], passScore: 300, maxScore: 500, ...p,
});
const part = (name: string, score: number, max = 100): ScorePart => ({ name, score, max });
const entry = (date: string, parts?: ScorePart[], score?: number): ScoreEntry => ({
  id: date, date, score: score ?? (parts || []).reduce((a, p) => a + p.score, 0), ...(parts ? { parts } : {}),
});

describe('buildScore', () => {
  it('sums parts when the total is empty', () => {
    const r = PT.buildScore(null, null, [
      { name: ' 국어 ', score: 80, max: null },
      { name: '영어', score: 45.5, max: 50 },
      { name: '', score: null, max: null },
    ], 100);
    expect(r).toEqual({ ok: true, score: 125.5, max: 150, parts: [{ name: '국어', score: 80, max: 100 }, { name: '영어', score: 45.5, max: 50 }] });
  });

  it('keeps a typed total and falls back to the goal max', () => {
    expect(PT.buildScore(70, null, [{ name: '국어', score: 30, max: 40 }], 100)).toEqual({ ok: true, score: 70, max: null, parts: [{ name: '국어', score: 30, max: 40 }] });
    expect(PT.buildScore(70, null, [], 100)).toEqual({ ok: true, score: 70, max: null, parts: [] });
    expect(PT.buildScore(40, 50, [], 100)).toMatchObject({ ok: true, score: 40, max: 50 });
  });

  it('rejects bad rows', () => {
    const err = (total: number | null, rows: PT.PartInput[], max: number | null = null) => {
      const r = PT.buildScore(total, max, rows, 100);
      return 'error' in r ? r.error : null;
    };
    expect(err(null, [])).toBe('점수를 넣어 주세요');
    expect(err(120, [])).toBe('만점 100점보다 클 수 없어요');
    expect(err(null, [{ name: '국어', score: 101, max: null }])).toBe("'국어' 점수가 만점 100점보다 커요");
    expect(err(null, [{ name: '국어', score: 30, max: 25 }])).toContain('25점보다 커요');
    expect(err(null, [{ name: '', score: 30, max: null }])).toBe('과목 이름을 넣어 주세요');
    expect(err(null, [{ name: '국어', score: null, max: 100 }])).toBe("'국어' 점수를 넣어 주세요");
    expect(err(null, [{ name: '국어', score: 1, max: null }, { name: '국 어', score: 1, max: null }, { name: '국어 ', score: 1, max: null }])).toContain('두 번');
    expect(err(null, [{ name: '가'.repeat(21), score: 1, max: null }])).toContain('20자');
    expect(err(null, Array.from({ length: PARTS_MAX + 1 }, (_, i) => ({ name: `과목${i}`, score: 1, max: null })))).toContain(`${PARTS_MAX}개까지`);
  });
});

describe('partsInsight', () => {
  it('returns null without parts', () => {
    expect(PT.partsInsight(goal())).toBeNull();
    expect(PT.partsInsight(goal({ scores: [entry('2026-11-01', undefined, 300)] }))).toBeNull();
  });

  it('shows the latest entry with parts, change vs the previous one, the weak subject and cut risk', () => {
    const x = goal({
      cutPct: 40,
      scores: [
        entry('2026-10-01', [part('국어', 70), part('영어', 40), part('한국사', 80)]),
        entry('2026-10-15', [part('국어', 75), part('English', 50), part('한국사', 90)]),
        entry('2026-11-01', [part('국어', 80), part('영어', 35), part('행정법', 45, 50)]),
        entry('2026-11-10', undefined, 310),
      ],
    });
    const pi = PT.partsInsight(x)!;
    expect(pi.entry.date).toBe('2026-11-01');
    expect(pi.prev!.date).toBe('2026-10-15');
    expect(pi.rows.map((r) => [r.name, Math.round(r.pct), r.change, r.risk])).toEqual([
      ['국어', 80, 5, false],
      ['영어', 35, null, true], // 지난번엔 English라 이름이 달라 비교하지 않는다
      ['행정법', 90, null, false],
    ]);
    // 영어: 40, 35 → 평균 37.5%, English 50%는 다른 과목
    expect(pi.weak).toEqual({ name: '영어', avg: 37.5, n: 2 });
  });

  it('compares in %p when the subject max changed and matches names loosely', () => {
    const x = goal({ scores: [entry('2026-10-01', [part('Math', 30, 50), part('국어', 50)]), entry('2026-10-08', [part('math ', 60), part('국어', 50)])] });
    const pi = PT.partsInsight(x)!;
    expect(pi.rows[0].changeUnit).toBe('pctp');
    expect(pi.rows[0].change).toBeCloseTo(0);
    expect(pi.rows[1]).toMatchObject({ change: 0, changeUnit: 'pt', risk: false });
  });

  it('needs two subjects to name a weak one', () => {
    expect(PT.partsInsight(goal({ scores: [entry('2026-10-01', [part('국어', 30)])] }))!.weak).toBeNull();
  });

  it('prefills the last subject names', () => {
    const x = goal({ scores: [entry('2026-10-01', [part('국어', 30), part('영어', 20, 50)]), entry('2026-10-08', undefined, 50)] });
    expect(PT.lastPartNames(x)).toEqual([{ name: '국어', max: 100 }, { name: '영어', max: 50 }]);
    expect(PT.lastPartNames(goal())).toEqual([]);
  });

  it('leaves trend and pass probability working on totals', () => {
    const x = goal({
      date: '2026-12-31', maxScore: undefined, passScore: 60,
      scores: [entry('2026-10-01', [part('A', 20, 50), part('B', 20, 50)]), entry('2026-10-15', undefined, 46), entry('2026-10-29', [part('A', 25, 50), part('B', 26, 50)]), entry('2026-11-12', undefined, 57)],
    });
    const t = S.scoreTrend(x, '2026-12-31')!;
    expect(t.n).toBe(4);
    expect(t.perDay).toBeGreaterThan(0.3);
    expect(S.passProbability(x, t)).not.toBeNull();
  });
});

describe('normalize parts and cut', () => {
  it('loads old data and drops broken parts', () => {
    const g = normalizeGrowth({
      goals: [
        { id: 'a', name: '옛 목표', kind: 'exam', scores: [{ id: 's', date: '2026-11-01', score: 50 }] },
        {
          id: 'b', name: '새 목표', kind: 'exam', cutPct: '40',
          scores: [{
            id: 's', date: '2026-11-01', score: 120,
            parts: [
              { name: ' 국어  문법 ', score: 40, max: 50 },
              { name: '', score: 1, max: 10 },
              { name: '영어', score: 60, max: 50 },
              { name: '수학', score: -1, max: 50 },
              { name: '과학', score: 10, max: 0 },
              { name: '국어 문법', score: 1, max: 50 },
              { name: 'x'.repeat(30), score: 1, max: 5 },
              'bad',
            ],
          }, { id: 't', date: '2026-11-02', score: 5, parts: 'nope' }],
        },
        { id: 'c', name: '과락 이상', kind: 'exam', cutPct: 150 },
      ],
    });
    const [a, b, c] = g.goals;
    expect(a.scores![0]).toEqual({ id: 's', date: '2026-11-01', score: 50 });
    expect(a).not.toHaveProperty('cutPct');
    expect(b.cutPct).toBe(40);
    expect(b.scores![0].parts).toEqual([{ name: '국어 문법', score: 40, max: 50 }, { name: 'x'.repeat(20), score: 1, max: 5 }]);
    expect(b.scores![1]).not.toHaveProperty('parts');
    expect(c).not.toHaveProperty('cutPct');
    const many = normalizeGrowth({ goals: [{ id: 'm', name: 'm', kind: 'exam', scores: [{ id: 's', date: '2026-11-01', score: 1, parts: Array.from({ length: 20 }, (_, i) => ({ name: `p${i}`, score: 1, max: 2 })) }] }] });
    expect(many.goals[0].scores![0].parts).toHaveLength(PARTS_MAX);
  });
});
