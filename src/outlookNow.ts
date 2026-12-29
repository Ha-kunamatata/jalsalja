// ════════════════════════════════════════════════════════
// outlookNow.ts — 지금 상태의 잔고 진단 하나 (홈, 자금 홈, 잔고 예측이 같은 숫자를 말하게)
// ════════════════════════════════════════════════════════
import { state } from './state';
import { buildForecast, getSpendModel, estimateOn } from './forecast';
import { cashOutlook, type CashOutlook } from './cashOutlook';
import type { SpendModel } from './spendModel';
import type { ForecastDay } from './types';

export const OUTLOOK_DAYS = 90;
let cache: { key: string; fc: ForecastDay[]; model: SpendModel | null; o: CashOutlook } | null = null;

export function outlookNow() {
  const model = estimateOn() ? getSpendModel() : null;
  const fc = buildForecast(OUTLOOK_DAYS, [], { model });
  // 날짜별 잔고 전체를 요약한 값: 항목 날짜만 바뀌어도 다시 계산한다
  let sum = 0;
  for (const f of fc) sum = (sum * 31 + Math.round(f.balance)) % 2147483647;
  const key = `${fc[0]?.dk}|${state.balance}|${state.dangerLine}|${sum}|${model?.ok ? model.daily : 0}`;
  if (cache?.key !== key) cache = { key, fc, model, o: cashOutlook(fc, model, state.balance, state.dangerLine || 0) };
  return cache;
}
