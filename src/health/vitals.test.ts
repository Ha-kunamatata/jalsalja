import { describe, it, expect } from 'vitest';
import * as V from './vitals';
import * as D from './date';
import { emptyHealth, normalizeHealth, normalizeVitals, hasContent } from './model';

describe('혈압 분류 (대한고혈압학회)', () => {
  it('구간 경계를 지킨다', () => {
    expect(V.classifyBP(119, 79).label).toBe('정상');
    expect(V.classifyBP(120, 79).label).toBe('주의혈압');
    expect(V.classifyBP(129, 70).label).toBe('주의혈압');
    expect(V.classifyBP(130, 70).label).toBe('고혈압 전단계');
    expect(V.classifyBP(139, 89).label).toBe('고혈압 전단계');
    expect(V.classifyBP(140, 70).label).toBe('고혈압');
    expect(V.classifyBP(110, 90).label).toBe('고혈압');
  });

  it('수축기와 이완기 중 더 높은 단계를 쓴다', () => {
    expect(V.classifyBP(115, 82)).toEqual({ level: 2, label: '고혈압 전단계' }); // 이완기 80~89
    expect(V.classifyBP(125, 85).label).toBe('고혈압 전단계');
    expect(V.classifyBP(145, 75).label).toBe('고혈압');
  });
});

describe('심박과 혈압 입력', () => {
  it('모두 비우면 기록을 지운다', () => {
    expect(V.makeVitals({ hr: '', sys: ' ', dia: undefined })).toEqual({ vitals: null });
  });

  it('범위와 짝을 검사한다', () => {
    expect(V.makeVitals({ hr: '62' })).toEqual({ vitals: { hr: 62 } });
    expect(V.makeVitals({ hr: '29' })).toHaveProperty('error');
    expect(V.makeVitals({ hr: '221' })).toHaveProperty('error');
    expect(V.makeVitals({ hr: '60.5' })).toHaveProperty('error');
    expect(V.makeVitals({ sys: '120' })).toEqual({ error: '혈압은 수축기와 이완기를 함께 입력해 주세요' });
    expect(V.makeVitals({ sys: '69', dia: '50' })).toHaveProperty('error');
    expect(V.makeVitals({ sys: '120', dia: '151' })).toHaveProperty('error');
    expect(V.makeVitals({ sys: '90', dia: '90' })).toEqual({ error: '수축기 혈압이 이완기 혈압보다 높아야 해요' });
    expect(V.makeVitals({ hr: '58', sys: '118', dia: '76' })).toEqual({ vitals: { hr: 58, sys: 118, dia: 76 } });
  });
});

describe('심박과 혈압 통계', () => {
  it('30일 평균과 앞뒤 보름 심박 변화를 계산한다', () => {
    const h = emptyHealth();
    const end = '2026-12-30';
    h.vitals['2026-11-30'] = { hr: 100 }; // 30일 밖
    h.vitals['2026-12-01'] = { hr: 70, sys: 130, dia: 85 };
    h.vitals['2026-12-05'] = { hr: 72 };
    h.vitals['2026-12-20'] = { hr: 64, sys: 120, dia: 75 };
    h.vitals['2026-12-30'] = { hr: 62 };
    const s = V.vitalsStats(h, end);
    expect(s.hr).toEqual({ avg: 67, n: 4 });
    expect(s.bp).toEqual({ sys: 125, dia: 80, n: 2, level: 2, label: '고혈압 전단계' });
    expect(s.hrTrend).toEqual({ first: 71, second: 63, change: -8 });
    expect(V.hrTrendText(s.hrTrend!)).toEqual({ text: '안정시 심박이 앞 기간보다 평균 8bpm 낮아졌어요', tone: 'good' });
  });

  it('반쪽에 기록이 2번 안 되면 추세를 말하지 않는다', () => {
    const h = emptyHealth();
    const end = '2026-12-30';
    for (const d of D.range('2026-12-16', end)) h.vitals[d] = { hr: 60 };
    h.vitals['2026-12-01'] = { hr: 70 };
    expect(V.vitalsStats(h, end).hrTrend).toBeNull();
    expect(V.vitalsStats(emptyHealth(), end)).toEqual({ days: 30, hr: null, bp: null, hrTrend: null });
  });

  it('추세 문구', () => {
    expect(V.hrTrendText({ first: 60, second: 60.5, change: 0.5 }).tone).toBeUndefined();
    expect(V.hrTrendText({ first: 60, second: 66, change: 6 })).toMatchObject({ tone: 'warn' });
    expect(V.hrTrendText({ first: 60, second: 62.5, change: 2.5 }).text).toContain('2.5bpm 높아졌어요');
  });
});

describe('심박과 혈압 데이터 불러오기', () => {
  it('예전 데이터에 없으면 빈 기록', () => {
    expect(normalizeHealth({ weights: {} }).vitals).toEqual({});
  });

  it('범위 밖 값과 짝이 안 맞는 혈압은 버린다', () => {
    expect(normalizeVitals({ hr: 65, sys: 120, dia: 80 })).toEqual({ hr: 65, sys: 120, dia: 80 });
    expect(normalizeVitals({ hr: 300, sys: 120 })).toBeNull();
    expect(normalizeVitals({ hr: 60, sys: 80, dia: 90 })).toEqual({ hr: 60 });
    expect(normalizeVitals({ sys: '125', dia: '78' })).toEqual({ sys: 125, dia: 78 });
    expect(normalizeVitals({ hr: null, sys: '', dia: '' })).toBeNull();
    const h = normalizeHealth({ vitals: { '2026-12-01': { hr: 58 }, nope: { hr: 60 }, '2026-12-02': { hr: 10 } } });
    expect(h.vitals).toEqual({ '2026-12-01': { hr: 58 } });
    expect(hasContent(h)).toBe(true);
  });
});
