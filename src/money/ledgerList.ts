// ════════════════════════════════════════════════════════
// money/ledgerList.ts — 가계부 '내역' 목록 (순수 함수)
//  한 달 기록을 날짜별로 묶는다 (최근 날짜 먼저). 고정 항목도 그날에 넣는다.
//  검색어는 내용, 분류, 금액(숫자)에서 찾는다.
// ════════════════════════════════════════════════════════
import type { Entry, EntryType, LedgerData } from '../types';
import { fixedForDate, ledgerFloorYm } from '../fixedSync';
import { NON_SPENDING } from '../insights';

export type ListFilter = 'all' | 'expense' | 'income';

export interface ListRow {
  /** 'L' 직접 쓴 기록, 'F' 고정 항목 */
  kind: 'L' | 'F';
  id: string;
  dk: string;
  type: EntryType;
  name: string;
  category: string;
  amount: number;
  cardId?: string | null;
}

export interface ListGroup { dk: string; rows: ListRow[]; expense: number; income: number }

export interface MonthList { groups: ListGroup[]; expense: number; income: number; count: number }

const pad = (n: number) => String(n).padStart(2, '0');

/** 검색어 맞추기: 띄어쓰기와 대소문자 무시, 숫자만 쓰면 금액에서도 찾는다 */
export function rowMatches(r: ListRow, q: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
  const nq = norm(q || '');
  if (!nq) return true;
  if (norm(r.name).includes(nq) || norm(r.category).includes(nq)) return true;
  const digits = nq.replace(/[,원]/g, '');
  return /^\d+$/.test(digits) && String(r.amount).includes(digits);
}

export function buildMonthList(
  entries: Entry[],
  ledger: LedgerData,
  year: number,
  month0: number,
  opts: { q?: string; filter?: ListFilter } = {},
): MonthList {
  const filter = opts.filter || 'all';
  const q = opts.q || '';
  const days = new Date(year, month0 + 1, 0).getDate();
  const floor = ledgerFloorYm(ledger);
  const groups: ListGroup[] = [];
  let expense = 0, income = 0, count = 0;
  for (let d = days; d >= 1; d--) {
    const dk = `${year}-${pad(month0 + 1)}-${pad(d)}`;
    const rows: ListRow[] = [];
    for (const it of ledger?.[dk] || []) {
      const amount = Number(it.amount) || 0;
      if (amount <= 0) continue;
      rows.push({ kind: 'L', id: it.id, dk, type: it.type, name: it.memo?.trim() || it.category || '기타', category: it.category || '기타', amount, cardId: it.cardId });
    }
    for (const e of fixedForDate(entries, dk, floor)) {
      rows.push({ kind: 'F', id: e.id, dk, type: e.type, name: e.name || e.category, category: e.category || '기타', amount: Number(e.amount) || 0 });
    }
    const shown = rows.filter((r) => (filter === 'all' || r.type === filter) && rowMatches(r, q));
    if (!shown.length) continue;
    const ge = shown.filter((r) => r.type === 'expense' && !(r.kind === 'L' && NON_SPENDING.has(r.category))).reduce((s, r) => s + r.amount, 0);
    const gi = shown.filter((r) => r.type === 'income' && !(r.kind === 'L' && r.category === '이체')).reduce((s, r) => s + r.amount, 0);
    expense += ge; income += gi; count += shown.length;
    groups.push({ dk, rows: shown, expense: ge, income: gi });
  }
  return { groups, expense, income, count };
}
