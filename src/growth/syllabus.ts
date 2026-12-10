// 단원별 회독: 시험 범위를 얼마나 봤는지, 다음에 볼 단원, 시험까지 하루 몇 단원
import * as D from '../health/date';
import { CHAPTER_MAX, CHAPTER_NAME_MAX, ROUNDS_MAX, type Chapter } from './model';

/**
 * 붙여 넣은 글을 단원 이름으로 나눈다. 한 줄에 한 단원.
 * 앞의 글머리표(-, *, •)는 떼고, 빈 줄과 이미 있는 이름, 겹친 이름은 뺀다.
 * room만큼만 받고, 넘친 수를 함께 돌려준다.
 */
export function parseChapterLines(text: string, existing: string[] = [], room = CHAPTER_MAX): { names: string[]; dup: number; over: number } {
  const have = new Set(existing.map((n) => n.trim()));
  const names: string[] = [];
  let dup = 0, over = 0;
  for (const line of String(text || '').split(/\r?\n/)) {
    const name = line.replace(/^\s*[-*•]\s*/, '').trim().slice(0, CHAPTER_NAME_MAX).trim();
    if (!name) continue;
    if (have.has(name)) { dup++; continue; }
    if (names.length >= Math.max(0, room)) { over++; continue; }
    have.add(name);
    names.push(name);
  }
  return { names, dup, over };
}

/** 회독 수를 0~9로 맞춘다 */
export function clampRounds(n: number): number {
  return Math.max(0, Math.min(ROUNDS_MAX, Math.round(Number.isFinite(n) ? n : 0)));
}

/** 회독을 delta만큼 바꾼 단원 (범위를 넘으면 그대로) */
export function bump(c: Chapter, delta: number): Chapter {
  return { ...c, rounds: clampRounds(c.rounds + delta) };
}

export interface Coverage {
  total: number;
  /** 한 번 이상 본 단원 */
  covered: number;
  /** covered / total (단원이 없으면 0) */
  ratio: number;
  /** 평균 회독 */
  avg: number;
  /** 가장 적게 본 회독 수 */
  min: number;
  /** 어려운 단원 수 */
  hard: number;
}

export function coverage(list: Chapter[]): Coverage {
  const total = list.length;
  if (!total) return { total: 0, covered: 0, ratio: 0, avg: 0, min: 0, hard: 0 };
  const covered = list.filter((c) => c.rounds >= 1).length;
  const sum = list.reduce((a, c) => a + c.rounds, 0);
  return {
    total, covered, ratio: covered / total, avg: sum / total,
    min: Math.min(...list.map((c) => c.rounds)),
    hard: list.filter((c) => c.hard).length,
  };
}

/** 다음에 볼 단원: 회독이 가장 적은 것, 같으면 어려운 것 먼저, 그다음 목록 순서. 모두 9회독이면 null */
export function nextChapter(list: Chapter[]): Chapter | null {
  let best: Chapter | null = null;
  for (const c of list) {
    if (c.rounds >= ROUNDS_MAX) continue;
    if (!best || c.rounds < best.rounds || (c.rounds === best.rounds && c.hard && !best.hard)) best = c;
  }
  return best;
}

export type RoundPlan =
  | { kind: 'plan'; days: number; perDay: number; level: number; left: number }
  | { kind: 'today' }
  | { kind: 'past' }
  | { kind: 'max' };

/**
 * 시험까지 남은 날에 한 번 더 돌리려면 하루 몇 단원 봐야 하나.
 * 다음 회독 = 가장 적게 본 회독 + 1, 남은 단원 = 그보다 덜 본 단원.
 * 남은 날은 오늘부터 시험 전날까지 (D-N의 N). 단원이 없으면 null
 */
export function roundPlan(list: Chapter[], examDate: string, today: string): RoundPlan | null {
  if (!list.length) return null;
  const days = D.diff(today, examDate);
  if (days < 0) return { kind: 'past' };
  if (days === 0) return { kind: 'today' };
  const min = Math.min(...list.map((c) => c.rounds));
  if (min >= ROUNDS_MAX) return { kind: 'max' };
  const level = min + 1;
  const left = list.filter((c) => c.rounds < level).length;
  return { kind: 'plan', days, perDay: Math.ceil(left / days), level, left };
}

/** 평균 회독 표시: 소수 한 자리, .0은 뺀다 */
export const roundsText = (v: number) => `${Math.round(v * 10) / 10}`;
