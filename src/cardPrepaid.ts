/**
 * 카드 쓸 때 이미 잔고에서 뺀 돈과 은행 카드대금 줄이 겹치지 않게.
 *
 * 가계부에 신용카드로 쓴 기록(cardId)을 적으면 그날 잔고에서 빠진다.
 * 나중에 은행 내역을 불러오면 같은 돈이 '카드대금' 줄로 또 들어와 잔고에서 두 번 빠진다.
 * 카드대금 줄마다, 그 전 62일 안에 적은 신용카드 기록 중 아직 다른 대금에 쓰이지 않은 금액을
 * 오래된 것부터 채워 '이미 뺀 돈'으로 보고, 그만큼은 잔고에서 다시 빼지 않는다.
 */
import type { Card, LedgerData, LedgerItem } from './types';
import { cardPaymentIssuer } from './spendModel';
import { ledgerOnly } from './assets';

const DAY = 86400000;
const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (dk: string) => new Date(+dk.slice(0, 4), +dk.slice(5, 7) - 1, +dk.slice(8, 10));

/** 카드대금 줄인가 (카드로 쓴 기록 자체는 아니다) */
export function isCardBillLine(it: LedgerItem): boolean {
  return it.type === 'expense' && !it.cardId && !it.acct && !!cardPaymentIssuer(it);
}

/**
 * 날짜별로 잔고에서 다시 빼지 않을 카드대금 금액.
 * @param untilKey 이 날짜까지의 기록만 본다 (잔고는 오늘까지만 반영되므로)
 */
export function cardPrepaidByDay(ledger: LedgerData, cards: Card[], untilKey: string): Map<string, number> {
  const debit = new Set((cards || []).filter((c) => c.type === 'debit').map((c) => c.id));
  const spends: { dk: string; left: number }[] = [];
  const bills: { dk: string; amt: number }[] = [];
  for (const dk of Object.keys(ledger || {}).sort()) {
    if (dk > untilKey) continue;
    for (const it of ledgerOnly(ledger[dk] || [])) {
      const amt = Math.max(0, Number(it.amount) || 0);
      if (!amt) continue;
      if (it.type === 'expense' && it.cardId && !debit.has(it.cardId)) spends.push({ dk, left: amt });
      else if (isCardBillLine(it)) bills.push({ dk, amt });
    }
  }
  const out = new Map<string, number>();
  if (!spends.length || !bills.length) return out;
  let head = 0;
  for (const b of bills) {
    const from = dayKey(new Date(fromKey(b.dk).getTime() - 62 * DAY));
    let need = b.amt;
    let covered = 0;
    while (head < spends.length && spends[head].dk < from) head++;
    for (let i = head; i < spends.length && need > 0; i++) {
      const s = spends[i];
      if (s.dk >= b.dk) break; // 대금 날짜 전에 쓴 것만
      if (s.left <= 0) continue;
      const take = Math.min(s.left, need);
      s.left -= take;
      need -= take;
      covered += take;
    }
    if (covered > 0) out.set(b.dk, (out.get(b.dk) || 0) + covered);
  }
  return out;
}
