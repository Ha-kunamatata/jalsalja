/**
 * 예금, 적금 만기 계산 (한국 은행 상품 기준 어림).
 *
 * - 예금 단리: 원금 × 연이율 × 예치 일수 / 365
 * - 예금 월복리: 원금 × ((1 + 연이율/12)^개월 − 1)
 * - 적금(정액 적립) 단리: 월 납입액 × 연이율/12 × n(n+1)/2  (첫 달 돈은 n개월, 마지막 달 돈은 1개월 이자를 받는다)
 * - 적금 월복리: 월 납입액 × Σ_{k=1..n} ((1 + 연이율/12)^k − 1)
 * - 세금: 일반 15.4% (소득세 14% + 지방소득세 1.4%), 세금우대 9.5% (9% + 농특세 0.5%), 비과세 0%.
 *   세목마다 10원 아래는 버린다 (원천징수 방식)
 */
import type { Asset } from './types';

export type SavKind = 'deposit' | 'installment';
export type TaxKind = 'normal' | 'favored' | 'free';

export const TAX_PARTS: Record<TaxKind, number[]> = {
  normal: [0.14, 0.014],
  favored: [0.09, 0.005],
  free: [],
};
export const TAX_LABEL: Record<TaxKind, string> = { normal: '일반과세 15.4%', favored: '세금우대 9.5%', free: '비과세' };

export interface SavingsInfo {
  kind: SavKind;
  /** 낸 원금 (만기까지) */
  principal: number;
  /** 세전 이자 */
  interest: number;
  tax: number;
  /** 세후 만기 수령액 */
  payout: number;
  /** 만기까지 남은 날 (지났으면 음수) */
  daysLeft: number;
  /** 가입부터 만기까지 개월 수 */
  months: number;
  /** 적금: 오늘까지 냈어야 하는 돈 (가입한 달 포함) */
  paidSoFar?: number;
}

const DAY = 86_400_000;
const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const at = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

/** 두 날짜 사이 개월 수 (만기일의 날짜가 가입일보다 앞이면 한 달 덜 찬 것으로) */
export function monthsBetween(start: string, end: string): number {
  const a = at(start), b = at(end);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m--;
  return Math.max(0, m);
}

export function daysBetween(start: string, end: string): number {
  return Math.round((at(end).getTime() - at(start).getTime()) / DAY);
}

export function withholdTax(interest: number, kind: TaxKind): number {
  return TAX_PARTS[kind].reduce((s, r) => s + Math.floor((interest * r) / 10) * 10, 0);
}

export interface SavingsInput {
  kind: SavKind;
  /** 예금: 맡긴 돈 */
  amount: number;
  /** 적금: 월 납입액 */
  monthly?: number;
  /** 연 % */
  rate: number;
  start: string;
  maturity: string;
  compound?: boolean;
  tax?: TaxKind;
}

export function savingsCalc(inp: SavingsInput, today: string): SavingsInfo | null {
  if (!isDate(inp.start) || !isDate(inp.maturity) || inp.maturity <= inp.start) return null;
  const rate = Number(inp.rate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 30) return null;
  const r = rate / 100, i = r / 12;
  const months = monthsBetween(inp.start, inp.maturity);
  const tax = inp.tax && TAX_PARTS[inp.tax] ? inp.tax : 'normal';
  let principal: number, interest: number, paidSoFar: number | undefined;
  if (inp.kind === 'installment') {
    const m = Math.round(Number(inp.monthly) || 0);
    if (!(m > 0) || months < 1) return null;
    principal = m * months;
    interest = !i ? 0
      : inp.compound ? m * (((1 + i) * ((1 + i) ** months - 1)) / i - months)
        : (m * i * months * (months + 1)) / 2;
    const done = today < inp.start ? 0 : Math.min(months, monthsBetween(inp.start, today) + 1);
    paidSoFar = m * done;
  } else {
    const p = Math.round(Number(inp.amount) || 0);
    if (!(p > 0)) return null;
    principal = p;
    interest = inp.compound ? p * ((1 + i) ** months - 1) : (p * r * daysBetween(inp.start, inp.maturity)) / 365;
  }
  interest = Math.floor(interest);
  const t = withholdTax(interest, tax);
  return {
    kind: inp.kind,
    principal,
    interest,
    tax: t,
    payout: principal + interest - t,
    daysLeft: daysBetween(today, inp.maturity),
    months,
    ...(paidSoFar != null ? { paidSoFar } : {}),
  };
}

/** 자산에서 바로 계산 (적금/예금 유형이고 정보가 다 있을 때만) */
export function assetSavings(a: Asset, today: string): SavingsInfo | null {
  if (a.type !== 'savings' || !a.savKind || !a.start || !a.maturity || a.rate == null) return null;
  return savingsCalc({
    kind: a.savKind, amount: a.amount, monthly: a.monthly, rate: a.rate,
    start: a.start, maturity: a.maturity, compound: !!a.compound, tax: a.taxKind,
  }, today);
}

/** 자동으로 맞추는 적금: 금액 = 오늘까지 냈어야 하는 돈. 바뀐 게 있으면 true */
export function syncSavingsAssets(assets: Asset[] | null | undefined, today: string): boolean {
  let changed = false;
  for (const a of assets || []) {
    if (!a.autoPaid || a.savKind !== 'installment') continue;
    const r = assetSavings(a, today);
    if (!r || r.paidSoFar == null || r.paidSoFar === a.amount) continue;
    a.amount = r.paidSoFar;
    changed = true;
  }
  return changed;
}

/** 잔고 예측에 넣을 만기 수령액: 가계부 통장으로 받는다고 한 것 중 아직 안 받은 것 */
export function maturityInflows(
  assets: Asset[] | null | undefined,
  ledger: Record<string, { type: string; amount: number }[]> | null | undefined,
  today: string,
): { assetId: string; name: string; date: string; amount: number }[] {
  const out: { assetId: string; name: string; date: string; amount: number }[] = [];
  for (const a of assets || []) {
    if (!a.toLedger || !a.maturity || a.maturity < today) continue;
    const r = assetSavings(a, today);
    if (!r) continue;
    // 만기 앞뒤 7일 안에 비슷한 수입(5% 안)이 이미 적혀 있으면 받은 것으로 본다
    const got = Object.entries(ledger || {}).some(([dk, items]) =>
      Math.abs(daysBetween(dk, a.maturity!)) <= 7 && (items || []).some((it) => it.type === 'income' && Math.abs((Number(it.amount) || 0) - r.payout) <= r.payout * 0.05));
    if (got) continue;
    out.push({ assetId: a.id, name: a.name, date: a.maturity, amount: r.payout });
  }
  return out;
}
