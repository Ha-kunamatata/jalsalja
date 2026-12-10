import { describe, it, expect } from 'vitest';
import * as W from './wellness';
import * as D from './date';
import { emptyHealth, normalizeHealth, hasContent, cleanTime } from './model';

describe('수면 시각', () => {
  it('자정을 넘겨도 잔 시간을 0.5시간 단위로 계산한다', () => {
    expect(W.sleepHoursFromTimes('23:30', '07:00')).toBe(7.5);
    expect(W.sleepHoursFromTimes('01:10', '07:00')).toBe(6); // 5시간 50분 → 6
    expect(W.sleepHoursFromTimes('22:00', '06:10')).toBe(8); // 8시간 10분 → 8
    expect(W.sleepHoursFromTimes('13:00', '14:30')).toBe(1.5);
    expect(W.sleepHoursFromTimes('07:00', '07:00')).toBeNull();
    expect(W.sleepHoursFromTimes('07:00', '07:10')).toBeNull();
  });

  it('시각 평균은 자정을 감싼다 (23:30과 00:30 → 00:00)', () => {
    const st = W.clockStats([W.timeToMin('23:30'), W.timeToMin('00:30')])!;
    expect(W.minToTime(st.mean)).toBe('00:00');
    expect(st.spread).toBe(30);
    const st2 = W.clockStats([W.timeToMin('22:50'), W.timeToMin('23:10')])!;
    expect(W.minToTime(st2.mean)).toBe('23:00');
    expect(st2.spread).toBe(10);
    expect(W.clockStats([])).toBeNull();
  });

  it('circDiff는 가까운 쪽 차이를 준다', () => {
    expect(W.circDiff(W.timeToMin('00:30'), W.timeToMin('23:30'))).toBe(60);
    expect(W.circDiff(W.timeToMin('23:30'), W.timeToMin('00:30'))).toBe(-60);
    expect(W.circDiff(600, 540)).toBe(60);
  });

  it('최근 7일 잠든 시각만 보고, 3일 미만이면 말하지 않는다', () => {
    const h = emptyHealth();
    h.sleepDetail['2026-12-01'] = { bed: '23:00' };
    h.sleepDetail['2026-12-02'] = { bed: '01:00' };
    expect(W.bedtimeStats(h, '2026-12-10')).toBeNull();
    h.sleepDetail['2026-12-03'] = { bed: '00:00' };
    h.sleepDetail['2026-12-04'] = { wake: '07:00' }; // 잠든 시각 없음: 세지 않음
    const s = W.bedtimeStats(h, '2026-12-10')!;
    expect(s.n).toBe(3);
    expect(s.mean).toBe('00:00');
    expect(s.spread).toBe(49); // √((60²+60²+0)/3)
    expect(W.bedtimeText(s)).toEqual({ text: '잠드는 시간이 들쭉날쭉해요: 평균 00:00, ±49분', warn: true });
    // 8일째부터는 오래된 날이 빠진다
    for (let i = 5; i <= 12; i++) h.sleepDetail[`2026-12-${String(i).padStart(2, '0')}`] = { bed: '23:30' };
    const s2 = W.bedtimeStats(h, '2026-12-12')!;
    expect(s2).toMatchObject({ n: 7, mean: '23:30', spread: 0, from: '2026-12-06', to: '2026-12-12' });
    expect(W.bedtimeText(s2).warn).toBe(false);
    // 기준일 뒤 기록은 보지 않는다
    expect(W.bedtimeStats(h, '2026-12-03')!.n).toBe(3);
  });
});

describe('영양제와 약', () => {
  it('먹는 때 순서로 보여 주고, 지운 항목은 지운 날부터 빠진다', () => {
    const h = emptyHealth();
    h.supplements = [
      { id: 'a', name: '오메가3', time: '저녁', createdOn: '2026-12-01', archivedOn: null },
      { id: 'b', name: '유산균', time: '아침', createdOn: '2026-12-01', archivedOn: null },
      { id: 'c', name: '비타민D', createdOn: '2026-12-01', archivedOn: null },
      { id: 'd', name: '철분', time: '점심', createdOn: '2026-12-01', archivedOn: '2026-12-05' },
    ];
    expect(W.suppFor(h, '2026-12-04').map((s) => s.id)).toEqual(['b', 'd', 'a', 'c']);
    expect(W.suppFor(h, '2026-12-05').map((s) => s.id)).toEqual(['b', 'a', 'c']);
    expect(W.suppFor(h, '2026-11-30')).toEqual([]);
  });

  it('7일 달성률은 그날 챙길 항목만 센다 (지운 항목의 지난 기록 포함)', () => {
    const h = emptyHealth();
    h.supplements = [
      { id: 'a', name: 'A', createdOn: '2026-12-01', archivedOn: null },
      { id: 'b', name: 'B', createdOn: '2026-12-01', archivedOn: '2026-12-06' },
    ];
    h.suppLog['2026-12-04'] = ['a', 'b'];
    h.suppLog['2026-12-05'] = ['b'];
    h.suppLog['2026-12-07'] = ['a'];
    // 12/04~12/10: a는 7일, b는 12/04, 12/05 이틀 → 9번 중 4번
    expect(W.suppRate(h, '2026-12-10')).toEqual({ taken: 4, due: 9, rate: 4 / 9 });
    expect(W.suppRate(emptyHealth(), '2026-12-10').rate).toBeNull();
  });
});

