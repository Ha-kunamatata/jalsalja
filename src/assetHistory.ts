// ════════════════════════════════════════════════════════
// assetHistory.ts — 자산별 금액 기록과 자산 화면 계산
//  금액이 바뀔 때마다 {날짜, 금액}을 남겨 한 달 전과 비교하고, 오래 안 고친 자산을 알려 준다.
// ════════════════════════════════════════════════════════
import type { Asset } from './types';
import { ASSET_TYPES } from './assets';

export interface AssetPoint { d: string; v: number }
export type AssetWithHistory = Asset & { history?: AssetPoint[]; checkedAt?: string };

/** 자산 하나에 남기는 기록 수 (한 달에 몇 번 고쳐도 2년쯤은 남는다) */
export const HISTORY_MAX = 60;

const DAY = 86_400_000;
const toMs = (dk: string) => Date.UTC(Number(dk.slice(0, 4)), Number(dk.slice(5, 7)) - 1, Number(dk.slice(8, 10)));
export const daysBetween = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY);
export const shiftDay = (dk: string, n: number) => new Date(toMs(dk) + n * DAY).toISOString().slice(0, 10);

const validPoints = (a: AssetWithHistory): AssetPoint[] =>
  (Array.isArray(a.history) ? a.history : []).filter((p) => p && typeof p.d === 'string' && p.d.length === 10 && Number.isFinite(p.v));

/** 금액이 마지막 기록과 다르면 남긴다. 같은 날 여러 번 바뀌면 그날 마지막 금액만 둔다. 바뀌었으면 true */
export function recordAssetValue(a: AssetWithHistory, dk: string, v = Number(a.amount) || 0): boolean {
  const pts = validPoints(a);
  const last = pts[pts.length - 1];
  if (last && last.v === v) { a.history = pts; return false; }
  if (last && last.d === dk) pts[pts.length - 1] = { d: dk, v };
  else if (last && last.d > dk) return false; // 기기 날짜가 뒤로 갔을 때는 기록을 흐트러뜨리지 않는다
  else pts.push({ d: dk, v });
  // 같은 날 되돌려서 바로 앞 기록과 같아졌으면 하나로 합친다
  if (pts.length >= 2 && pts[pts.length - 2].v === pts[pts.length - 1].v) pts.pop();
  a.history = pts.slice(-HISTORY_MAX);
  return true;
}

/** 모든 자산의 지금 금액을 기록에 맞춘다 (가계부 연동, 적금 자동처럼 알아서 바뀐 것도) */
export function trackAssetHistory(assets: AssetWithHistory[] | null | undefined, dk: string): void {
  for (const a of assets || []) if (a) recordAssetValue(a, dk);
}

/** 내가 직접 금액을 확인했다고 적는다 (빠른 업데이트, 수정 화면) */
export function markChecked(a: AssetWithHistory, dk: string, v: number): void {
  a.amount = v;
  recordAssetValue(a, dk, v);
  a.checkedAt = dk;
}

/** dk 날짜에 이 자산이 얼마였나 (그날 이전 마지막 기록). 기록이 없으면 null */
export function valueAt(a: AssetWithHistory, dk: string): number | null {
  let v: number | null = null;
  for (const p of validPoints(a)) { if (p.d <= dk) v = p.v; else break; }
  return v;
}

/** 한 달(days일) 전보다 얼마 달라졌나. 그때 기록이 없으면 null */
export function assetChange(a: AssetWithHistory, today: string, days = 30): { delta: number; from: number; since: string } | null {
  const since = shiftDay(today, -days);
  const from = valueAt(a, since);
  if (from == null) return null;
  return { delta: (Number(a.amount) || 0) - from, from, since };
}

/** 알아서 금액이 맞춰지는 자산은 손으로 고칠 필요가 없다 */
export const isAutoAsset = (a: Asset) => a.link === 'ledger' || (a.type === 'savings' && a.savKind === 'installment' && !!a.autoPaid);

/** 이 유형은 며칠 지나면 금액을 다시 확인하라고 하나 (부동산은 자주 안 바뀐다) */
const STALE_AFTER: Record<string, number> = { bank: 30, cash: 30, investment: 30, crypto: 14, savings: 60, real_estate: 365, other: 90 };

/** 금액을 마지막으로 확인한 지 오래됐으면 며칠 지났는지, 아니면 null */
export function staleDays(a: AssetWithHistory, today: string): number | null {
  if (isAutoAsset(a)) return null;
  const pts = validPoints(a);
  const seen = [a.checkedAt, pts[pts.length - 1]?.d].filter((x): x is string => typeof x === 'string' && x.length === 10).sort().pop();
  if (!seen) return null;
  const n = daysBetween(seen, today);
  return n >= (STALE_AFTER[a.type] ?? 30) ? n : null;
}

/** 자산 화면 목록: 유형별로 묶고 합계를 낸다 (큰 묶음 먼저, 묶음 안에서는 큰 금액 먼저) */
export function groupAssets(assets: Asset[] | null | undefined): { type: string; label: string; total: number; items: Asset[] }[] {
  const map = new Map<string, Asset[]>();
  for (const a of assets || []) {
    const t = ASSET_TYPES[a.type] ? a.type : 'other';
    if (!map.has(t)) map.set(t, []);
    map.get(t)!.push(a);
  }
  return [...map.entries()].map(([type, items]) => ({
    type,
    label: ASSET_TYPES[type].label,
    total: items.reduce((s, a) => s + (Number(a.amount) || 0), 0),
    items: [...items].sort((x, y) => (Number(y.amount) || 0) - (Number(x.amount) || 0)),
  })).sort((x, y) => y.total - x.total);
}

/** 유형을 고르면 용도를 알아서 골라 준다 */
export function suggestPurpose(type: string): string {
  return ({ bank: '생활비', cash: '생활비', savings: '저축', investment: '투자금', crypto: '투자금' } as Record<string, string>)[type] || '자유';
}

/** 순자산이 지난달 기록보다 얼마 달라졌나 */
export function netWorthChange(series: { ym: number; net: number }[], ym: number): { delta: number; prevYm: number } | null {
  const cur = series.find((s) => s.ym === ym);
  const prev = [...series].filter((s) => s.ym < ym).pop();
  if (!cur || !prev) return null;
  return { delta: cur.net - prev.net, prevYm: prev.ym };
}

/** 한꺼번에 업데이트: 입력한 금액 중 바뀐 것만 적용한다. 바뀐 자산 수 */
export function applyBulkUpdate(assets: AssetWithHistory[], values: Record<string, number>, dk: string): number {
  let n = 0;
  for (const a of assets) {
    if (!(a.id in values) || isAutoAsset(a)) continue;
    const v = values[a.id];
    if (!Number.isFinite(v)) continue;
    if (v !== (Number(a.amount) || 0)) n++;
    markChecked(a, dk, v);
  }
  return n;
}
