// ════════════════════════════════════════════════════════
// frequent.ts — 가계부 입력 시트의 "자주 적은 것"
//  최근 기록에서 같은 분류, 내용, 금액으로 두 번 넘게 적은 것을 골라
//  한 번 눌러 채우게 한다. 순수 함수만 둔다.
// ════════════════════════════════════════════════════════

export interface FreqItem { category: string; memo: string; amount: number; cardId: string | null; count: number; last: string }

interface LedgerLike {
  type?: string; category?: string; memo?: string; amount?: number;
  cardId?: string | null; acct?: unknown; peer?: unknown;
}

const addDays = (dk: string, n: number) => {
  const [y, m, d] = dk.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

/** 최근 days일 지출 중 두 번 넘게 똑같이 적은 것 (많이 적은 순, 같으면 최근 순) */
export function frequentEntries(
  ledger: Record<string, LedgerLike[] | undefined>,
  today: string,
  opts: { days?: number; limit?: number } = {},
): FreqItem[] {
  const from = addDays(today, -(opts.days ?? 45));
  const map = new Map<string, FreqItem>();
  for (const [dk, items] of Object.entries(ledger)) {
    if (dk < from || dk > today || !Array.isArray(items)) continue;
    for (const it of items) {
      // 다른 통장 줄과 이체는 손으로 다시 적을 일이 드물다
      if (it.type !== 'expense' || it.acct || it.peer) continue;
      const amount = Math.round(Number(it.amount) || 0);
      const category = String(it.category || '').trim();
      if (amount <= 0 || !category) continue;
      const memo = String(it.memo || '').trim();
      const key = `${category}\u0000${memo}\u0000${amount}`;
      const cur = map.get(key);
      if (cur) {
        cur.count++;
        if (dk > cur.last) { cur.last = dk; cur.cardId = it.cardId || null; }
      } else map.set(key, { category, memo, amount, cardId: it.cardId || null, count: 1, last: dk });
    }
  }
  return [...map.values()]
    .filter((f) => f.count >= 2)
    .sort((a, b) => b.count - a.count || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0))
    .slice(0, opts.limit ?? 4);
}
