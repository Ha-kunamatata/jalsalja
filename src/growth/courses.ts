// 강의(인강) 진도: 마감까지 하루에 몇 강, 지금 속도면 되는지
import * as D from '../health/date';
import type { Course } from './model';

/** 들은 강의 수를 0~전체로 맞춘다 */
export function clampDone(done: number, total: number): number {
  const t = Math.max(1, Math.round(total));
  return Math.max(0, Math.min(t, Math.round(Number.isFinite(done) ? done : 0)));
}

/** 들은 수를 바꾸고, 다 들었으면 끝낸 날을 넣는다 (다시 줄면 지운다) */
export function setDone(c: Course, done: number, today: string): Course {
  const d = clampDone(done, c.total);
  return { ...c, done: d, finishedOn: d >= c.total ? c.finishedOn || today : null };
}

export interface CoursePace {
  /** 남은 강의 */
  left: number;
  /** 오늘부터 마감일까지 날 수 (오늘, 마감일 포함). 마감이 없으면 null */
  daysLeft: number | null;
  /** 마감까지 하루에 들어야 할 강의 (올림). 다 들었으면 0, 마감이 없거나 지났으면 null */
  needPerDay: number | null;
  /** 시작한 날부터 오늘까지(둘 다 포함) 하루 평균 들은 강의. 시작 전이면 null */
  pacePerDay: number | null;
  /** 지금 속도로 마감일까지 더 들을 강의 (내림). 판단할 수 없으면 null */
  projected: number | null;
  /** 지금 속도로 마감을 맞추나 (projected >= left). 판단할 수 없으면 null */
  enough: boolean | null;
  /** 마감이 지났는데 다 못 들음 */
  overdue: boolean;
}

export function coursePace(c: Course, today: string): CoursePace {
  const left = Math.max(0, c.total - c.done);
  const daysLeft = c.deadline ? D.diff(today, c.deadline) + 1 : null;
  const overdue = left > 0 && daysLeft != null && daysLeft <= 0;
  const needPerDay = left === 0 ? 0 : daysLeft != null && daysLeft > 0 ? Math.ceil(left / daysLeft) : null;
  const elapsed = D.diff(c.startedOn, today) + 1;
  const pacePerDay = elapsed >= 1 ? c.done / elapsed : null;
  // 하루 필요 강의는 올림이라 그것과 견주면 넉넉한데도 모자라다고 나온다. 마감일까지 실제로 들을 수를 견준다
  const projected = left > 0 && daysLeft != null && daysLeft > 0 && pacePerDay != null ? Math.floor(pacePerDay * daysLeft + 1e-9) : null;
  const enough = left === 0 ? true : projected != null ? projected >= left : null;
  return { left, daysLeft, needPerDay, pacePerDay, projected, enough, overdue };
}

const dl = (c: Course) => c.deadline || '9999-12-31';

/** 듣는 중인 강의(마감 가까운 순)와 다 들은 강의(최근 순) */
export function splitCourses(list: Course[]): { active: Course[]; finished: Course[] } {
  const active = list.filter((c) => c.done < c.total).sort((a, b) => (dl(a) < dl(b) ? -1 : dl(a) > dl(b) ? 1 : 0));
  const finished = list.filter((c) => c.done >= c.total).sort((a, b) => ((a.finishedOn || '') < (b.finishedOn || '') ? 1 : -1));
  return { active, finished };
}

/** 하루 평균 강의 수 표시: 소수 한 자리, .0은 뺀다 */
export const perDay = (v: number) => `${Math.round(v * 10) / 10}`;
