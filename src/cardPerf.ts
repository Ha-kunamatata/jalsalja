/**
 * 카드 전월 실적: 이번 달(1일~말일) 이 카드로 쓴 돈이 혜택 조건에 얼마나 찼나.
 * 쓴 돈은 가계부의 이 카드 기록(isSpendItem) + 오늘까지 나간 이 카드 고정 지출(기록으로 안 들어온 것만).
 */
import type { Card, Entry, LedgerData } from './types';
import { isSpendItem } from './insights';
import { fixedCountForDate } from './fixedSync';

export interface CardPerf {
  spent: number;
  goal: number;
  left: number;
  pct: number;
  /** 이 속도면 말일까지 쓸 돈 (오늘까지 쓴 돈 ÷ 지난 날 × 그 달 날 수) */
  pace: number;
  /** 다 찼나 */
  done: boolean;
  /** 남은 날 (오늘 포함) */
  daysLeft: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function cardPerf(card: Card, entries: Entry[] | null | undefined, ledger: LedgerData | null | undefined, now: Date): CardPerf | null {
  const goal = Math.round(Number(card.perfGoal) || 0);
  if (!(goal > 0)) return null;
  const y = now.getFullYear(), m0 = now.getMonth(), d = now.getDate();
  const dim = new Date(y, m0 + 1, 0).getDate();
  const prefix = `${y}-${pad(m0 + 1)}-`;
  let spent = 0;
  for (let day = 1; day <= d; day++) {
    const dk = prefix + pad(day);
    for (const it of ledger?.[dk] || []) {
      if (it.cardId === card.id && isSpendItem(it)) spent += Math.max(0, Number(it.amount) || 0);
    }
    for (const e of fixedCountForDate(entries, ledger, dk)) {
      // 고정 항목 폼은 결제 카드를 card 에 적는다 (예전 데이터는 cardId)
      const ec = (e as Entry & { card?: string }).card || e.cardId;
      if (e.type === 'expense' && ec === card.id) spent += Math.max(0, Number(e.amount) || 0);
    }
  }
  spent = Math.round(spent);
  const left = Math.max(0, goal - spent);
  return {
    spent,
    goal,
    left,
    pct: Math.min(100, Math.round((spent / goal) * 100)),
    pace: Math.round((spent / d) * dim),
    done: spent >= goal,
    daysLeft: dim - d + 1,
  };
}
