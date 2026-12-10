import { describe, it, expect } from 'vitest';
import * as CR from './courses';
import { emptyGrowth, normalizeGrowth, type Course } from './model';

const today = '2026-12-10';
const course = (p: Partial<Course> = {}): Course => ({
  id: 'c1', name: '실기 인강', subjectId: null, total: 60, done: 20, deadline: null, startedOn: '2026-12-01', finishedOn: null, ...p,
});

describe('clampDone', () => {
  it('keeps done within 0..total', () => {
    expect(CR.clampDone(-3, 10)).toBe(0);
    expect(CR.clampDone(12, 10)).toBe(10);
    expect(CR.clampDone(4.6, 10)).toBe(5);
    expect(CR.clampDone(NaN, 10)).toBe(0);
  });
});

describe('setDone', () => {
  it('marks the finish day when all lectures are done and clears it when lowered', () => {
    const c = CR.setDone(course(), 99, today);
    expect(c.done).toBe(60);
    expect(c.finishedOn).toBe(today);
    // 다시 끝까지 가도 처음 끝낸 날은 그대로
    expect(CR.setDone(c, 60, '2026-12-20').finishedOn).toBe(today);
    const back = CR.setDone(c, 59, today);
    expect(back.done).toBe(59);
    expect(back.finishedOn).toBeNull();
  });
});

describe('coursePace', () => {
  it('counts today and the deadline day (ceil per day)', () => {
    // 12/10 ~ 12/19 = 10일, 남은 40강 → 하루 4강
    const p = CR.coursePace(course({ deadline: '2026-12-19' }), today);
    expect(p.left).toBe(40);
    expect(p.daysLeft).toBe(10);
    expect(p.needPerDay).toBe(4);
    // 12/1 ~ 12/10 = 10일에 20강 → 하루 2강
    expect(p.pacePerDay).toBe(2);
    expect(p.projected).toBe(20);
    expect(p.enough).toBe(false);
    expect(p.overdue).toBe(false);
  });

  it('judges by lectures done by the deadline, not the rounded-up need', () => {
    // 남은 25강 / 31일 → 하루 1강(올림). 속도 35/41 = 0.85강이면 31일에 26강이라 충분
    const p = CR.coursePace(course({ total: 60, done: 35, startedOn: '2026-10-31', deadline: '2027-01-09' }), today);
    expect(p.daysLeft).toBe(31);
    expect(p.needPerDay).toBe(1);
    expect(p.pacePerDay).toBeCloseTo(35 / 41);
    expect(p.projected).toBe(26);
    expect(p.enough).toBe(true);
  });

  it('rounds the need up', () => {
    const p = CR.coursePace(course({ done: 19, deadline: '2026-12-15' }), today);
    // 41강 / 6일 = 6.83 → 7
    expect(p.needPerDay).toBe(7);
  });

  it('says enough when the pace meets the need', () => {
    const p = CR.coursePace(course({ done: 50, deadline: '2026-12-14' }), today);
    // 10강 / 5일 = 2, 속도 5강
    expect(p.needPerDay).toBe(2);
    expect(p.enough).toBe(true);
  });

  it('deadline today means everything left today', () => {
    const p = CR.coursePace(course({ deadline: today }), today);
    expect(p.daysLeft).toBe(1);
    expect(p.needPerDay).toBe(40);
  });

  it('flags a passed deadline and gives no need', () => {
    const p = CR.coursePace(course({ deadline: '2026-12-09' }), today);
    expect(p.overdue).toBe(true);
    expect(p.needPerDay).toBeNull();
    expect(p.enough).toBeNull();
  });

  it('works without a deadline', () => {
    const p = CR.coursePace(course(), today);
    expect(p.daysLeft).toBeNull();
    expect(p.needPerDay).toBeNull();
    expect(p.enough).toBeNull();
    expect(p.pacePerDay).toBe(2);
  });

  it('started today counts as one day', () => {
    const p = CR.coursePace(course({ startedOn: today, done: 3 }), today);
    expect(p.pacePerDay).toBe(3);
  });

  it('finished course is enough with nothing left', () => {
    const p = CR.coursePace(course({ done: 60, deadline: '2026-12-01' }), today);
    expect(p.left).toBe(0);
    expect(p.needPerDay).toBe(0);
    expect(p.enough).toBe(true);
    expect(p.overdue).toBe(false);
  });

  it('crosses month and year ends with local dates', () => {
    const p = CR.coursePace(course({ startedOn: '2026-12-31', done: 2, total: 10, deadline: '2027-01-03' }), '2027-01-01');
    expect(p.pacePerDay).toBe(1);
    expect(p.daysLeft).toBe(3);
    expect(p.needPerDay).toBe(3);
  });
});

describe('splitCourses', () => {
  it('moves finished courses to the done list', () => {
    const { active, finished } = CR.splitCourses([
      course({ id: 'a', deadline: null }),
      course({ id: 'b', deadline: '2026-12-20' }),
      course({ id: 'c', done: 60, finishedOn: '2026-12-05' }),
      course({ id: 'd', deadline: '2026-12-15' }),
      course({ id: 'e', done: 60, finishedOn: '2026-12-08' }),
    ]);
    expect(active.map((c) => c.id)).toEqual(['d', 'b', 'a']);
    expect(finished.map((c) => c.id)).toEqual(['e', 'c']);
  });
});

describe('normalize courses', () => {
  it('old data without courses loads with an empty list', () => {
    const raw = { ...emptyGrowth() } as Record<string, unknown>;
    delete raw.courses;
    expect(normalizeGrowth(raw).courses).toEqual([]);
  });

  it('clamps done, drops broken courses and fixes finish day', () => {
    const g = normalizeGrowth({
      courses: [
        { id: 'a', name: '인강', total: 10, done: 15, startedOn: '2026-11-01', deadline: 'bad' },
        { id: 'b', name: '인강2', total: 10, done: -2, startedOn: '2026-11-01', finishedOn: '2026-11-05' },
        { id: 'c', name: '', total: 10 },
        { id: 'd', name: '전체 없음', total: 0 },
      ],
    });
    expect(g.courses.map((c) => c.id)).toEqual(['a', 'b']);
    expect(g.courses[0]).toMatchObject({ done: 10, deadline: null, finishedOn: '2026-11-01', subjectId: null });
    expect(g.courses[1]).toMatchObject({ done: 0, finishedOn: null });
  });
});
