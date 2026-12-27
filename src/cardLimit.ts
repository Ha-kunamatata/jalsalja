/**
 * 카드별로 모아 보기와 카드 한도.
 *  - 한도는 내가 정한 '이 카드로 한 달(1일~말일)에 쓸 돈'이다. 카드사 이용 한도가 아니다.
 *  - 쓴 돈은 가계부의 이 카드 기록 + 이 카드로 나간 고정 지출(기록으로 안 들어온 것만), 환불은 뺀다.
 */
import type { Card, Entry, LedgerData, LedgerItem } from './types';
import { isSpendItem } from './insights';
import { fixedCountForDate, ledgerFloorYm } from './fixedSync';

/** 무엇을 볼까: '' 전체, '-' 현금과 계좌, '?' 어느 카드인지 모르는 카드 기록, 그 밖엔 카드 id */
export type CardPick = string;

const pad = (n: number) => String(n).padStart(2, '0');
const amt = (v: unknown) => Math.max(0, Number(v) || 0);
/** 고정 항목 폼은 결제 카드를 card 에 적는다 (예전 데이터는 cardId) */
export const entryCard = (e: Entry): string => (e as Entry & { card?: string }).card || e.cardId || '';

/** 이 기록이 고른 카드에 들어가나 */
export function onCard(it: { cardId?: string | null; acct?: string }, pick: CardPick, known: ReadonlySet<string>): boolean {
  if (!pick) return true;
  const id = it.cardId || '';
  if (pick === '-') return !id && it.acct !== 'card';
  if (pick === '?') return id ? !known.has(id) : it.acct === 'card';
  return id === pick;
}

export interface CardMonth {
  /** 이번 달 쓴 돈 (지난 달이면 그 달 전부) */
  spent: number;
  /** 오늘 뒤로 나갈 예정 (고정 지출, 앞날로 적어 둔 기록) */
  planned: number;
  count: number;
  /** 정한 한도 (없으면 0) */
  limit: number;
  /** 한도에서 남은 돈 (넘었으면 마이너스, 예정은 빼지 않은 값) */
  left: number;
  pct: number;
  /** 남은 날 (오늘 포함, 지난 달이면 0) */
  daysLeft: number;
  /** 예정까지 빼고 하루에 쓸 수 있는 돈 */
  perDay: number;
  /** none 한도 없음, ok, near 80% 넘음, over 넘음 */
  state: 'none' | 'ok' | 'near' | 'over';
  cats: [string, number][];
}

export function cardMonth(
  pick: CardPick, limit: number, cards: Card[], entries: Entry[] | null | undefined, ledger: LedgerData | null | undefined,
  year: number, month0: number, now: Date,
): CardMonth {
  const known = new Set(cards.map((c) => c.id));
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const dim = new Date(year, month0 + 1, 0).getDate();
  const floor = ledgerFloorYm(ledger || {});
  const cats = new Map<string, number>();
  let spent = 0, planned = 0, count = 0;
  const add = (dk: string, v: number, cat: string) => {
    if (dk > today) planned += v; else { spent += v; cats.set(cat, (cats.get(cat) || 0) + v); }
  };
  for (let d = 1; d <= dim; d++) {
    const dk = `${year}-${pad(month0 + 1)}-${pad(d)}`;
    for (const it of ledger?.[dk] || []) {
      if (!onCard(it, pick, known)) continue;
      if (isSpendItem(it)) { add(dk, amt(it.amount), it.category || '기타'); count++; }
      // 카드로 돌려받은 돈 (명세서의 취소, 환불)
      else if (it.type === 'income' && (it.cardId || it.acct === 'card') && it.category !== '이체') { add(dk, -amt(it.amount), it.category || '기타'); count++; }
    }
    for (const e of fixedCountForDate(entries, ledger, dk, floor)) {
      if (e.type !== 'expense' || e.category === '저축' || !onCard({ cardId: entryCard(e) }, pick, known)) continue;
      add(dk, amt(e.amount), e.category || '기타'); count++;
    }
  }
  spent = Math.round(spent); planned = Math.round(planned);
  const lim = Math.round(amt(limit));
  const cur = year === now.getFullYear() && month0 === now.getMonth();
  const daysLeft = cur ? dim - now.getDate() + 1 : 0;
  const left = lim - spent;
  const ratio = lim ? spent / lim : 0;
  return {
    spent, planned, count, limit: lim, left,
    pct: lim ? Math.max(0, Math.round(ratio * 100)) : 0,
    daysLeft,
    perDay: lim && daysLeft ? Math.max(0, Math.floor((left - planned) / daysLeft)) : 0,
    state: !lim ? 'none' : spent > lim ? 'over' : ratio >= 0.8 ? 'near' : 'ok',
    cats: [...cats].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3),
  };
}

