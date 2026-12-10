import { describe, it, expect } from 'vitest';
import * as C from './checkups';
import { emptyHealth, normalizeHealth, normalizeCheckup, hasContent } from './model';

describe('건강검진 판정', () => {
  it('공복혈당: 100 미만 정상, 100~125 경계, 126 이상 주의', () => {
    expect(C.classify('glucose', 99).label).toBe('정상');
    expect(C.classify('glucose', 100).label).toBe('경계');
    expect(C.classify('glucose', 125).label).toBe('경계');
    expect(C.classify('glucose', 126)).toEqual({ level: 2, label: '주의' });
    expect(C.levelNote('glucose', 1)).toBe('공복혈당장애 구간이에요');
  });

  it('콜레스테롤과 중성지방', () => {
    expect(C.classify('tchol', 199).level).toBe(0);
    expect(C.classify('tchol', 200).level).toBe(1);
    expect(C.classify('tchol', 239).level).toBe(1);
    expect(C.classify('tchol', 240).level).toBe(2);
    expect(C.classify('ldl', 129).level).toBe(0);
    expect(C.classify('ldl', 130).level).toBe(1);
    expect(C.classify('ldl', 160).level).toBe(2);
    expect(C.classify('tg', 149).level).toBe(0);
    expect(C.classify('tg', 150).level).toBe(1);
    expect(C.classify('tg', 200).level).toBe(2);
  });

  it('HDL은 낮을수록 나쁘다', () => {
    expect(C.classify('hdl', 60).level).toBe(0);
    expect(C.classify('hdl', 59).level).toBe(1);
    expect(C.classify('hdl', 40).level).toBe(1);
    expect(C.classify('hdl', 39).level).toBe(2);
  });

  it('간 수치: 40 이하 정상, 41~80 경계, 80 초과 주의', () => {
    for (const k of ['ast', 'alt'] as const) {
      expect(C.classify(k, 40).level).toBe(0);
      expect(C.classify(k, 41).level).toBe(1);
      expect(C.classify(k, 80).level).toBe(1);
      expect(C.classify(k, 81).level).toBe(2);
    }
    expect(C.refText('ast')).toBe('40 이하');
    expect(C.refText('glucose')).toBe('100 미만');
    expect(C.refText('hdl')).toBe('60 이상');
  });

  it('헤모글로빈은 12~16.5 밖이면 경계까지만', () => {
    expect(C.classify('hb', 12).level).toBe(0);
    expect(C.classify('hb', 16.5).level).toBe(0);
    expect(C.classify('hb', 11.9)).toEqual({ level: 1, label: '경계' });
    expect(C.classify('hb', 18).level).toBe(1);
    expect(C.classify('hb', 5).level).toBe(1);
  });
});

describe('건강검진 입력', () => {
  it('값을 범위와 자릿수에 맞춘다', () => {
    expect(C.makeCheckup({ glucose: '95', hdl: ' 58 ', hb: '14.25', tg: '' })).toEqual({ checkup: { glucose: 95, hdl: 58, hb: 14.3 } });
    expect(C.makeCheckup({ tg: '1,200' })).toEqual({ checkup: { tg: 1200 } });
  });

  it('범위를 벗어나거나 비면 에러', () => {
    expect(C.makeCheckup({})).toEqual({ error: '검사 결과를 하나 이상 넣어 주세요' });
    expect(C.makeCheckup({ glucose: '5' })).toEqual({ error: '공복혈당 값은 30~600 사이로 넣어 주세요' });
    expect(C.makeCheckup({ hb: '40' })).toHaveProperty('error');
    expect(C.makeCheckup({ ast: 'abc' })).toHaveProperty('error');
  });

  it('검진 날짜', () => {
    expect(C.checkDate('2026-10-02', '2026-12-10')).toEqual({ date: '2026-10-02' });
    expect(C.checkDate('2026-12-11', '2026-12-10')).toHaveProperty('error');
    expect(C.checkDate('2026-02-30', '2026-12-10')).toHaveProperty('error');
    expect(C.checkDate('1999-12-31', '2026-12-10')).toHaveProperty('error');
    expect(C.checkDate('', '2026-12-10')).toHaveProperty('error');
  });
});

