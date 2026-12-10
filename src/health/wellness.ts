// 수면 상세, 영양제와 약, 유산소, 컨디션(음주, 카페인, 불편한 부위) 계산 — 순수 함수만 둔다 (테스트 대상)
import * as D from './date';
import {
  CARDIO_LIMITS, SUPP_TIMES, isCardioType, uid,
  type CardioEntry, type CardioType, type HealthData, type Supplement,
} from './model';
import { fmtHours } from './analytics';

const DAY_MIN = 1440;

// ---------- 수면 상세 ----------
/** 'HH:MM' → 자정부터 분 */
export function timeToMin(t: string): number {
  const [hh, mm] = t.split(':').map(Number);
  return hh * 60 + mm;
}

/** 분 → 'HH:MM' (하루를 넘으면 감아서) */
export function minToTime(m: number): string {
  const v = ((Math.round(m) % DAY_MIN) + DAY_MIN) % DAY_MIN;
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
}

/**
 * 잠든 시각과 일어난 시각으로 잔 시간 (0.5시간 단위). 자정을 넘겨도 된다 (23:30 → 07:00 = 7.5).
 * 두 시각이 같거나 15분도 안 되면 null
 */
export function sleepHoursFromTimes(bed: string, wake: string): number | null {
  const gap = (timeToMin(wake) - timeToMin(bed) + DAY_MIN) % DAY_MIN;
  const hours = Math.round((gap / 60) * 2) / 2;
  return hours > 0 ? hours : null;
}

/** 두 시각의 차이 (분, −720~720): 자정을 사이에 둬도 가까운 쪽으로 */
export function circDiff(a: number, b: number): number {
  return ((((a - b) % DAY_MIN) + DAY_MIN + DAY_MIN / 2) % DAY_MIN) - DAY_MIN / 2;
}

/**
 * 시각들의 평균과 흩어진 정도 (분). 시계는 둥글어서 23:30과 00:30의 평균은 00:00이다.
 * 평균은 원 위의 평균(각도 벡터 합), 흩어진 정도는 평균에서 떨어진 분의 제곱평균제곱근
 */
export function clockStats(mins: number[]): { mean: number; spread: number } | null {
  if (!mins.length) return null;
  let x = 0, y = 0;
  for (const m of mins) {
    const a = (m / DAY_MIN) * 2 * Math.PI;
    x += Math.cos(a);
    y += Math.sin(a);
  }
  // 정반대로 흩어져 평균 방향이 없으면 첫 값을 기준으로 둔다
  const mean = Math.hypot(x, y) < 1e-9 ? mins[0] : ((((Math.atan2(y, x) / (2 * Math.PI)) * DAY_MIN) % DAY_MIN) + DAY_MIN) % DAY_MIN;
  const spread = Math.sqrt(mins.reduce((s, m) => s + circDiff(m, mean) ** 2, 0) / mins.length);
  return { mean: Math.round(mean) % DAY_MIN, spread: Math.round(spread) };
}

export interface BedtimeStats { n: number; mean: string; spread: number; from: string; to: string }

/** 기준일까지 잠든 시각을 적은 최근 n일의 평균과 흩어진 정도. 3일 미만이면 null */
export function bedtimeStats(h: HealthData, upTo: string, n = 7): BedtimeStats | null {
  const days = Object.keys(h.sleepDetail || {}).filter((d) => d <= upTo && h.sleepDetail[d]?.bed).sort().slice(-n);
  if (days.length < 3) return null;
  const st = clockStats(days.map((d) => timeToMin(h.sleepDetail[d].bed!)));
  if (!st) return null;
  return { n: days.length, mean: minToTime(st.mean), spread: st.spread, from: days[0], to: days[days.length - 1] };
}

/** 잠드는 시간 한 줄 요약 */
export function bedtimeText(s: BedtimeStats): { text: string; warn: boolean } {
  const warn = s.spread >= 45;
  return {
    text: warn
      ? `잠드는 시간이 들쭉날쭉해요: 평균 ${s.mean}, ±${s.spread}분`
      : `잠드는 시간이 고른 편이에요: 평균 ${s.mean}, ±${s.spread}분`,
    warn,
  };
}

export const QUALITY_LABEL = ['아주 나쁨', '나쁨', '보통', '좋음', '아주 좋음'];

// ---------- 영양제와 약 ----------
export function suppActiveOn(s: Supplement, date: string): boolean {
  if (s.createdOn && date < s.createdOn) return false;
  if (s.archivedOn && date >= s.archivedOn) return false;
  return true;
}

const timeRank = (t?: string) => {
  const i = (SUPP_TIMES as readonly string[]).indexOf(t || '');
  return i < 0 ? SUPP_TIMES.length : i;
};

/** 그날 챙길 항목: 아침, 점심, 저녁, 자기 전, 아무 때나 순서 */
export function suppFor(h: HealthData, date: string): Supplement[] {
  return (h.supplements || []).map((s, i) => ({ s, i })).filter(({ s }) => suppActiveOn(s, date))
    .sort((a, b) => timeRank(a.s.time) - timeRank(b.s.time) || a.i - b.i).map(({ s }) => s);
}

export const suppTaken = (h: HealthData, date: string, id: string): boolean => !!h.suppLog?.[date]?.includes(id);

/** 기준일까지 최근 days일 동안 챙긴 비율 (챙길 항목이 없으면 rate null) */
export function suppRate(h: HealthData, end: string, days = 7): { taken: number; due: number; rate: number | null } {
  let taken = 0, due = 0;
  for (const d of D.range(D.add(end, -(days - 1)), end)) {
    for (const s of suppFor(h, d)) {
      due++;
      if (suppTaken(h, d, s.id)) taken++;
    }
  }
  return { taken, due, rate: due ? taken / due : null };
}

