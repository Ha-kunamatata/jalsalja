// ════════════════════════════════════════════════════════
// spendLevel.ts — 생활비 '수준'을 따라가는 통계 (순수 함수)
//  한 주 생활비 = 그때그때의 수준 × 우연.  수준은 조금씩 움직인다고 보고 칼만 필터로 따라간다.
//  얼마나 움직이는 사람인지(이동 폭)와 얼마나 들쭉날쭉한지(우연)를 기록에서 직접 고른다.
//  달의 중앙값을 쓰던 예전 방식은 크게 쓴 달을 늘 버려서 앞으로 쓸 돈을 적게 잡았다.
// ════════════════════════════════════════════════════════

export interface LevelFit {
  /** 지금 수준 (하루) */
  level: number;
  /** 지금 수준을 모르는 정도 (비율의 표준편차) */
  sd: number;
  /** 한 주에 수준이 움직이는 폭 (비율의 표준편차) */
  drift: number;
  /** 기록 전체의 평균 수준 (하루) */
  mean: number;
}

/** 수준이 멀리 가지 않고 서서히 돌아온다: 한 주에 남는 비율 (약 반년이면 반) */
export const KEEP = 0.973;
/** 사람마다 이 정도는 움직인다는 사전값 (주마다, 로그 척도) */
const DRIFT_PRIOR = 0.05, DRIFT_SPREAD = 0.8;
/** 달마다 이어지는 들쭉날쭉함은 주 단위 식에 다 안 담긴다. 가상 가계부 1,200개에서 80% 범위에 실제로 80%쯤 들어오게 맞춘 폭 */
const WIDEN = 1.3;
const DRIFTS = [0.008, 0.015, 0.025, 0.035, 0.05, 0.07, 0.1, 0.14];

/**
 * @param byDay 하루 생활비 (큰 지출 뺀 것, 오래된 날부터)
 * @param weight 그날의 평소 비중 (요일, 월급 뒤, 명절. 평균 1)
 */
export function fitLevel(byDay: number[], weight: number[]): LevelFit | null {
  const n = Math.floor(byDay.length / 7);
  if (n < 4) return null;
  const off = byDay.length - n * 7; // 앞쪽 자투리 날은 버린다 (최근이 중요하다)
  const y: number[] = [], w: number[] = [];
  for (let k = 0; k < n; k++) {
    let s = 0, ww = 0;
    for (let i = off + k * 7; i < off + k * 7 + 7; i++) { s += byDay[i]; ww += weight[i]; }
    y.push(s / Math.max(0.5, ww)); w.push(ww / 7);
  }
  const mean = y.reduce((a, b) => a + b, 0) / n;
  if (!(mean > 0)) return null;
  const x = y.map((v) => v / mean);
  // 우연의 크기: 이웃한 주끼리의 차이로 (수준이 움직인 것과 섞이지 않게)
  let d2 = 0;
  for (let i = 1; i < n; i++) d2 += (x[i] - x[i - 1]) ** 2;
  const noise = Math.max(0.0025, ((d2 / (2 * (n - 1))) * (n - 1) + 0.08 * 4) / (n - 1 + 4));

  let best: { ll: number; m: number; p: number; q: number }[] = [];
  for (const sd of DRIFTS) {
    const q = sd * sd;
    let m = 1, p = 0.25, ll = -0.5 * (Math.log(sd / DRIFT_PRIOR) / DRIFT_SPREAD) ** 2;
    for (let i = 0; i < n; i++) {
      p += q;
      const r = (noise * Math.max(0.4, m)) / w[i];
      const s = p + r;
      // 한 주만 유난히 튀면 그만큼만 덜 믿는다 (3배 폭에서 자른다)
      const e = Math.max(-3 * Math.sqrt(s), Math.min(3 * Math.sqrt(s), x[i] - m));
      ll -= 0.5 * (Math.log(s) + (e * e) / s);
      const g = p / s;
      m = Math.max(0.05, m + g * e);
      p *= 1 - g;
    }
    best.push({ ll, m, p, q });
  }
  // 이동 폭 하나를 고르지 않고 그럴듯한 만큼 섞는다
  const top = Math.max(...best.map((b) => b.ll));
  best = best.map((b) => ({ ...b, ll: Math.exp(b.ll - top) }));
  const tot = best.reduce((a, b) => a + b.ll, 0);
  const avg = (f: (b: (typeof best)[0]) => number) => best.reduce((a, b) => a + b.ll * f(b), 0) / tot;
  const m = avg((b) => b.m);
  const p = avg((b) => b.p + (b.m - m) ** 2);
  return { level: m * mean, sd: Math.min(0.6, (WIDEN * Math.sqrt(p)) / m), drift: (WIDEN * Math.sqrt(avg((b) => b.q))) / m, mean };
}

