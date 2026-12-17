// ════════════════════════════════════════════════════════
// monthSpend.ts — 한 달 지출을 어디에 썼는지 (통계 화면)
//  getMonthCashflow와 같은 기준: 그 달의 고정 지출 + 카드 변동 지출 + 가계부 지출.
//  예전 통계는 고정 지출만 세서, 가계부로 쓴 돈이 카테고리와 TOP 목록에서 빠졌다.
// ════════════════════════════════════════════════════════
import type { Entry, LedgerData } from './types';
import { NON_SPENDING, isFixedSpend } from './insights';
import { fixedToCount, ledgerFloorYm } from './fixedSync';

export interface SpendLine {
  /** 'L' 가계부 기록, 'F' 고정 지출, 'C' 카드 변동 지출 */
  kind: 'L' | 'F' | 'C';
  name: string;
  category: string;
  amount: number;
  /** 가계부 기록이면 날짜 키, 고정 지출이면 매월 며칠 */
  dk?: string;
  day?: number;
  id?: string;
}

export const CARD_EXTRA_CAT = '카드 대금';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * 카드 관리에 적은 그 달 카드값 중 가계부에 이미 적힌 카드 지출을 뺀 나머지 (모든 카드).
 * 가계부에서 카드로 적으면 카드값이 저절로 채워지므로, 빼지 않으면 같은 돈을 두 번 센다.
 */
export function cardExtra(cardData: Record<string, Record<string, number>> | null | undefined, ledgerData: LedgerData, ym: number): number {
  const cd = cardData?.[String(ym)] || {};
  const prefix = `${Math.floor(ym / 100)}-${pad(ym % 100)}-`;
  const onLedger: Record<string, number> = {};
  // 불러온 카드 명세서(acct = 'card')는 어느 카드인지 모르니 전체 카드값에서 뺀다
  let statement = 0;
  for (const [dk, items] of Object.entries(ledgerData || {})) {
    if (!dk.startsWith(prefix)) continue;
    for (const it of items || []) {
      if (it.type !== 'expense') continue;
      if (it.cardId) onLedger[it.cardId] = (onLedger[it.cardId] || 0) + (Number(it.amount) || 0);
      else if (it.acct === 'card') statement += Number(it.amount) || 0;
    }
  }
  let sum = 0;
  for (const [id, v] of Object.entries(cd)) sum += Math.max(0, (Number(v) || 0) - (onLedger[id] || 0));
  return Math.max(0, sum - statement);
}

/** 그 달에 돈이 나간 줄 전부 (큰 순서) */
export function monthSpendLines(
  entries: Entry[],
  ledgerData: LedgerData,
  year: number,
  month: number,
  cardData: Record<string, Record<string, number>> = {},
): SpendLine[] {
  const ym = year * 100 + month + 1;
  const prefix = `${year}-${pad(month + 1)}-`;
  const lines: SpendLine[] = [];
  // 실제 기록으로 이미 나간 고정 항목은 기록 쪽(아래 'L')으로만 센다
  for (const e of fixedToCount(entries, ledgerData, ym, ledgerFloorYm(ledgerData))) {
    if (!isFixedSpend(e)) continue; // 적금 같은 '저축'은 쓴 돈이 아니다
    lines.push({ kind: 'F', name: e.name || e.category, category: e.category || '기타', amount: e.amount, day: e.day, id: e.id });
  }
  const card = cardExtra(cardData, ledgerData, ym);
  if (card > 0) lines.push({ kind: 'C', name: CARD_EXTRA_CAT, category: CARD_EXTRA_CAT, amount: card });
  for (const [dk, items] of Object.entries(ledgerData || {})) {
    if (!dk.startsWith(prefix)) continue;
    for (const it of items || []) {
      if (it.type !== 'expense' || NON_SPENDING.has(it.category) || !(it.amount > 0)) continue;
      lines.push({ kind: 'L', name: it.memo?.trim() || it.category || '기타', category: it.category || '기타', amount: it.amount, dk, id: it.id });
    }
  }
  return lines.sort((a, b) => b.amount - a.amount);
}

/** 카테고리별 합계, 큰 순서. 합계는 줄 합과 같다 */
export function monthCategoryTotals(lines: SpendLine[]): { cats: [string, number][]; total: number } {
  const m = new Map<string, number>();
  for (const l of lines) m.set(l.category, (m.get(l.category) || 0) + l.amount);
  const cats = [...m.entries()].sort((a, b) => b[1] - a[1]);
  return { cats, total: cats.reduce((s, [, v]) => s + v, 0) };
}
