// ════════════════════════════════════════════════════════
// budget.ts — 예산 관리 헬퍼
// ════════════════════════════════════════════════════════
import type { BudgetMap, LedgerData } from './types';
import { NON_SPENDING } from './insights';

type MonthBudget = Record<string, number>;

/** 그 달 예산. 아직 안 잡은 달이면 가장 가까운 지난달 예산을 그대로 쓴다 (달마다 다시 잡지 않게) */
export function getMonthBudget(budgets: BudgetMap, year: number, month: number): MonthBudget {
  const key = `${year}-${String(month + 1).padStart(2, '0')}`;
  if (budgets?.[key]) return budgets[key];
  const prev = inheritedKey(budgets, key);
  return prev ? { ...budgets[prev] } : {};
}

/** 그 달 예산이 지난달에서 이어받은 것이면 그 달 키 (직접 잡은 달이거나 없으면 null) */
export function inheritedKey(budgets: BudgetMap, key: string): string | null {
  if (!budgets || budgets[key]) return null;
  const prev = Object.keys(budgets).filter((k) => k < key && Object.keys(budgets[k] || {}).length).sort().pop();
  return prev || null;
}

export function setMonthBudget(
  budgets: BudgetMap,
  year: number,
  month: number,
  category: string,
  amount: number,
): void {
  const key = `${year}-${String(month + 1).padStart(2, '0')}`;
  // 이어받던 달을 처음 고치면 이어받은 예산을 그 달 것으로 옮겨 적고 고친다
  if (!budgets[key]) budgets[key] = { ...getMonthBudget(budgets, year, month) };
  if (amount > 0) budgets[key][category] = amount;
  else delete budgets[key][category];
}

export function getMonthActual(
  ledgerData: LedgerData,
  year: number,
  month: number,
  /** 이 날짜(일)까지만 센다 (지난달 같은 기간 비교용) */
  upToDay = 31,
): MonthBudget {
  const pad = (n: number) => String(n).padStart(2, '0');
  const totals: MonthBudget = {};
  for (let d = 1; d <= upToDay; d++) {
    const dk = `${year}-${pad(month + 1)}-${pad(d)}`;
    for (const item of ledgerData?.[dk] || []) {
      // 이체, 카드대금은 내 돈을 옮긴 것이라 예산 실적이 아니다 ('저축, 투자'는 예산을 잡는 사람이 있어 남긴다)
      if (item.type === 'expense' && item.category !== '이체' && item.category !== '카드대금') {
        totals[item.category] = (totals[item.category] || 0) + item.amount;
      }
    }
  }
  return totals;
}

export function suggestBudget(
  ledgerData: LedgerData,
  year: number,
  month: number,
): MonthBudget {
  const pad = (n: number) => String(n).padStart(2, '0');
  const totals: MonthBudget = {};
  const counts: Record<string, number> = {};
  for (let mo = 1; mo <= 3; mo++) {
    let y = year;
    let m = month - mo;
    while (m < 0) {
      m += 12;
      y--;
    }
    for (let d = 1; d <= 31; d++) {
      const dk = `${y}-${pad(m + 1)}-${pad(d)}`;
      for (const item of ledgerData?.[dk] || []) {
        if (item.type === 'expense' && !NON_SPENDING.has(item.category)) {
          totals[item.category] = (totals[item.category] || 0) + item.amount;
          counts[item.category] = (counts[item.category] || 0) + 1;
        }
      }
    }
  }
  // 월평균을 가장 가까운 만원 단위로 올림
  const suggestion: MonthBudget = {};
  for (const [cat, total] of Object.entries(totals)) {
    suggestion[cat] = Math.ceil(total / 3 / 10000) * 10000;
  }
  return suggestion;
}
