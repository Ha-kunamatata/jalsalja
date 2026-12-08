import { describe, it, expect } from 'vitest';
import { profileStats, cleanProfile, workoutDays } from './profileStats';
import { emptyGrowth } from './growth/model';
import { emptyHealth } from './health/model';

const today = '2026-12-08';

describe('profileStats', () => {
  it('비어 있으면 아무것도 없다', () => {
    const s = profileStats({ today, growth: emptyGrowth(), health: emptyHealth(), ledger: {}, goals: [], noSpendDays: [] });
    expect(s).toEqual({ since: null, days: 0, growth: [], money: [], health: [] });
  });

  it('세 공간의 오래 쌓인 기록을 모은다', () => {
    const g = emptyGrowth();
    g.sessions = { '2026-12-06': [{ id: 'a', subjectId: null, minutes: 90 }], '2026-12-07': [{ id: 'b', subjectId: null, minutes: 30 }] };
    const h = emptyHealth();
    h.weights = { '2026-11-01': 70, '2026-12-01': 68.5 };
    h.lifts = { '2026-12-02': [{ move: '스쿼트', kg: 60, reps: 5 } as never] };
    h.logs = { '2026-12-03': { e1: { done: true } }, '2026-12-04': { e1: { done: false } } };
    const s = profileStats({
      today, growth: g, health: h,
      ledger: { '2026-11-20': [{ id: 'x', type: 'expense', category: '식비', amount: 1 } as never], '2026-12-30': [{ id: 'y' } as never] },
      goals: [{ id: 'g', name: '여행', targetAmount: 100, savedAmount: 100 }, { id: 'h', name: '차', targetAmount: 100, savedAmount: 10 }],
      noSpendDays: ['2026-12-01', '2027-01-01'],
    });
    expect(s.since).toBe('2026-11-01');
    expect(s.days).toBe(38);
    expect(s.growth).toEqual([{ label: '누적 공부', value: '2시간' }, { label: '최고 연속', value: '2일' }]);
    expect(s.money).toEqual([{ label: '가계부 쓴 날', value: '1일' }, { label: '이룬 저축 목표', value: '1개' }, { label: '무지출 날', value: '1일' }]);
    expect(s.health).toEqual([{ label: '운동한 날', value: '2일' }, { label: '체중 변화', value: '−1.5kg' }, { label: '체중 기록', value: '2번' }]);
  });

  it('운동한 날은 근력 세트나 체크한 날', () => {
    const h = emptyHealth();
    h.lifts = { '2026-12-02': [], '2026-12-05': [{} as never] };
    h.logs = { '2026-12-02': { a: { done: true } } };
    expect(workoutDays(h)).toEqual(['2026-12-02', '2026-12-05']);
  });
});

describe('cleanProfile', () => {
  it('길이와 태그를 정리한다', () => {
    expect(cleanProfile({ nick: '  하영  ', bio: '매일  조금씩', tags: '#개발, 독서,,개발, 러닝' }))
      .toEqual({ nick: '하영', bio: '매일 조금씩', tags: ['개발', '독서', '러닝'] });
    expect(cleanProfile({ tags: ['a', 'b', 'c', 'd', 'e', 'f'] }).tags).toHaveLength(5);
  });
});
