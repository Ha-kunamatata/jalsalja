// ════════════════════════════════════════════════════════
// money/ledgerList.ts — 가계부 '내역' 목록 (순수 함수)
//  한 달 기록을 날짜별로 묶는다 (최근 날짜 먼저). 고정 항목도 그날에 넣는다.
//  검색어는 내용, 분류, 금액(숫자)에서 찾는다.
// ════════════════════════════════════════════════════════
import type { Entry, EntryType, LedgerData } from '../types';
import { fixedRowsForDate, ledgerFloorYm } from '../fixedSync';
import { NON_SPENDING } from '../insights';
import { entryCard, onCard } from '../cardLimit';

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
  /** 가계부 통장이 아닌 곳의 기록: 다른 통장(자산 ID) 또는 'card'(카드 명세서) */
  acct?: string;
  /** 고정 항목인데 실제 기록으로 이미 들어옴: 보여 주기만 하고 합계에는 안 센다 */
  settled?: { dk: string; name: string; amount: number } | null;
}

export interface ListGroup { dk: string; rows: ListRow[]; expense: number; income: number }

export interface MonthList { groups: ListGroup[]; expense: number; income: number; count: number }

const pad = (n: number) => String(n).padStart(2, '0');

/** 통장 거르기: '' 모두, 'ledger' 가계부 통장(고정 항목 포함), 그 밖엔 그 통장(자산 ID) 또는 'card' */
export function acctMatches(r: ListRow, acct: string): boolean {
  if (!acct) return true;
  if (acct === 'ledger') return !r.acct;
  return r.acct === acct;
}

/** 그 달 기록에 나오는 다른 통장들 (가계부 통장 말고) */
export function monthAccounts(ledger: LedgerData, year: number, month0: number): string[] {
  const prefix = `${year}-${pad(month0 + 1)}-`;
  const set = new Set<string>();
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (!dk.startsWith(prefix)) continue;
    for (const it of items || []) if (it.acct) set.add(it.acct);
  }
  return [...set];
}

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
  opts: { q?: string; filter?: ListFilter; acct?: string; card?: string; cards?: ReadonlySet<string> } = {},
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
      rows.push({ kind: 'L', id: it.id, dk, type: it.type, name: it.memo?.trim() || it.category || '기타', category: it.category || '기타', amount, cardId: it.cardId, ...(it.acct ? { acct: it.acct } : {}) });
    }
    for (const { e, settled } of fixedRowsForDate(entries, ledger, dk, floor)) {
      rows.push({
        kind: 'F', id: e.id, dk, type: e.type, name: e.name || e.category, category: e.category || '기타', amount: Number(e.amount) || 0, cardId: entryCard(e) || null,
        settled: settled ? { dk: settled.dk, name: settled.item.memo?.trim() || settled.item.category || '', amount: settled.amount } : null,
      });
    }
    const shown = rows.filter((r) => (filter === 'all' || r.type === filter) && rowMatches(r, q) && acctMatches(r, opts.acct || '') && onCard(r, opts.card || '', opts.cards || new Set()));
    if (!shown.length) continue;
    const counted = shown.filter((r) => !r.settled);
    const ge = counted.filter((r) => r.type === 'expense' && !(r.kind === 'L' && NON_SPENDING.has(r.category))).reduce((s, r) => s + r.amount, 0);
    const gi = counted.filter((r) => r.type === 'income' && !(r.kind === 'L' && r.category === '이체')).reduce((s, r) => s + r.amount, 0);
    expense += ge; income += gi; count += shown.length;
    groups.push({ dk, rows: shown, expense: ge, income: gi });
  }
  return { groups, expense, income, count };
}

/** 실제 기록으로 들어온 고정 항목 설명 (예: '12월 10일 DKT11월수당 30.6만원으로 들어와서 따로 세지 않아요') */
export function settledNote(s: { dk: string; name: string; amount: number }, type: EntryType): string {
  const d = `${Number(s.dk.slice(5, 7))}월 ${Number(s.dk.slice(8, 10))}일`;
  const man = s.amount >= 10000 ? `${(Math.round(s.amount / 1000) / 10).toLocaleString('ko-KR')}만원` : `${s.amount.toLocaleString('ko-KR')}원`;
  return `${d} '${s.name}' ${man}${type === 'income' ? '으로 들어와서' : '으로 나가서'} 따로 세지 않아요`;
}