describe('유산소', () => {
  it('페이스와 속도', () => {
    expect(W.cardioRate({ type: '달리기', min: 30, km: 5 })).toBe('km당 6분');
    expect(W.cardioRate({ type: '걷기', min: 50, km: 4 })).toBe('km당 12분 30초');
    expect(W.cardioRate({ type: '자전거', min: 40, km: 12 })).toBe('시속 18.0km');
    expect(W.cardioRate({ type: '수영', min: 40, km: 1.5 })).toBeNull();
    expect(W.cardioRate({ type: '달리기', min: 30 })).toBeNull();
    expect(W.fmtPace(5.999)).toBe('6분');
  });

  it('입력을 검사한다 (1~600분, 0~300km)', () => {
    expect(W.makeCardio({ type: '달리기', min: '30', km: '5' }, 'x')).toEqual({ entry: { id: 'x', type: '달리기', min: 30, km: 5 } });
    expect(W.makeCardio({ type: '수영', min: '45', km: '' }, 'x')).toEqual({ entry: { id: 'x', type: '수영', min: 45 } });
    expect(W.makeCardio({ type: '걷기', min: '20', km: '0' }, 'x')).toEqual({ entry: { id: 'x', type: '걷기', min: 20 } });
    expect('error' in W.makeCardio({ type: '요가', min: '30' })).toBe(true);
    expect('error' in W.makeCardio({ type: '걷기', min: '' })).toBe(true);
    expect('error' in W.makeCardio({ type: '걷기', min: '0' })).toBe(true);
    expect('error' in W.makeCardio({ type: '걷기', min: '601' })).toBe(true);
    expect('error' in W.makeCardio({ type: '걷기', min: '12.5' })).toBe(true);
    expect('error' in W.makeCardio({ type: '걷기', min: '30', km: '-1' })).toBe(true);
    expect('error' in W.makeCardio({ type: '걷기', min: '30', km: '301' })).toBe(true);
    expect(W.makeCardio({ type: '자전거', min: '600', km: '300' })).toHaveProperty('entry');
  });

  it('월~일 주 합계', () => {
    const h = emptyHealth();
    h.cardio['2026-12-06'] = [{ id: '0', type: '걷기', min: 99, km: 9 }]; // 지난주 일요일
    h.cardio['2026-12-07'] = [{ id: '1', type: '달리기', min: 30, km: 5 }]; // 월
    h.cardio['2026-12-09'] = [{ id: '2', type: '수영', min: 40 }, { id: '3', type: '자전거', min: 60, km: 20.35 }];
    h.cardio['2026-12-13'] = [{ id: '4', type: '등산', min: 120, km: 6.1 }]; // 일
    h.cardio['2026-12-14'] = [{ id: '5', type: '걷기', min: 10 }]; // 다음 주 월
    expect(W.weekCardio(h, '2026-12-10')).toEqual({ start: '2026-12-07', end: '2026-12-13', min: 250, km: 31.45, count: 4 });
    expect(W.weekCardio(h, '2026-12-13').start).toBe('2026-12-07');
    expect(W.fmtMin(250)).toBe('4시간 10분');
  });
});

