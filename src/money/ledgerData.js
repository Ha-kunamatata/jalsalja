// ════════════════════════════════════════════════════════
// money/ledgerData.js — 가계부 데이터 집계 (일, 월, 연)
// ════════════════════════════════════════════════════════
import { p2 } from '../utils';
import { state } from '../state';
import { isSpendItem, isEarnItem, isFixedSpend } from '../insights';
import { fixedToCount, fixedPendingAfter, ledgerFloorYm } from '../fixedSync';
import { cardExtra } from '../monthSpend';

// ── 가계부 헬퍼 ──────────────────────────────────────
/** 쓴 돈인가: 이체, 저축, 카드대금은 내 돈을 옮긴 것이라 지출 합계에서 뺀다 (목록에는 그대로 보인다) */
export const isSpend = isSpendItem;
/** 번 돈인가: 내 다른 통장에서 옮겨 온 돈(분류 '이체')은 수입 합계에서 뺀다 */
export const isEarn = isEarnItem;

export function getLedgerDay(dk) {
  const items   = state.ledgerData?.[dk] || [];
  const expense = items.filter(isSpend).reduce((s, i) => s + i.amount, 0);
  const income  = items.filter(isEarn).reduce((s, i) => s + i.amount, 0);
  return { expense, income, items };
}

export function getLedgerMonth(year, month) {
  const prefix   = `${year}-${p2(month + 1)}`;
  let expense = 0, income = 0;
  const catTotals = {};
  const dayMap    = {};

  for (const [dk, items] of Object.entries(state.ledgerData || {})) {
    if (!dk.startsWith(prefix)) continue;
    for (const item of items) {
      if (isSpend(item)) {
        expense += item.amount;
        catTotals[item.category] = (catTotals[item.category] || 0) + item.amount;
        const day = parseInt(dk.split('-')[2], 10);
        dayMap[day] = (dayMap[day] || 0) + item.amount;
      } else if (isEarn(item)) {
        income += item.amount;
      }
    }
  }
  return { expense, income, net: income - expense, catTotals, dayMap };
}

export function getLedgerYear(year) {
  let expense = 0, income = 0;
  const monthMap = {}; // {month: {expense, income}}
  for (const [dk, items] of Object.entries(state.ledgerData || {})) {
    if (!dk.startsWith(String(year))) continue;
    const m = parseInt(dk.split('-')[1], 10);
    if (!monthMap[m]) monthMap[m] = { expense: 0, income: 0 };
    for (const item of items) {
      if (isSpend(item)) { expense += item.amount; monthMap[m].expense += item.amount; }
      else if (isEarn(item)) { income += item.amount; monthMap[m].income += item.amount; }
    }
  }
  return { expense, income, net: income - expense, monthMap };
}

/**
 * 한 달의 수입과 지출 (앱 전체에서 같은 기준으로 쓴다)
 * = 그 달에 해당하는 고정 수입과 지출(매월 반복, 종료월 전) + 가계부 기록
 * 고정 항목이 그 달 실제 기록으로 이미 들어왔으면(fixedSync.settledInMonth) 고정 쪽은 빼고 기록만 센다
 */
export function getMonthCashflow(year, month) {
  const ym = year * 100 + month + 1;
  const floor = ledgerFloorYm(state.ledgerData);
  const fixed = fixedToCount(state.entries, state.ledgerData, ym, floor);
  const fixedIncome = fixed.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  // 분류가 '저축'인 고정 항목(적금, 청약)은 모으는 돈이라 지출로 세지 않는다
  const fixedExpense = fixed.filter(isFixedSpend).reduce((s, e) => s + e.amount, 0);
  const fixedSaving = fixed.filter((e) => e.type === 'expense' && !isFixedSpend(e)).reduce((s, e) => s + e.amount, 0);
  const cardExtraAmt = cardExtra(state.cardData, state.ledgerData || {}, ym);
  const led = getLedgerMonth(year, month);
  const income = fixedIncome + led.income;
  const expense = fixedExpense + cardExtraAmt + led.expense;
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : null;
  // 이번 달이면 오늘 뒤에 올 고정 항목은 '예정'으로 따로 알려 준다 (합계에는 들어 있다)
  const now = new Date();
  const pending = year === now.getFullYear() && month === now.getMonth()
    ? fixedPendingAfter(state.entries, state.ledgerData, ym, now.getDate(), floor) : [];
  const pendingIncome = pending.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  const pendingExpense = pending.filter(isFixedSpend).reduce((s, e) => s + e.amount, 0);
  return { income, expense, net: income - expense, savingsRate, fixedIncome, fixedExpense, fixedSaving, ledgerIncome: led.income, ledgerExpense: led.expense, catTotals: led.catTotals, ym, pendingIncome, pendingExpense };
}
