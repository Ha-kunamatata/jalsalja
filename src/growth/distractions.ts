// 공부 방해 요소: 자주 방해한 것, 휴대폰이 있을 때와 없을 때 집중도
import { DISTRACTIONS, DISTRACTION_LABEL, type Distraction, type GrowthData } from './model';

/** 휴대폰 있을 때, 없을 때를 견주려면 양쪽에 집중도를 남긴 공부가 이만큼은 있어야 한다 */
export const DISTR_MIN_N = 3;
/** 휴대폰 차이를 말할 만한 평균 차이 */
export const DISTR_GAP = 0.5;

export interface DistrCount { key: Distraction; label: string; n: number }
export interface DistrGroup { avg: number; n: number }
export interface DistrInsight {
  /** 방해 요소를 하나라도 고른 공부 수 */
  tagged: number;
  /** 많이 고른 순 (같으면 정한 순서), 0번은 뺀다 */
  top: DistrCount[];
  /** 집중도를 남긴 공부를 휴대폰을 고른 것과 아닌 것으로 나눈 평균. 양쪽 다 3번 이상일 때만 */
  phone: { with: DistrGroup; without: DistrGroup } | null;
}

/** 방해 요소 하나를 켜고 끈다 (정한 순서 유지) */
export function toggleDistraction(list: Distraction[] | undefined, d: Distraction): Distraction[] {
  const has = (list || []).includes(d);
  return DISTRACTIONS.filter((x) => (x === d ? !has : (list || []).includes(x)));
}

/** start~end(포함) 사이 공부의 방해 요소를 모은다 */
export function distractionInsight(g: GrowthData, start: string, end: string): DistrInsight {
  const count: Record<Distraction, number> = { phone: 0, sleepy: 0, noise: 0, thoughts: 0, people: 0, other: 0 };
  const w = { s: 0, n: 0 }, wo = { s: 0, n: 0 };
  let tagged = 0;
  for (const [d, list] of Object.entries(g.sessions)) {
    if (d < start || d > end) continue;
    for (const x of list) {
      const ds = x.distractions || [];
      if (ds.length) tagged++;
      for (const k of ds) if (k in count) count[k]++;
      if (x.focus == null) continue;
      const grp = ds.includes('phone') ? w : wo;
      grp.s += x.focus; grp.n++;
    }
  }
  const top = DISTRACTIONS.map((key) => ({ key, label: DISTRACTION_LABEL[key], n: count[key] }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || DISTRACTIONS.indexOf(a.key) - DISTRACTIONS.indexOf(b.key));
  const phone = w.n >= DISTR_MIN_N && wo.n >= DISTR_MIN_N
    ? { with: { avg: w.s / w.n, n: w.n }, without: { avg: wo.s / wo.n, n: wo.n } } : null;
  return { tagged, top, phone };
}

/** 방해 요소 이름을 쉼표로 잇는다 */
export const distrText = (list: Distraction[] | undefined) => (list || []).map((d) => DISTRACTION_LABEL[d]).join(', ');