describe('음주, 카페인과 수면', () => {
  const t = '2026-12-10';
  function withDays(n: number, f: (i: number) => { caffeine?: number; alcohol?: number; sleep?: number }) {
    const h = emptyHealth();
    for (let i = 0; i < n; i++) {
      const d = D.add(t, -i);
      const x = f(i);
      // 그날 마신 것은 다음 날 아침에 적는 그날 밤 수면과 짝이 된다
      if (x.sleep != null) h.sleep[D.add(d, 1)] = x.sleep;
      const c: Record<string, number> = {};
      if (x.caffeine != null) c.caffeine = x.caffeine;
      if (x.alcohol != null) c.alcohol = x.alcohol;
      if (Object.keys(c).length) h.condition[d] = c;
    }
    return h;
  }

  it('그날 밤 수면과 짝지은 기록이 7일 미만이면 말하지 않는다', () => {
    const h = withDays(6, (i) => ({ caffeine: i % 2 ? 2 : 0, sleep: i % 2 ? 6 : 8 }));
    expect(W.drinkSleepInsight(h, t)).toBeNull();
    // 카페인만 있고 수면이 없는 날은 짝이 아니다
    const h2 = withDays(10, (i) => ({ caffeine: i % 2 ? 2 : 0, sleep: i < 6 ? 7 : undefined }));
    expect(W.drinkSleepInsight(h2, t)).toBeNull();
  });

  it('마신 날과 안 마신 날 평균 수면을 비교한다', () => {
    const h = withDays(8, (i) => ({ caffeine: i % 2 ? 2 : 0, sleep: i % 2 ? 6 : 7.5 }));
    const r = W.drinkSleepInsight(h, t)!;
    expect(r.n).toBe(8);
    expect(r.tone).toBe('warn');
    expect(r.text).toBe('카페인을 마신 날 밤엔 평균 6시간, 안 마신 날 밤엔 7시간 30분 잤어요 (8일 기록)');
  });

  it('차이가 작으면 비슷하다고 하고, 한쪽만 있으면 말하지 않는다', () => {
    const same = withDays(8, (i) => ({ alcohol: i % 2 ? 1 : 0, sleep: 7 }));
    expect(W.drinkSleepInsight(same, t)!.text).toBe('술을 마신 날과 안 마신 날 밤 수면 시간이 비슷해요 (8일 기록)');
    const oneSide = withDays(9, () => ({ caffeine: 1, sleep: 7 }));
    expect(W.drinkSleepInsight(oneSide, t)).toBeNull();
  });
});

describe('예전 데이터 불러오기', () => {
  it('새 항목이 없는 데이터도 빈 값으로 맞춘다', () => {
    const h = normalizeHealth({ version: 2, weights: { '2026-12-01': 70 }, sleep: { '2026-12-01': 7 } });
    expect(h.sleepDetail).toEqual({});
    expect(h.supplements).toEqual([]);
    expect(h.suppLog).toEqual({});
    expect(h.cardio).toEqual({});
    expect(h.condition).toEqual({});
    expect(h.sleep['2026-12-01']).toBe(7);
  });

  it('잘못된 값은 버리고 쓸 수 있는 값만 남긴다', () => {
    const h = normalizeHealth({
      sleepDetail: { '2026-12-01': { bed: '7:05', wake: '25:00', quality: 6 }, '2026-12-02': { quality: 4 }, '2026-12-03': { bed: 'x' }, bad: { bed: '23:00' } },
      supplements: [{ id: 's1', name: '  오메가3  ', time: '저녁', createdOn: '2026-12-01', archivedOn: null }, { id: 's1', name: '유산균', time: '새벽' }, { name: '' }],
      suppLog: { '2026-12-01': ['s1', 's1', 3], '2026-12-02': [] },
      cardio: { '2026-12-01': [{ id: 'c', type: '달리기', min: 30, km: 5 }, { type: '달리기', min: 0 }, { type: '요가', min: 30 }, { type: '걷기', min: 20, km: 400 }] },
      condition: { '2026-12-01': { alcohol: 2.4, caffeine: -1, pain: ['허리', '발', '목'] }, '2026-12-02': {} },
    });
    expect(h.sleepDetail).toEqual({ '2026-12-01': { bed: '07:05' }, '2026-12-02': { quality: 4 } });
    expect(h.supplements).toHaveLength(2);
    expect(h.supplements[0]).toEqual({ id: 's1', name: '오메가3', time: '저녁', createdOn: '2026-12-01', archivedOn: null });
    expect(h.supplements[1].id).not.toBe('s1');
    expect(h.supplements[1].time).toBeUndefined();
    expect(h.suppLog).toEqual({ '2026-12-01': ['s1'] });
    expect(h.cardio['2026-12-01']).toEqual([{ id: 'c', type: '달리기', min: 30, km: 5 }, expect.objectContaining({ type: '걷기', min: 20 })]);
    expect(h.cardio['2026-12-01'][1].km).toBeUndefined();
    expect(h.condition).toEqual({ '2026-12-01': { alcohol: 2, pain: ['목', '허리'] } });
    expect(hasContent(normalizeHealth({ cardio: h.cardio }))).toBe(true);
  });

  it('cleanTime', () => {
    expect(cleanTime('7:05')).toBe('07:05');
    expect(cleanTime('23:59')).toBe('23:59');
    expect(cleanTime('24:00')).toBeNull();
    expect(cleanTime('12:60')).toBeNull();
    expect(cleanTime(null)).toBeNull();
  });
});
