// ════════════════════════════════════════════════════════
// spendPace.ts — 이번 달 지출을 '지난달 이맘때'와 견준다 (순수 함수)
//  지난달 전체와 견주면 월초에는 늘 크게 줄어 보인다. 같은 날까지 쌓인 돈끼리 견준다.
// ════════════════════════════════════════════════════════
import { monthSpendLines, type SpendLine } from './monthSpend';
import type { Entry, LedgerData } from './types';

export interface SpendPace {
  /** 이번 달 1일부터 오늘까지 날마다 쌓인 지출 */
  cur: number[];
  /** 지난달 날마다 쌓인 지출 (말일까지) */
  prev: number[];
  /** 오늘까지의 차이 (+면 지난달보다 더 씀). 지난달 기록이 없으면 null */
  diff: number | null;
  today: number;
}

function cumulate(lines: SpendLine[], days: number): number[] {
  const at = Array(days).fill(0);
  for (const l of lines) {
    // 날짜를 모르는 카드값은 말일에 둔다
    const d = l.dk ? Number(l.dk.slice(8)) : l.kind === 'C' ? days : l.day || 1;
    at[Math.max(1, Math.min(days, d)) - 1] += l.amount;
  }
  for (let i = 1; i < days; i++) at[i] += at[i - 1];
  return at;
}

export function spendPace(entries: Entry[], ledger: LedgerData, cardData: Record<string, Record<string, number>>, now: Date): SpendPace {
  const y = now.getFullYear(), m = now.getMonth(), today = now.getDate();
  const last = new Date(y, m - 1, 1);
  const days = new Date(y, m + 1, 0).getDate(), pdays = new Date(y, m, 0).getDate();
  const cur = cumulate(monthSpendLines(entries, ledger, y, m, cardData), days).slice(0, today);
  const prev = cumulate(monthSpendLines(entries, ledger, last.getFullYear(), last.getMonth(), cardData), pdays);
  const has = prev[pdays - 1] > 0;
  // 31일처럼 지난달에 없는 날은 지난달 말일과 견준다
  return { cur, prev, today, diff: has ? cur[today - 1] - prev[Math.min(today, pdays) - 1] : null };
}
