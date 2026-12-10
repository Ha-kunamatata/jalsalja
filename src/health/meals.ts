// 식사와 단백질 계산 — 순수 함수만 둔다 (테스트 대상)
import * as D from './date';
import { MEALS, MEAL_LIMITS, type DayMeals, type HealthData, type Meal } from './model';

/** 단백질 목표를 따로 정하지 않았고 체중 기록도 없을 때 쓰는 값 (g) */
export const DEFAULT_PROTEIN_GOAL = 60;
/** 체중 1kg당 단백질 g */
export const PROTEIN_PER_KG = 1.2;

/** 기준일까지 가장 최근 체중 */
export function latestWeight(h: HealthData, upTo = D.today()): number | null {
  let best: string | null = null;
  for (const [d, w] of Object.entries(h.weights)) {
    if (d <= upTo && Number.isFinite(+w) && +w > 0 && (best == null || d > best)) best = d;
  }
  return best ? +h.weights[best] : null;
}

/** 하루 단백질 목표: 직접 정한 값, 없으면 최근 체중 × 1.2, 체중도 없으면 60g */
export function proteinGoal(h: HealthData, upTo = D.today()): { goal: number; auto: boolean; weight: number | null } {
  const set = h.profile.proteinGoal;
  if (set != null && Number.isFinite(set) && set >= MEAL_LIMITS.goalMin && set <= MEAL_LIMITS.goalMax) {
    return { goal: Math.round(set), auto: false, weight: null };
  }
  const w = latestWeight(h, upTo);
  if (w != null) {
    const g = Math.round(w * PROTEIN_PER_KG);
    return { goal: Math.max(MEAL_LIMITS.goalMin, Math.min(MEAL_LIMITS.goalMax, g)), auto: true, weight: w };
  }
  return { goal: DEFAULT_PROTEIN_GOAL, auto: true, weight: null };
}

const tidy = (m: DayMeals): DayMeals | null => {
  const out: DayMeals = {};
  if (m.meals?.length) out.meals = MEALS.filter((x) => m.meals!.includes(x));
  if (m.protein != null) out.protein = m.protein;
  return Object.keys(out).length ? out : null;
};

/** 끼니 하나를 켜고 끈다. 남길 게 없으면 null */
export function toggleMeal(day: DayMeals | undefined, meal: Meal): DayMeals | null {
  const set = new Set(day?.meals || []);
  if (set.has(meal)) set.delete(meal); else set.add(meal);
  return tidy({ ...day, meals: [...set] });
}

export const clampProtein = (v: number): number => Math.max(0, Math.min(MEAL_LIMITS.protein, Math.round(v)));

/**
 * 단백질을 5g씩 더하거나 뺀다. 5의 배수가 아니면 가까운 5g 칸으로 맞춰 움직인다 (83 → 85, 83 → 80).
 * 기록 전에 빼면 그대로, 0g에서 한 번 더 빼면 기록을 지운다. 남길 게 없으면 null
 */
export function stepProtein(day: DayMeals | undefined, n: number, step = MEAL_LIMITS.step): DayMeals | null {
  const cur = day?.protein;
  const out: DayMeals = { ...day };
  if (cur == null && n < 0) return tidy(out);
  if (cur === 0 && n < 0) {
    delete out.protein;
    return tidy(out);
  }
  const base = cur ?? 0;
  const snapped = n > 0 ? Math.floor(base / step) * step : Math.ceil(base / step) * step;
  out.protein = clampProtein(snapped + n * step);
  return tidy(out);
}

/** 단백질을 직접 넣는다 (null이면 단백질 기록만 지운다). 남길 게 없으면 null */
export function setProtein(day: DayMeals | undefined, v: number | null): DayMeals | null {
  const out: DayMeals = { ...day };
  if (v == null) delete out.protein; else out.protein = clampProtein(v);
  return tidy(out);
}

/** 직접 입력한 단백질 값 검사. 비우면 기록을 지운다 (protein: null) */
export function parseProtein(raw: unknown): { protein: number | null } | { error: string } {
  const s = String(raw ?? '').trim();
  if (!s) return { protein: null };
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > MEAL_LIMITS.protein) return { error: `단백질은 0~${MEAL_LIMITS.protein}g 사이로 입력해 주세요` };
  return { protein: Math.round(n) };
}

/** 단백질 목표 입력 검사. 비우면 자동 계산 (goal: null) */
export function parseProteinGoal(raw: unknown): { goal: number | null } | { error: string } {
  const s = String(raw ?? '').trim();
  if (!s) return { goal: null };
  const n = Number(s);
  if (!Number.isFinite(n) || n < MEAL_LIMITS.goalMin || n > MEAL_LIMITS.goalMax) {
    return { error: `단백질 목표는 ${MEAL_LIMITS.goalMin}~${MEAL_LIMITS.goalMax}g 사이로 입력해 주세요` };
  }
  return { goal: Math.round(n) };
}

/** 기준일까지 최근 days일 중 단백질을 적은 날의 평균과 목표 대비 비율 */
export function proteinAvg(h: HealthData, end = D.today(), days = 7): { avg: number | null; n: number; goal: number; rate: number | null } {
  const vals = D.range(D.add(end, -(days - 1)), end).map((d) => h.meals?.[d]?.protein).filter((x): x is number => x != null);
  const goal = proteinGoal(h, end).goal;
  const avg = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  return { avg, n: vals.length, goal, rate: avg != null ? avg / goal : null };
}

/** 최근 days일 중 끼니를 하나라도 적은 날만 세서, 그중 아침을 거른 날 */
export function breakfastSkips(h: HealthData, end = D.today(), days = 14): { skipped: number; counted: number } {
  let skipped = 0, counted = 0;
  for (const d of D.range(D.add(end, -(days - 1)), end)) {
    const m = h.meals?.[d]?.meals;
    if (!m?.length) continue;
    counted++;
    if (!m.includes('아침')) skipped++;
  }
  return { skipped, counted };
}
