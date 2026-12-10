// 오답 원인: 복습 카드의 틀린 까닭을 모아 본다
import { CAUSES, CAUSE_LABEL, type Card, type Cause } from './model';

/** 가장 큰 나머지 방식으로 반올림한 퍼센트 (합이 꼭 100). 모두 0이면 모두 0 */
export function roundPercents(values: number[]): number[] {
  const vals = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = vals.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return vals.map(() => 0);
  const raw = vals.map((v) => (v / total) * 100);
  const out = raw.map((v) => Math.floor(v));
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const o of order) {
    if (left <= 0) break;
    out[o.i]++;
    left--;
  }
  return out;
}

export interface CauseRow { key: Cause; label: string; cards: number; weight: number; pct: number }
export interface CauseBreakdown {
  /** 카드가 있는 까닭만, 많은 순 */
  rows: CauseRow[];
  /** 까닭을 고른 카드 수 */
  tagged: number;
  /** 까닭을 안 고른 카드 수 */
  untagged: number;
}

/** 까닭별 카드 수와 비율. byLapses면 잊은 횟수만큼 더 무겁게 센다 (카드 하나 = 1 + 다시 누른 횟수) */
export function causeBreakdown(cards: Card[], byLapses = false): CauseBreakdown {
  const cnt = {} as Record<Cause, { cards: number; weight: number }>;
  for (const k of CAUSES) cnt[k] = { cards: 0, weight: 0 };
  let untagged = 0;
  for (const c of cards) {
    if (!c.cause || !cnt[c.cause]) { untagged++; continue; }
    cnt[c.cause].cards++;
    cnt[c.cause].weight += byLapses ? 1 + Math.max(0, c.lapses || 0) : 1;
  }
  const keys = CAUSES.filter((k) => cnt[k].cards > 0);
  const pcts = roundPercents(keys.map((k) => cnt[k].weight));
  const rows = keys.map((k, i) => ({ key: k, label: CAUSE_LABEL[k], cards: cnt[k].cards, weight: cnt[k].weight, pct: pcts[i] }))
    .sort((a, b) => b.weight - a.weight || CAUSES.indexOf(a.key) - CAUSES.indexOf(b.key));
  return { rows, tagged: cards.length - untagged, untagged };
}