/**
 * 묶음마다의 비중 (요일, 월급 뒤 며칠째 등): 관측이 적거나 들쭉날쭉할수록 1로 당긴다.
 * @param tau 실제로 이만큼은 다를 수 있다고 보는 폭
 */
export function shrunkFactors(byDay: number[], group: number[], groups: number, base: number[], tau: number): number[] {
  const sum = Array(groups).fill(0), exp = Array(groups).fill(0), sq = Array(groups).fill(0), cnt = Array(groups).fill(0);
  const total = byDay.reduce((a, b) => a + b, 0), be = base.reduce((a, b) => a + b, 0);
  const lv = be > 0 ? total / be : 0;
  if (!(lv > 0)) return Array(groups).fill(1);
  byDay.forEach((v, i) => {
    const g = group[i];
    if (g < 0) return;
    sum[g] += v; exp[g] += lv * base[i]; cnt[g]++; sq[g] += (v - lv * base[i]) ** 2;
  });
  const all = sq.reduce((a, b) => a + b, 0), cn = cnt.reduce((a, b) => a + b, 0);
  return sum.map((s, g) => {
    if (!cnt[g] || !(exp[g] > 0)) return 1;
    const r = s / exp[g];
    const se2 = ((all / Math.max(1, cn)) * cnt[g]) / exp[g] ** 2;
    return 1 + ((r - 1) * tau * tau) / (tau * tau + se2);
  });
}

// 설날, 추석 (양력). 앞 엿새부터 당일까지 장보기, 선물, 용돈으로 씀씀이가 달라지는 사람이 많다
const HOLIDAYS = ['2024-02-10', '2024-09-17', '2025-01-29', '2025-10-06', '2026-02-17', '2026-09-25', '2027-02-07', '2027-09-15',
  '2028-01-27', '2028-10-03', '2029-02-13', '2029-09-22', '2030-02-03', '2030-09-12', '2031-01-23', '2031-10-01'];
const holidaySet = new Set<string>();
for (const h of HOLIDAYS) {
  const [y, m, d] = h.split('-').map(Number);
  for (let i = 0; i <= 6; i++) { const x = new Date(y, m - 1, d - i); holidaySet.add(`${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`); }
}
export const HOLIDAY_DATES = HOLIDAYS;
/** 설날, 추석 직전 한 주인가 (당일 포함) */
export const nearHoliday = (d: Date) => holidaySet.has(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);

/** 월급날부터 며칠째인지로 나눈 네 구간 (0: 나흘까지, 3: 다음 월급 직전). 월급날을 모르면 -1 */
export function payPhase(d: Date, payday: number): number {
  if (!payday) return -1;
  const last = (y: number, m: number) => Math.min(payday, new Date(y, m + 1, 0).getDate());
  let s = d.getDate() - last(d.getFullYear(), d.getMonth());
  if (s < 0) s = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth() - 1, last(d.getFullYear(), d.getMonth() - 1)).getTime()) / 86400000);
  return s <= 3 ? 0 : s <= 9 ? 1 : s <= 19 ? 2 : 3;
}
