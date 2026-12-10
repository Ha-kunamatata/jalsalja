// ════════════════════════════════════════════════════════
// money/ledgerClearPick.ts — 가계부 한꺼번에 지우기의 순수 계산
//  범위(달, 해, 전체)와 '불러온 것만'으로 지울 항목을 고르고, 지운 뒤 남는 가계부를 만든다.
// ════════════════════════════════════════════════════════
import type { LedgerData, LedgerItem } from '../types';

export type ClearScope = { kind: 'month'; y: number; m: number } | { kind: 'year'; y: number } | { kind: 'all' };

/** 날짜 키 앞부분 ('2026-12', '2026', '') */
export function scopePrefix(s: ClearScope): string {
  if (s.kind === 'month') return `${s.y}-${String(s.m + 1).padStart(2, '0')}`;
  if (s.kind === 'year') return String(s.y);
  return '';
}

export function scopeLabel(s: ClearScope): string {
  if (s.kind === 'month') return `${s.y}년 ${s.m + 1}월`;
  if (s.kind === 'year') return `${s.y}년 전체`;
  return '모든 기간';
}

export interface ClearPick {
  count: number;
  expense: number;
  income: number;
  /** 불러온 항목 수 (범위 안) */
  imported: number;
  /** 지운 뒤 가계부 */
  next: LedgerData;
  /** 지운 항목 (카드 사용액 다시 맞추기용) */
  removed: { date: string; item: LedgerItem }[];
}

export function pickClear(data: LedgerData, scope: ClearScope, onlyImported: boolean): ClearPick {
  const prefix = scopePrefix(scope);
  const next: LedgerData = {};
  const removed: ClearPick['removed'] = [];
  let expense = 0, income = 0, imported = 0;
  for (const [dk, items] of Object.entries(data || {})) {
    if (!Array.isArray(items)) continue;
    if (!dk.startsWith(prefix)) { next[dk] = items; continue; }
    const keep: LedgerItem[] = [];
    for (const it of items) {
      if (it.imp) imported++;
      if (onlyImported && !it.imp) { keep.push(it); continue; }
      removed.push({ date: dk, item: it });
      if (it.type === 'income') income += Number(it.amount) || 0; else expense += Number(it.amount) || 0;
    }
    if (keep.length) next[dk] = keep;
  }
  return { count: removed.length, expense, income, imported, next, removed };
}

/** 입력칸에 정확히 '삭제'를 적었는지 (앞뒤 공백은 봐준다) */
export function isDeleteWord(v: string | null | undefined): boolean {
  return (v || '').trim() === '삭제';
}
