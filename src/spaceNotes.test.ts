import { describe, it, expect } from 'vitest';
import { moneyNotes, healthNotes, growthNotes, addDay, BACKLOG_MIN } from './spaceNotes';
import { emptyHealth } from './health/model';
import { emptyGrowth, type Goal } from './growth/model';
import { newCard } from './growth/cards';
import type { Asset, Card } from './types';

const fmt = (n: number) => `${n}원`;

describe('addDay', () => {
  it('달과 해를 넘긴다', () => {
    expect(addDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDay('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('moneyNotes', () => {
  const dep: Asset = { id: 'a', type: 'savings', purpose: '저축', name: '정기예금', amount: 10_000_000, rate: 3, savKind: 'deposit', start: '2026-01-20', maturity: '2027-01-20' };
  const base = { assets: [dep], cards: [] as Card[], entries: [], ledger: {} };

  it('예적금 만기 7일 전과 전날', () => {
    const n = moneyNotes(base, '2026-12-10', fmt);
    expect(n.map((x) => x.at)).toEqual(['2027-01-13', '2027-01-19']);
    expect(n[0].body).toContain('1월 20일 만기');
  });

  it('7일 안이면 전날 것만, 지났으면 없음', () => {
    expect(moneyNotes(base, '2027-01-15', fmt).map((x) => x.key)).toEqual(['sav1_a_2027-01-20']);
    expect(moneyNotes(base, '2027-01-20', fmt)).toEqual([]);
  });

  it('카드 실적: 말일 3일 전, 못 채운 카드만', () => {
    const cards: Card[] = [
      { id: 'c', name: '신용', payDay: 15, perfGoal: 300_000 },
      { id: 'd', name: '채움', payDay: 15, perfGoal: 1000 },
    ];
    const ledger = { '2026-12-02': [{ id: '1', type: 'expense' as const, category: '외식', amount: 5000, cardId: 'd' }] };
    const n = moneyNotes({ ...base, assets: [], cards, ledger }, '2026-12-10', fmt);
    expect(n).toHaveLength(1);
    expect(n[0].at).toBe('2026-12-28');
    expect(n[0].body).toContain('300000원 남았어요');
    // 말일 3일 전이 지나면 이번 달은 더 적지 않는다
    expect(moneyNotes({ ...base, assets: [], cards, ledger }, '2026-12-29', fmt)).toEqual([]);
  });
});

describe('healthNotes', () => {
  it('병원 다음 방문 전날, 그 뒤 같은 병원에 갔으면 빼기', () => {
    const h = emptyHealth();
    h.visits = [
      { id: '1', date: '2026-12-01', name: '바른 정형외과', dept: '정형외과', next: '2026-12-15' },
      { id: '2', date: '2026-11-01', name: '맑은 치과', dept: '치과', next: '2026-12-20' },
      { id: '3', date: '2026-11-20', name: '맑은치과', dept: '치과' },
      { id: '4', date: '2026-12-05', name: '하늘 내과', dept: '내과', next: '2026-12-10' },
    ];
    const n = healthNotes(h, '2026-12-10');
    expect(n.map((x) => x.at)).toEqual(['2026-12-14']);
    expect(n[0].body).toBe('바른 정형외과에 다시 가는 날이에요');
  });

  it('오늘 덜 챙긴 영양제만 밤 9시에', () => {
    const h = emptyHealth();
    h.supplements = [
      { id: 's1', name: '비타민D', createdOn: null, archivedOn: null },
      { id: 's2', name: '유산균', createdOn: null, archivedOn: null },
      { id: 's3', name: '그만 먹는 약', createdOn: null, archivedOn: '2026-12-01' },
    ];
    h.suppLog = { '2026-12-10': ['s1'] };
    const n = healthNotes(h, '2026-12-10');
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ at: '2026-12-10', time: '21:00' });
    expect(n[0].body).toBe('유산균을 아직 체크하지 않았어요');
    h.suppLog['2026-12-10'].push('s2');
    expect(healthNotes(h, '2026-12-10')).toEqual([]);
  });
});

describe('growthNotes', () => {
  const goal = (over: Partial<Goal>): Goal => ({ id: 'g', kind: 'exam', name: '정보처리기사', subjectId: null, date: '2026-12-30', targetHours: null, createdOn: '2026-10-01', status: 'active', closedOn: null, steps: [], ...over });

  it('시험 7일 전과 전날, 끝난 목표는 빼기', () => {
    const g = emptyGrowth();
    g.goals = [goal({}), goal({ id: 'h', status: 'passed' }), goal({ id: 'i', kind: 'custom' })];
    expect(growthNotes(g, '2026-12-10').map((x) => x.at)).toEqual(['2026-12-23', '2026-12-29']);
    expect(growthNotes(g, '2026-12-25').map((x) => x.at)).toEqual(['2026-12-29']);
  });

  it('밀린 복습 카드가 기준을 넘을 때만', () => {
    const g = emptyGrowth();
    const mk = (i: number) => ({ ...newCard(`c${i}`, `앞${i}`, '', null, '2026-11-01'), due: '2026-12-01', reps: 2, interval: 5 });
    g.cards = Array.from({ length: BACKLOG_MIN }, (_, i) => mk(i));
    expect(growthNotes(g, '2026-12-10')).toEqual([]);
    g.cards.push(mk(99));
    const n = growthNotes(g, '2026-12-10');
    expect(n[0].title).toBe(`복습 카드 ${BACKLOG_MIN + 1}장이 밀렸어요`);
  });
});
