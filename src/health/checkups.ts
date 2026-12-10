// 건강검진 결과 계산 — 순수 함수만 둔다 (테스트 대상)
import * as D from './date';
import { CHECKUP_KEYS, CHECKUP_LIMITS, type Checkup, type CheckupKey, type HealthData } from './model';

/** 화면에 보여 줄 순서와 이름, 단위 */
export const CHECKUP_ITEMS: { key: CheckupKey; label: string; unit: string; ph: string }[] = [
  { key: 'glucose', label: '공복혈당', unit: 'mg/dL', ph: '95' },
  { key: 'tchol', label: '총콜레스테롤', unit: 'mg/dL', ph: '180' },
  { key: 'ldl', label: 'LDL 콜레스테롤', unit: 'mg/dL', ph: '110' },
  { key: 'hdl', label: 'HDL 콜레스테롤', unit: 'mg/dL', ph: '55' },
  { key: 'tg', label: '중성지방', unit: 'mg/dL', ph: '120' },
  { key: 'ast', label: 'AST', unit: 'U/L', ph: '25' },
  { key: 'alt', label: 'ALT', unit: 'U/L', ph: '25' },
  { key: 'hb', label: '헤모글로빈', unit: 'g/dL', ph: '14.0' },
];
export const itemOf = (k: CheckupKey) => CHECKUP_ITEMS.find((x) => x.key === k)!;

/**
 * 판정 기준표 (국가건강검진 결과지에서 흔히 쓰는 참고치를 따름)
 *  - high: 높을수록 나쁜 항목. 값 < normal 이면 정상, 값 < caution 이면 경계, 그 위는 주의
 *    공복혈당 100 미만 정상, 100~125 경계(공복혈당장애), 126 이상 주의
 *    총콜레스테롤 200 미만, 200~239, 240 이상 / LDL 130 미만, 130~159, 160 이상
 *    중성지방 150 미만, 150~199, 200 이상 / AST, ALT 40 이하, 41~80, 80 초과 (정수라 41 미만 = 40 이하)
 *  - low: 낮을수록 나쁜 항목. 값 >= normal 이면 정상, 값 >= caution 이면 경계, 그 아래는 주의
 *    HDL 60 이상 정상, 40~59 경계, 40 미만 주의
 *  - range: 범위 안이면 정상, 밖이면 경계. 헤모글로빈은 성별을 모르니 12~16.5를 쓴다
 */
export const CHECKUP_REF: Record<CheckupKey,
  { kind: 'high'; normal: number; caution: number } | { kind: 'low'; normal: number; caution: number } | { kind: 'range'; lo: number; hi: number }> = {
  glucose: { kind: 'high', normal: 100, caution: 126 },
  tchol: { kind: 'high', normal: 200, caution: 240 },
  ldl: { kind: 'high', normal: 130, caution: 160 },
  hdl: { kind: 'low', normal: 60, caution: 40 },
  tg: { kind: 'high', normal: 150, caution: 200 },
  ast: { kind: 'high', normal: 41, caution: 81 },
  alt: { kind: 'high', normal: 41, caution: 81 },
  hb: { kind: 'range', lo: 12, hi: 16.5 },
};

export const CHECKUP_LEVELS = ['정상', '경계', '주의'] as const;
export type CheckupLevel = typeof CHECKUP_LEVELS[number];

export const CHECKUP_NOTE = '참고용이에요. 결과지 판정과 의사 상담을 따르세요.';

/** 값 하나를 기준표로 나눈다. level 0 정상, 1 경계, 2 주의 */
export function classify(key: CheckupKey, v: number): { level: 0 | 1 | 2; label: CheckupLevel } {
  const r = CHECKUP_REF[key];
  let level: 0 | 1 | 2;
  if (r.kind === 'high') level = v < r.normal ? 0 : v < r.caution ? 1 : 2;
  else if (r.kind === 'low') level = v >= r.normal ? 0 : v >= r.caution ? 1 : 2;
  else level = v >= r.lo && v <= r.hi ? 0 : 1;
  return { level, label: CHECKUP_LEVELS[level] };
}

/** 정상 기준 한 줄 (예: '100 미만') */
export function refText(key: CheckupKey): string {
  const r = CHECKUP_REF[key];
  if (r.kind === 'high') return key === 'ast' || key === 'alt' ? `${r.normal - 1} 이하` : `${r.normal} 미만`;
  if (r.kind === 'low') return `${r.normal} 이상`;
  return `${r.lo}~${r.hi}`;
}

