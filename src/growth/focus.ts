// 공부 집중도: 시간대별 평균
import type { GrowthData } from './model';

export type FocusBucket = 'dawn' | 'morning' | 'afternoon' | 'evening';
export const FOCUS_BUCKETS: { key: FocusBucket; label: string; from: number; to: number }[] = [
  { key: 'dawn', label: '새벽', from: 0, to: 6 },
  { key: 'morning', label: '오전', from: 6, to: 12 },
  { key: 'afternoon', label: '오후', from: 12, to: 18 },
  { key: 'evening', label: '저녁', from: 18, to: 24 },
];
/** 한 시간대에 집중도를 남긴 공부가 이만큼은 있어야 평균을 보여 준다 */
export const FOCUS_MIN_N = 3;
/** 가장 좋은 시간대를 말할 만한 평균 차이 */
export const FOCUS_GAP = 0.5;

/** 시작 시각 'HH:MM'이 드는 시간대 */
export function bucketOf(at: string | null | undefined): FocusBucket | null {
  if (!at || !/^\d{2}:\d{2}$/.test(at)) return null;
  const h = Number(at.slice(0, 2));
  if (!(h >= 0 && h < 24)) return null;
  return FOCUS_BUCKETS.find((b) => h >= b.from && h < b.to)!.key;
}

export interface FocusStat { key: FocusBucket; label: string; avg: number; n: number }
export interface FocusInsight {
  /** 집중도를 남긴 공부 수 (시작 시각이 없는 것도 센다) */
  rated: number;
  /** 전체 평균 */
  avg: number | null;
  /** 3번 이상 남긴 시간대만, 하루 순서대로 */
  buckets: FocusStat[];
  /** 가장 좋은 시간대 (가장 낮은 시간대와 0.5 이상 차이 날 때만) */
  best: FocusStat | null;
  /** 가장 낮은 시간대 (best가 있을 때만) */
  worst: FocusStat | null;
}

/** start~end(포함) 사이 공부의 집중도를 시간대별로 모은다 */
export function focusInsight(g: GrowthData, start: string, end: string): FocusInsight {
  const sum: Record<FocusBucket, { s: number; n: number }> = { dawn: { s: 0, n: 0 }, morning: { s: 0, n: 0 }, afternoon: { s: 0, n: 0 }, evening: { s: 0, n: 0 } };
  let rated = 0, total = 0;
  for (const [d, list] of Object.entries(g.sessions)) {
    if (d < start || d > end) continue;
    for (const x of list) {
      if (x.focus == null) continue;
      rated++;
      total += x.focus;
      const b = bucketOf(x.at);
      if (b) { sum[b].s += x.focus; sum[b].n++; }
    }
  }
  const buckets = FOCUS_BUCKETS.filter((b) => sum[b.key].n >= FOCUS_MIN_N)
    .map((b) => ({ key: b.key, label: b.label, avg: sum[b.key].s / sum[b.key].n, n: sum[b.key].n }));
  let best: FocusStat | null = null, worst: FocusStat | null = null;
  if (buckets.length >= 2) {
    const hi = buckets.reduce((a, b) => (b.avg > a.avg ? b : a));
    const lo = buckets.reduce((a, b) => (b.avg < a.avg ? b : a));
    // 나눗셈 오차로 딱 0.5 차이를 놓치지 않게
    if (hi.avg - lo.avg >= FOCUS_GAP - 1e-9) { best = hi; worst = lo; }
  }
  return { rated, avg: rated ? total / rated : null, buckets, best, worst };
}

/** 집중도 평균 표시: 소수 한 자리 */
export const focusText = (v: number) => (Math.round(v * 10) / 10).toFixed(1);
