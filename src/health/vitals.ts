// 심박과 혈압 계산 — 순수 함수만 둔다 (테스트 대상)
import * as D from './date';
import { VITAL_LIMITS, type DayVitals, type HealthData } from './model';

/** 대한고혈압학회 진료지침의 혈압 분류 (낮은 단계부터) */
export const BP_LABELS = ['정상', '주의혈압', '고혈압 전단계', '고혈압'] as const;
export type BpLabel = typeof BP_LABELS[number];

/**
 * 혈압 분류: 수축기와 이완기를 각각 나눈 뒤 더 높은 단계를 쓴다.
 * 정상 <120 그리고 <80, 주의혈압 120~129 그리고 <80, 고혈압 전단계 130~139 또는 80~89, 고혈압 ≥140 또는 ≥90
 */
export function classifyBP(sys: number, dia: number): { level: number; label: BpLabel } {
  const s = sys < 120 ? 0 : sys < 130 ? 1 : sys < 140 ? 2 : 3;
  const d = dia < 80 ? 0 : dia < 90 ? 2 : 3; // 이완기에는 주의혈압 구간이 없다
  const level = Math.max(s, d);
  return { level, label: BP_LABELS[level] };
}

export const BP_NOTE = '대한고혈압학회 기준으로 나눈 참고용 분류예요. 진단이 아니니 걱정되면 여러 번 재 보고 의료진과 상의해 주세요.';

/** 입력을 검사해 하루치를 만든다. 모두 비우면 vitals: null (기록 지우기) */
export function makeVitals(input: { hr?: unknown; sys?: unknown; dia?: unknown }): { vitals: DayVitals | null } | { error: string } {
  const L = VITAL_LIMITS;
  const str = (v: unknown) => String(v ?? '').trim();
  const hrS = str(input.hr), sysS = str(input.sys), diaS = str(input.dia);
  const intIn = (s: string, min: number, max: number) => {
    const n = Number(s);
    return Number.isInteger(n) && n >= min && n <= max ? n : null;
  };
  const out: DayVitals = {};
  if (hrS) {
    const hr = intIn(hrS, L.hrMin, L.hrMax);
    if (hr == null) return { error: `심박은 ${L.hrMin}~${L.hrMax} 사이 정수로 입력해 주세요` };
    out.hr = hr;
  }
  if (sysS || diaS) {
    if (!sysS || !diaS) return { error: '혈압은 수축기와 이완기를 함께 입력해 주세요' };
    const sys = intIn(sysS, L.sysMin, L.sysMax);
    if (sys == null) return { error: `수축기 혈압은 ${L.sysMin}~${L.sysMax} 사이 정수로 입력해 주세요` };
    const dia = intIn(diaS, L.diaMin, L.diaMax);
    if (dia == null) return { error: `이완기 혈압은 ${L.diaMin}~${L.diaMax} 사이 정수로 입력해 주세요` };
    if (sys <= dia) return { error: '수축기 혈압이 이완기 혈압보다 높아야 해요' };
    out.sys = sys;
    out.dia = dia;
  }
  return { vitals: Object.keys(out).length ? out : null };
}

const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (v: number) => Math.round(v * 10) / 10;

export interface HrTrend { first: number; second: number; change: number }
export interface VitalsStats {
  days: number;
  hr: { avg: number; n: number } | null;
  bp: { sys: number; dia: number; n: number; level: number; label: BpLabel } | null;
  hrTrend: HrTrend | null;
}

/**
 * 기준일까지 최근 days일의 평균. 심박 추세는 기간을 앞뒤 절반으로 나눠 평균을 견준다
 * (양쪽에 2번 이상 잰 기록이 있을 때만)
 */
export function vitalsStats(h: HealthData, end = D.today(), days = 30): VitalsStats {
  const range = D.range(D.add(end, -(days - 1)), end);
  const firstLen = days - Math.floor(days / 2);
  const hrs: number[] = [], sys: number[] = [], dia: number[] = [];
  const firstHr: number[] = [], secondHr: number[] = [];
  range.forEach((d, i) => {
    const v = h.vitals?.[d];
    if (!v) return;
    if (v.hr != null) {
      hrs.push(v.hr);
      (i < firstLen ? firstHr : secondHr).push(v.hr);
    }
    if (v.sys != null && v.dia != null) { sys.push(v.sys); dia.push(v.dia); }
  });
  const hrAvg = avgOf(hrs);
  const sysAvg = avgOf(sys), diaAvg = avgOf(dia);
  let bp: VitalsStats['bp'] = null;
  if (sysAvg != null && diaAvg != null) {
    const s = Math.round(sysAvg), d = Math.round(diaAvg);
    bp = { sys: s, dia: d, n: sys.length, ...classifyBP(s, d) };
  }
  let hrTrend: HrTrend | null = null;
  if (firstHr.length >= 2 && secondHr.length >= 2) {
    const a = avgOf(firstHr)!, b = avgOf(secondHr)!;
    hrTrend = { first: r1(a), second: r1(b), change: r1(b - a) };
  }
  return { days, hr: hrAvg != null ? { avg: Math.round(hrAvg), n: hrs.length } : null, bp, hrTrend };
}

/** 안정시 심박 추세 한 줄 (앞 절반과 뒤 절반 비교) */
export function hrTrendText(t: HrTrend): { text: string; tone?: 'good' | 'warn' } {
  const c = t.change;
  if (Math.abs(c) < 1) return { text: `안정시 심박이 앞뒤 기간 모두 비슷해요 (평균 ${Math.round(t.first)}에서 ${Math.round(t.second)}bpm)` };
  const amount = Math.abs(c).toFixed(1).replace(/\.0$/, '');
  if (c < 0) return { text: `안정시 심박이 앞 기간보다 평균 ${amount}bpm 낮아졌어요`, tone: 'good' };
  return { text: `안정시 심박이 앞 기간보다 평균 ${amount}bpm 높아졌어요. 잠, 피로, 카페인도 함께 살펴보세요`, tone: c >= 5 ? 'warn' : undefined };
}
