import { describe, it, expect } from 'vitest';
import * as C from './clinic';
import { emptyHealth, normalizeHealth, normalizeVisit, hasContent, type ClinicVisit } from './model';

const T = '2026-12-10';
const base = { date: '2026-12-01', name: '바른정형외과', dept: '정형외과' };

describe('진료 기록 입력', () => {
  it('필수 칸과 선택 칸', () => {
    expect(C.makeVisit({ ...base, memo: '  ', cost: '', next: '' }, 'a', T)).toEqual({ visit: { id: 'a', ...base } });
    expect(C.makeVisit({ ...base, name: '  바른   정형외과 ', memo: ' 허리 통증 ', cost: '12,500원', next: '2026-12-12' }, 'b', T))
      .toEqual({ visit: { id: 'b', date: '2026-12-01', name: '바른 정형외과', dept: '정형외과', memo: '허리 통증', cost: 12500, next: '2026-12-12' } });
    expect(C.makeVisit({ ...base, cost: '0' }, 'c', T)).toEqual({ visit: { id: 'c', ...base, cost: 0 } });
  });

  it('잘못된 입력은 에러', () => {
    expect(C.makeVisit({ ...base, date: '' }, 'a', T)).toEqual({ error: '진료 날짜를 넣어 주세요' });
    expect(C.makeVisit({ ...base, date: '2026-12-11' }, 'a', T)).toHaveProperty('error');
    expect(C.makeVisit({ ...base, name: ' ' }, 'a', T)).toEqual({ error: '병원 이름을 넣어 주세요' });
    expect(C.makeVisit({ ...base, name: '가'.repeat(31) }, 'a', T)).toEqual({ error: '병원 이름은 30자까지 넣을 수 있어요' });
    expect(C.makeVisit({ ...base, dept: '산부인과' }, 'a', T)).toEqual({ error: '진료과를 골라 주세요' });
    expect(C.makeVisit({ ...base, dept: null }, 'a', T)).toEqual({ error: '진료과를 골라 주세요' });
    expect(C.makeVisit({ ...base, memo: 'x'.repeat(201) }, 'a', T)).toHaveProperty('error');
    expect(C.makeVisit({ ...base, cost: '10000001' }, 'a', T)).toHaveProperty('error');
    expect(C.makeVisit({ ...base, cost: '-500' }, 'a', T)).toHaveProperty('error');
    expect(C.makeVisit({ ...base, cost: '1.5' }, 'a', T)).toHaveProperty('error');
    expect(C.makeVisit({ ...base, next: '2026-12-01' }, 'a', T)).toEqual({ error: '다음 방문일은 진료 날짜 뒤로 넣어 주세요' });
    expect(C.makeVisit({ ...base, next: '2026-13-01' }, 'a', T)).toHaveProperty('error');
  });

  it('비용 읽기', () => {
    expect(C.parseWon('')).toBeNull();
    expect(C.parseWon(' 3,000 원')).toBe(3000);
    expect(C.parseWon('삼천')).toBeNaN();
    expect(C.fmtWon(1234567)).toBe('1,234,567원');
  });
});

const v = (id: string, date: string, extra: Partial<ClinicVisit> = {}): ClinicVisit => ({ id, date, name: '연세내과', dept: '내과', ...extra });

describe('진료 목록과 비용', () => {
  it('최근 12개월만, 최근 것부터 (같은 날은 나중에 적은 것부터)', () => {
    const h = emptyHealth();
    h.visits = [v('old', '2025-12-09'), v('edge', '2025-12-10'), v('a', '2026-06-01'), v('b', '2026-11-30'), v('c', '2026-06-01')];
    expect(C.recentVisits(h, T).map((x) => x.id)).toEqual(['b', 'c', 'a', 'edge']);
  });

  it('올해 비용 합계 (비용 없는 기록은 횟수만)', () => {
    const h = emptyHealth();
    h.visits = [v('a', '2026-01-05', { cost: 8000 }), v('b', '2026-11-30'), v('c', '2026-12-01', { cost: 15000 }), v('d', '2025-12-31', { cost: 99000 })];
    expect(C.yearCost(h, '2026')).toEqual({ count: 3, total: 23000 });
    expect(C.yearCost(emptyHealth(), '2026')).toEqual({ count: 0, total: 0 });
  });
});

describe('다시 가는 날 알림', () => {
  it('오늘부터 3일 안만, 가까운 날부터', () => {
    const h = emptyHealth();
    h.visits = [
      v('a', '2026-12-01', { name: '바른정형외과', dept: '정형외과', next: '2026-12-13' }),
      v('b', '2026-12-05', { name: '미소치과', dept: '치과', next: '2026-12-10' }),
      v('c', '2026-12-02', { next: '2026-12-14' }),
      v('d', '2026-12-03', { name: '눈밝은안과', dept: '안과', next: '2026-12-09' }),
    ];
    const up = C.upcomingVisits(h, T);
    expect(up.map((x) => [x.id, x.days])).toEqual([['b', 0], ['a', 3]]);
    expect(C.reminderText(up[0])).toBe('오늘 미소치과에 다시 가는 날이에요');
    expect(C.reminderText(up[1])).toBe('3일 뒤 바른정형외과에 다시 가는 날이에요');
    expect(C.reminderText({ name: '연세의원', dept: '내과', days: 1 })).toBe('내일 연세의원 내과에 다시 가는 날이에요');
    expect(C.reminderText({ name: '동네병원', dept: '기타', days: 2 })).toBe('모레 동네병원에 다시 가는 날이에요');
  });

  it('그 뒤에 같은 병원에 다녀왔으면 알리지 않는다', () => {
    const h = emptyHealth();
    h.visits = [
      v('a', '2026-12-01', { name: '바른 정형외과', dept: '정형외과', next: '2026-12-11' }),
      v('b', '2026-12-08', { name: '바른정형외과', dept: '정형외과' }),
    ];
    expect(C.upcomingVisits(h, T)).toEqual([]);
  });
});

describe('진료 기록 불러오기', () => {
  it('쓸 수 없는 기록은 버리고 범위를 맞춘다', () => {
    expect(normalizeVisit({ id: 'x', date: '2026-12-01', name: ' A ', dept: '치과', cost: 5000.4, next: '2026-11-01', memo: 3 }))
      .toEqual({ id: 'x', date: '2026-12-01', name: 'A', dept: '치과', cost: 5000 });
    expect(normalizeVisit({ date: '2026-12-01', name: 'A', dept: '산부인과' })).toBeNull();
    expect(normalizeVisit({ date: 'nope', name: 'A', dept: '치과' })).toBeNull();
    expect(normalizeVisit({ date: '2026-12-01', name: '', dept: '치과' })).toBeNull();
    expect(normalizeVisit({ id: 'y', date: '2026-12-01', name: 'A', dept: '치과', cost: -1 })).toEqual({ id: 'y', date: '2026-12-01', name: 'A', dept: '치과' });
    const h = normalizeHealth({ visits: [{ id: 'd', date: '2026-12-01', name: 'A', dept: '기타' }, { id: 'd', date: '2026-12-02', name: 'B', dept: '기타' }, 'junk'] });
    expect(h.visits).toHaveLength(2);
    expect(new Set(h.visits.map((x) => x.id)).size).toBe(2);
    expect(hasContent(h)).toBe(true);
    expect(normalizeHealth({ visits: 'x' }).visits).toEqual([]);
  });
});
