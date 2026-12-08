import { describe, it, expect } from 'vitest';
import { cleanMsg, cleanAt, pushErr, errorsText } from './errorLog';

describe('오류 기록', () => {
  it('메시지는 한 줄로, 긴 숫자는 가린다', () => {
    expect(cleanMsg('잔고 1,250,000 원\n저장 실패')).toBe('잔고 # 원 저장 실패');
    expect(cleanMsg('x'.repeat(300))).toHaveLength(200);
    expect(cleanMsg(undefined)).toBe('알 수 없는 오류');
    expect(cleanMsg('code 42')).toBe('code 42');
  });

  it('위치는 파일 이름과 줄만', () => {
    expect(cleanAt('https://jalsalja.pages.dev/assets/app-abc.js?v=1', 12)).toBe('app-abc.js:12');
    expect(cleanAt('')).toBe('');
  });

  it('같은 오류는 횟수만 늘리고 최근 8개, 7일만 남긴다', () => {
    const now = 1_000_000_000_000;
    let l = pushErr([], { msg: 'a', at: 'x.js:1' }, now);
    l = pushErr(l, { msg: 'a', at: 'x.js:1' }, now + 1);
    expect(l).toHaveLength(1);
    expect(l[0].n).toBe(2);
    for (let i = 0; i < 10; i++) l = pushErr(l, { msg: `e${i}`, at: '' }, now + 10 + i);
    expect(l).toHaveLength(8);
    expect(l[l.length - 1].msg).toBe('e9');
    const later = pushErr(l, { msg: 'new', at: '' }, now + 8 * 24 * 3600 * 1000);
    expect(later.map((x) => x.msg)).toEqual(['new']);
  });

  it('메일 글', () => {
    expect(errorsText([])).toBe('');
    const t = errorsText([{ t: Date.UTC(2026, 11, 8, 3, 5), msg: '멈춤', at: 'app.js:3', n: 2 }]);
    expect(t).toBe('최근 오류:\n- 12-08 12:05 멈춤 (app.js:3) x2');
  });
});
