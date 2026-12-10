import { describe, it, expect } from 'vitest';
import * as M from './meals';
import { emptyHealth, normalizeHealth, normalizeMeals, hasContent } from './model';

describe('단백질 목표', () => {
  it('체중이 없으면 60g, 있으면 최근 체중 × 1.2를 반올림한다', () => {
    const h = emptyHealth();
    expect(M.proteinGoal(h, '2026-12-10')).toEqual({ goal: 60, auto: true, weight: null });
    h.weights['2026-12-01'] = 80;
    h.weights['2026-12-08'] = 72.4; // 86.88 → 87
    h.weights['2026-12-20'] = 100; // 기준일 뒤: 보지 않는다
    expect(M.proteinGoal(h, '2026-12-10')).toEqual({ goal: 87, auto: true, weight: 72.4 });
    expect(M.proteinGoal(h, '2026-12-05').goal).toBe(96);
  });

  it('직접 정한 목표가 있으면 그 값을 쓴다', () => {
    const h = emptyHealth();
    h.weights['2026-12-01'] = 80;
    h.profile.proteinGoal = 110;
    expect(M.proteinGoal(h, '2026-12-10')).toEqual({ goal: 110, auto: false, weight: null });
  });

  it('목표 입력을 검사한다: 비우면 자동, 10~400g', () => {
    expect(M.parseProteinGoal('')).toEqual({ goal: null });
    expect(M.parseProteinGoal(' 95.4 ')).toEqual({ goal: 95 });
    expect(M.parseProteinGoal('5')).toHaveProperty('error');
    expect(M.parseProteinGoal('401')).toHaveProperty('error');
    expect(M.parseProteinGoal('abc')).toHaveProperty('error');
  });
});

describe('끼니와 단백질 기록', () => {
  it('끼니를 켜고 끄며 순서는 아침, 점심, 저녁, 간식으로 맞춘다', () => {
    let d = M.toggleMeal(undefined, '저녁')!;
    d = M.toggleMeal(d, '아침')!;
    expect(d).toEqual({ meals: ['아침', '저녁'] });
    d = M.toggleMeal(d, '저녁')!;
    expect(d).toEqual({ meals: ['아침'] });
    expect(M.toggleMeal(d, '아침')).toBeNull();
    expect(M.toggleMeal({ protein: 30, meals: ['간식'] }, '간식')).toEqual({ protein: 30 });
  });

  it('단백질은 5g씩, 0~400g 안에서 움직이고 0g에서 더 빼면 지운다', () => {
    expect(M.stepProtein(undefined, -1)).toBeNull();
    expect(M.stepProtein(undefined, 1)).toEqual({ protein: 5 });
    expect(M.stepProtein({ protein: 83 }, 1)).toEqual({ protein: 85 });
    expect(M.stepProtein({ protein: 83 }, -1)).toEqual({ protein: 80 });
    expect(M.stepProtein({ protein: 5 }, -1)).toEqual({ protein: 0 });
    expect(M.stepProtein({ protein: 0 }, -1)).toBeNull();
    expect(M.stepProtein({ protein: 0, meals: ['점심'] }, -1)).toEqual({ meals: ['점심'] });
    expect(M.stepProtein({ protein: 400 }, 1)).toEqual({ protein: 400 });
    expect(M.stepProtein({ protein: 398 }, 1)).toEqual({ protein: 400 });
  });

  it('직접 입력은 0~400g, 비우면 단백질 기록만 지운다', () => {
    expect(M.parseProtein('')).toEqual({ protein: null });
    expect(M.parseProtein('72.6')).toEqual({ protein: 73 });
    expect(M.parseProtein('-1')).toHaveProperty('error');
    expect(M.parseProtein('401')).toHaveProperty('error');
    expect(M.setProtein({ meals: ['아침'] }, 50)).toEqual({ meals: ['아침'], protein: 50 });
    expect(M.setProtein({ meals: ['아침'], protein: 50 }, null)).toEqual({ meals: ['아침'] });
    expect(M.setProtein({ protein: 50 }, null)).toBeNull();
  });
});

describe('식사 통계', () => {
  it('최근 7일 단백질 평균은 적은 날만 센다', () => {
    const h = emptyHealth();
    h.meals['2026-12-03'] = { protein: 200 }; // 7일 밖
    h.meals['2026-12-04'] = { protein: 60 };
    h.meals['2026-12-08'] = { protein: 90 };
    h.meals['2026-12-09'] = { meals: ['점심'] };
    h.meals['2026-12-10'] = { protein: 0 };
    const r = M.proteinAvg(h, '2026-12-10');
    expect(r).toEqual({ avg: 50, n: 3, goal: 60, rate: 50 / 60 });
    expect(M.proteinAvg(emptyHealth(), '2026-12-10')).toEqual({ avg: null, n: 0, goal: 60, rate: null });
  });

  it('아침 거른 날은 끼니를 적은 날만 보고 센다 (최근 14일)', () => {
    const h = emptyHealth();
    h.meals['2026-11-26'] = { meals: ['점심'] }; // 14일 밖
    h.meals['2026-11-27'] = { meals: ['점심', '저녁'] };
    h.meals['2026-12-01'] = { meals: ['아침', '점심'] };
    h.meals['2026-12-05'] = { protein: 80 }; // 끼니 기록 없음: 세지 않음
    h.meals['2026-12-10'] = { meals: ['간식'] };
    expect(M.breakfastSkips(h, '2026-12-10')).toEqual({ skipped: 2, counted: 3 });
  });
});

describe('식사 데이터 불러오기', () => {
  it('예전 데이터에 없으면 빈 기록과 자동 목표로 채운다', () => {
    const h = normalizeHealth({ weights: { '2026-12-01': 70 }, profile: { waterGoal: 6 } });
    expect(h.meals).toEqual({});
    expect(h.profile.proteinGoal).toBeNull();
    expect(h.profile.waterGoal).toBe(6);
  });

  it('잘못된 값은 걸러 낸다', () => {
    expect(normalizeMeals({ meals: ['저녁', '야식', '아침', 3], protein: 512 })).toEqual({ meals: ['아침', '저녁'], protein: 400 });
    expect(normalizeMeals({ protein: -5 })).toBeNull();
    expect(normalizeMeals('x')).toBeNull();
    const h = normalizeHealth({
      meals: { '2026-12-01': { meals: ['점심'], protein: '45' }, 'bad-date': { protein: 10 }, '2026-12-02': {} },
      profile: { proteinGoal: 9999 },
    });
    expect(h.meals).toEqual({ '2026-12-01': { meals: ['점심'], protein: 45 } });
    expect(h.profile.proteinGoal).toBeNull();
    expect(normalizeHealth({ profile: { proteinGoal: 100 } }).profile.proteinGoal).toBe(100);
    expect(hasContent(h)).toBe(true);
  });
});