// ---------- 유산소 ----------
/** km당 걸린 분 */
export const paceOf = (min: number, km: number): number | null => (km > 0 && min > 0 ? min / km : null);
/** 시속 km */
export const speedOf = (min: number, km: number): number | null => (km > 0 && min > 0 ? km / (min / 60) : null);

/** 6.5 → '6분 30초' */
export function fmtPace(minPerKm: number): string {
  let m = Math.floor(minPerKm);
  let s = Math.round((minPerKm - m) * 60);
  if (s === 60) { m++; s = 0; }
  return s ? `${m}분 ${s}초` : `${m}분`;
}

/** 걷기와 달리기는 페이스, 자전거는 속도. 거리가 없거나 다른 종류면 null */
export function cardioRate(e: Pick<CardioEntry, 'type' | 'min' | 'km'>): string | null {
  if (!e.km) return null;
  if (e.type === '걷기' || e.type === '달리기') {
    const p = paceOf(e.min, e.km);
    return p != null ? `km당 ${fmtPace(p)}` : null;
  }
  if (e.type === '자전거') {
    const v = speedOf(e.min, e.km);
    return v != null ? `시속 ${v.toFixed(1)}km` : null;
  }
  return null;
}

export const fmtKm = (v: number): string => String(Math.round(v * 100) / 100);

/** 입력을 검사해 기록 하나를 만든다. 틀리면 안내 문구 */
export function makeCardio(input: { type: unknown; min: unknown; km?: unknown }, id = uid()): { entry: CardioEntry } | { error: string } {
  if (!isCardioType(input.type)) return { error: '종류를 골라 주세요' };
  const minS = String(input.min ?? '').trim();
  const min = Number(minS);
  if (!minS || !Number.isFinite(min)) return { error: '운동한 시간을 입력해 주세요' };
  if (!Number.isInteger(min) || min < CARDIO_LIMITS.minMin || min > CARDIO_LIMITS.maxMin) return { error: `시간은 ${CARDIO_LIMITS.minMin}~${CARDIO_LIMITS.maxMin}분 사이 정수로 입력해 주세요` };
  const entry: CardioEntry = { id, type: input.type as CardioType, min };
  const kmS = String(input.km ?? '').trim();
  if (kmS) {
    const km = Number(kmS);
    if (!Number.isFinite(km) || km < 0 || km > CARDIO_LIMITS.maxKm) return { error: `거리는 0~${CARDIO_LIMITS.maxKm}km 사이로 입력해 주세요` };
    if (km > 0) entry.km = Math.round(km * 100) / 100;
  }
  return { entry };
}

/** 그 날이 든 월~일 주의 유산소 합계 */
export function weekCardio(h: HealthData, date: string): { start: string; end: string; min: number; km: number; count: number } {
  const start = D.weekStart(date);
  const end = D.add(start, 6);
  let min = 0, km = 0, count = 0;
  for (const d of D.range(start, end)) {
    for (const e of h.cardio?.[d] || []) {
      min += e.min;
      km += e.km || 0;
      count++;
    }
  }
  return { start, end, min, km: Math.round(km * 100) / 100, count };
}

/** 90분 → '1시간 30분' */
export const fmtMin = (m: number): string => fmtHours(m / 60);

// ---------- 컨디션 ----------
export interface DrinkSleep { text: string; tone?: 'good' | 'warn'; n: number }

/**
 * 같은 날 기록한 카페인(또는 음주)과 수면 시간을 짝지어, 마신 날과 안 마신 날의 평균 수면을 비교한다.
 * 짝지은 날이 7일 이상이고 양쪽에 2일 이상씩 있을 때만. 차이가 더 큰 쪽 하나만 돌려준다
 */
export function drinkSleepInsight(h: HealthData, todayStr = D.today(), days = 90): DrinkSleep | null {
  const range = D.range(D.add(todayStr, -(days - 1)), todayStr);
  const cands: (DrinkSleep & { gap: number })[] = [];
  for (const [key, label] of [['caffeine', '카페인을'], ['alcohol', '술을']] as const) {
    const yes: number[] = [], no: number[] = [];
    for (const d of range) {
      // 그날 마신 것은 그날 밤 잠에 영향을 준다. 수면은 일어난 날 기준으로 적으니 다음 날 수면과 견준다
      const v = h.condition?.[d]?.[key];
      const s = h.sleep?.[D.add(d, 1)];
      if (v == null || s == null) continue;
      (v > 0 ? yes : no).push(s);
    }
    const n = yes.length + no.length;
    if (n < 7 || yes.length < 2 || no.length < 2) continue;
    const ay = yes.reduce((a, b) => a + b, 0) / yes.length;
    const an = no.reduce((a, b) => a + b, 0) / no.length;
    const gap = ay - an;
    const text = Math.abs(gap) < 0.25
      ? `${label} 마신 날과 안 마신 날 밤 수면 시간이 비슷해요 (${n}일 기록)`
      : `${label} 마신 날 밤엔 평균 ${fmtHours(ay)}, 안 마신 날 밤엔 ${fmtHours(an)} 잤어요 (${n}일 기록)`;
    cands.push({ text, tone: gap <= -0.25 ? 'warn' : undefined, n, gap: Math.abs(gap) });
  }
  if (!cands.length) return null;
  const best = cands.reduce((a, b) => (b.gap > a.gap ? b : a));
  return { text: best.text, tone: best.tone, n: best.n };
}