/** 경계나 주의일 때 덧붙일 말 */
export function levelNote(key: CheckupKey, level: number): string {
  if (key === 'glucose' && level === 1) return '공복혈당장애 구간이에요';
  if (key === 'glucose' && level === 2) return '당뇨병 진단 기준에 닿는 값이에요';
  if (key === 'hb' && level === 1) return '참고 범위를 벗어났어요';
  return '';
}

export const fmtValue = (key: CheckupKey, v: number): string =>
  CHECKUP_LIMITS[key].digits ? v.toFixed(CHECKUP_LIMITS[key].digits) : String(v);

/** 검진 날짜로 쓸 수 있는지 (2000년부터 오늘까지) */
export function checkDate(v: unknown, today = D.today()): { date: string } | { error: string } {
  const s = String(v ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || D.fmt(D.parse(s)) !== s) return { error: '검진 날짜를 넣어 주세요' };
  if (s > today) return { error: '검진 날짜는 오늘까지만 넣을 수 있어요' };
  if (s < '2000-01-01') return { error: '2000년 이후 날짜로 넣어 주세요' };
  return { date: s };
}

/** 입력을 검사해 한 번치를 만든다. 값이 하나도 없으면 에러 */
export function makeCheckup(input: Partial<Record<CheckupKey, unknown>>): { checkup: Checkup } | { error: string } {
  const out: Checkup = {};
  for (const it of CHECKUP_ITEMS) {
    const s = String(input[it.key] ?? '').replace(/,/g, '').trim();
    if (!s) continue;
    const L = CHECKUP_LIMITS[it.key];
    const n = Number(s);
    if (!Number.isFinite(n) || n < L.min || n > L.max) return { error: `${it.label} 값은 ${L.min}~${L.max} 사이로 넣어 주세요` };
    const f = 10 ** L.digits;
    out[it.key] = Math.round(n * f) / f;
  }
  if (!Object.keys(out).length) return { error: '검사 결과를 하나 이상 넣어 주세요' };
  return { checkup: out };
}

/** 검진 날짜 목록 (오래된 것부터) */
export const checkupDates = (h: HealthData): string[] => Object.keys(h.checkups || {}).sort();

/** 기준 날짜보다 앞선 검진 중 그 항목 값이 있는 가장 최근 것 */
export function prevValue(h: HealthData, key: CheckupKey, before: string): { date: string; value: number } | null {
  const dates = checkupDates(h).filter((d) => d < before);
  for (let i = dates.length - 1; i >= 0; i--) {
    const v = h.checkups[dates[i]][key];
    if (v != null) return { date: dates[i], value: v };
  }
  return null;
}

export interface CheckupChange { diff: number; text: string; better: boolean | null }

/** 지난 검진 대비 변화. 같으면 '변화 없음'. better는 좋아졌는지 (헤모글로빈처럼 방향이 없으면 null) */
export function changeOf(key: CheckupKey, cur: number, prev: number): CheckupChange {
  const digits = CHECKUP_LIMITS[key].digits;
  const f = 10 ** digits;
  const diff = Math.round((cur - prev) * f) / f;
  if (diff === 0) return { diff: 0, text: '변화 없음', better: null };
  const kind = CHECKUP_REF[key].kind;
  const better = kind === 'high' ? diff < 0 : kind === 'low' ? diff > 0 : null;
  return { diff, text: `${diff > 0 ? '↑' : '↓'} ${Math.abs(diff).toFixed(digits)}`, better };
}

/** 1년 뒤 같은 날 (2월 29일이면 2월 28일) */
export function oneYearLater(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const md = m === 2 && d === 29 ? '02-28' : date.slice(5);
  return `${y + 1}-${md}`;
}

/** 다음 검진 예정일: 마지막 검진에서 1년 뒤로 본다 */
export function nextCheckup(h: HealthData, today = D.today()): { last: string; due: string; days: number } | null {
  const dates = checkupDates(h).filter((d) => d <= today);
  const last = dates[dates.length - 1];
  if (!last) return null;
  const due = oneYearLater(last);
  return { last, due, days: D.diff(today, due) };
}

export function nextCheckupText(n: { days: number }): { text: string; overdue: boolean } {
  if (n.days > 0) return { text: `다음 검진까지 ${n.days}일`, overdue: false };
  if (n.days === 0) return { text: '오늘이 검진 1년째 되는 날이에요', overdue: true };
  return { text: `검진한 지 1년이 지났어요 (${-n.days}일 지남)`, overdue: true };
}