/** 이번 달 한도 상태 (한도를 안 정한 카드는 null) */
export function cardLimitNow(card: Card, cards: Card[], entries: Entry[] | null | undefined, ledger: LedgerData | null | undefined, now: Date): CardMonth | null {
  if (!(amt(card.limit) > 0)) return null;
  return cardMonth(card.id, card.limit!, cards, entries, ledger, now.getFullYear(), now.getMonth(), now);
}

/** 한도 한 줄 설명 */
export function limitText(m: CardMonth, fmt: (n: number) => string): string {
  if (m.state === 'none') return '';
  if (m.state === 'over') return `한도를 ${fmt(-m.left)} 넘었어요`;
  if (!m.daysLeft) return `한도에서 ${fmt(m.left)} 남겼어요`;
  if (m.planned > m.left) return `${fmt(m.left)} 남았는데, 예정된 지출 ${fmt(m.planned)}까지 나가면 넘어요`;
  return `${fmt(m.left)} 남았어요. ${m.daysLeft}일 동안 하루 ${fmt(m.perDay)}씩 쓸 수 있어요`;
}

export interface LooseBatch { imp: string; from: string; to: string; count: number; total: number; /** 불러온 날 (알 수 없으면 null) */ at: Date | null }

/** 어느 카드인지 안 적힌 채 불러온 카드 명세서 묶음 (최근에 불러온 것 먼저) */
export function looseBatches(ledger: LedgerData | null | undefined, cards: Card[]): LooseBatch[] {
  const known = new Set(cards.map((c) => c.id));
  const map = new Map<string, LooseBatch>();
  for (const dk of Object.keys(ledger || {}).sort()) {
    for (const it of ledger![dk] || []) {
      if (!it.imp || !onCard(it, '?', known)) continue;
      const b = map.get(it.imp);
      const v = isSpendItem(it) ? amt(it.amount) : 0;
      if (b) { b.to = dk; b.count++; b.total += v; }
      else {
        const ms = parseInt(it.imp.replace(/^imp_/, ''), 36);
        map.set(it.imp, { imp: it.imp, from: dk, to: dk, count: 1, total: v, at: ms > 1.6e12 && ms < 4e12 ? new Date(ms) : null });
      }
    }
  }
  return [...map.values()].sort((a, b) => (b.at?.getTime() || 0) - (a.at?.getTime() || 0));
}

/** 그 묶음을 한 카드에 붙인다. 되돌릴 수 있게 바꾼 줄과 원래 값을 돌려준다 */
export function attachBatch(ledger: LedgerData, imp: string, cardId: string, cards: Card[]): { it: LedgerItem; before: string | null }[] {
  const known = new Set(cards.map((c) => c.id));
  const out: { it: LedgerItem; before: string | null }[] = [];
  for (const items of Object.values(ledger || {})) {
    for (const it of items || []) {
      if (it.imp !== imp || !onCard(it, '?', known)) continue;
      out.push({ it, before: it.cardId || null });
      it.cardId = cardId;
    }
  }
  return out;
}

/** 파일 이름이나 카드사 이름으로 어느 카드의 명세서인지 어림한다. 모르면 하나뿐인 신용카드 */
export function guessStatementCard(cards: Card[], byIssuer: string | null, namedIssuer = false): string {
  if (byIssuer) return byIssuer;
  // 카드사는 아는데 내 카드에 없으면 다른 카드로 넘겨짚지 않는다
  if (namedIssuer) return '';
  const credit = cards.filter((c) => c.type !== 'debit');
  return credit.length === 1 ? credit[0].id : '';
}
