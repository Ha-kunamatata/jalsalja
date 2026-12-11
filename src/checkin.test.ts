import { describe, it, expect } from 'vitest';
import { emptyUsage, recordUse, checkinDue, usageSummary, topSpace, checkinMailto } from './checkin';

describe('일주일 후기', () => {
  it('쓴 날과 공간을 날짜로만 겹치지 않게 적는다', () => {
    let u = emptyUsage('2026-12-01');
    u = recordUse(u, '2026-12-01');
    u = recordUse(u, '2026-12-01', 'money');
    u = recordUse(u, '2026-12-02', 'growth');
    expect(u.days).toEqual(['2026-12-01', '2026-12-02']);
    expect(u.sp.money).toEqual(['2026-12-01']);
    expect(topSpace(u)).toBe('money');
  });

  it('7일이 지나고 3일 넘게 썼을 때만, 미룬 날 전과 답한 뒤에는 묻지 않는다', () => {
    let u = emptyUsage('2026-12-01');
    for (const d of ['2026-12-01', '2026-12-03', '2026-12-05']) u = recordUse(u, d);
    expect(checkinDue(u, '2026-12-07')).toBe(false);
    expect(checkinDue(u, '2026-12-08')).toBe(true);
    expect(checkinDue({ ...u, later: '2026-12-11' }, '2026-12-09')).toBe(false);
    expect(checkinDue({ ...u, later: '2026-12-11' }, '2026-12-11')).toBe(true);
    expect(checkinDue({ ...u, done: true }, '2026-12-20')).toBe(false);
    expect(checkinDue(recordUse(emptyUsage('2026-12-01'), '2026-12-01'), '2026-12-20')).toBe(false);
  });

  it('요약과 메일에는 날짜 수와 답만 담긴다', () => {
    let u = emptyUsage('2026-12-01');
    u = recordUse(u, '2026-12-01', 'money');
    u = recordUse(u, '2026-12-04', 'health');
    expect(usageSummary(u, '2026-12-08')).toBe('처음 연 지 8일 중 2일 열었어요 (자금 1일, 공부 0일, 몸 1일)');
    const body = decodeURIComponent(checkinMailto('잘 모르겠어요', '가계부 기록', '', '요약', 'v1').split('body=')[1]);
    expect(body).toBe('1. 다음 주에도: 잘 모르겠어요\n2. 쓸모 있던 것: 가계부 기록\n\n----\n요약\n버전: v1');
  });
});