describe('지난 검진과 비교', () => {
  const h = emptyHealth();
  h.checkups = {
    '2024-10-01': { glucose: 110, hdl: 45, hb: 14.8 },
    '2025-10-01': { glucose: 104, tchol: 210 },
    '2026-10-01': { glucose: 97, hdl: 52, tchol: 210, hb: 15.1 },
  };

  it('그 항목을 잰 가장 최근 검진을 찾는다', () => {
    expect(C.prevValue(h, 'glucose', '2026-10-01')).toEqual({ date: '2025-10-01', value: 104 });
    expect(C.prevValue(h, 'hdl', '2026-10-01')).toEqual({ date: '2024-10-01', value: 45 });
    expect(C.prevValue(h, 'ldl', '2026-10-01')).toBeNull();
    expect(C.prevValue(h, 'glucose', '2024-10-01')).toBeNull();
  });

  it('변화량과 좋아졌는지', () => {
    expect(C.changeOf('glucose', 97, 104)).toEqual({ diff: -7, text: '↓ 7', better: true });
    expect(C.changeOf('hdl', 52, 45)).toEqual({ diff: 7, text: '↑ 7', better: true });
    expect(C.changeOf('tchol', 220, 210)).toEqual({ diff: 10, text: '↑ 10', better: false });
    expect(C.changeOf('tchol', 210, 210)).toEqual({ diff: 0, text: '변화 없음', better: null });
    expect(C.changeOf('hb', 15.1, 14.8)).toEqual({ diff: 0.3, text: '↑ 0.3', better: null });
  });
});

describe('다음 검진', () => {
  it('마지막 검진에서 1년 뒤', () => {
    const h = emptyHealth();
    expect(C.nextCheckup(h, '2026-12-10')).toBeNull();
    h.checkups = { '2026-10-02': { glucose: 90 }, '2025-03-01': { glucose: 95 } };
    const n = C.nextCheckup(h, '2026-12-10')!;
    expect(n).toEqual({ last: '2026-10-02', due: '2027-10-02', days: 296 });
    expect(C.nextCheckupText(n)).toEqual({ text: '다음 검진까지 296일', overdue: false });
  });

  it('1년이 지나면 지났다고 말한다', () => {
    const h = emptyHealth();
    h.checkups = { '2025-12-01': { glucose: 90 } };
    const n = C.nextCheckup(h, '2026-12-10')!;
    expect(n.days).toBe(-9);
    expect(C.nextCheckupText(n)).toEqual({ text: '검진한 지 1년이 지났어요 (9일 지남)', overdue: true });
    expect(C.nextCheckupText({ days: 0 }).overdue).toBe(true);
  });

  it('2월 29일 검진은 이듬해 2월 28일', () => {
    expect(C.oneYearLater('2028-02-29')).toBe('2029-02-28');
    expect(C.oneYearLater('2026-10-02')).toBe('2027-10-02');
  });
});

describe('건강검진 데이터 불러오기', () => {
  it('예전 데이터에 없으면 빈 기록', () => {
    const h = normalizeHealth({ weights: {} });
    expect(h.checkups).toEqual({});
    expect(h.visits).toEqual([]);
  });

  it('범위 밖 값과 잘못된 날짜는 버린다', () => {
    expect(normalizeCheckup({ glucose: '96', ldl: 2, hb: 14.26, junk: 3 })).toEqual({ glucose: 96, hb: 14.3 });
    expect(normalizeCheckup({ glucose: null, tg: '' })).toBeNull();
    expect(normalizeCheckup('x')).toBeNull();
    const h = normalizeHealth({ checkups: { '2026-10-01': { alt: 30 }, nope: { alt: 30 }, '2026-10-02': { alt: 99999 } } });
    expect(h.checkups).toEqual({ '2026-10-01': { alt: 30 } });
    expect(hasContent(h)).toBe(true);
  });
});
