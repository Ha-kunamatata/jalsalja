// ════════════════════════════════════════════════════════
// fixedSpread.ts — 고정 항목의 실제 금액이 달마다 얼마나 흔들리나 (순수 함수)
//  관리비, 가스비, 성과급이 섞인 월급은 적어 둔 금액 그대로 나가지 않는다.
//  짝지은 지난 기록으로 흔들리는 폭을 재고, 적어 둔 금액이 최근 실제보다 늘 적으면 실제 쪽으로 옮긴다.
// ════════════════════════════════════════════════════════
import type { Entry, LedgerData } from './types';
import { matchEntries } from './fixedSync';
import { median } from './spendModel';

export interface FixedFit {
  /** 예측에 쓸 금액 */
  amount: number;
  /** 흔들리는 폭 (비율의 표준편차) */
  sd: number;
  /** 적어 둔 금액 대신 최근 실제 금액을 썼는지 */
  moved: boolean;
}

export function fixedFits(ledger: LedgerData, entries: Entry[], today: Date): Map<string, FixedFit> {
  const out = new Map<string, FixedFit>();
  const list = (entries || []).filter((e) => e.repeat === '매월' && Number(e.amount) > 0);
  if (!list.length) return out;
  const occ = matchEntries(ledger || {}, list, today, 12);
  for (const e of list) {
    const xs = (occ.get(e.id) || []).map((o) => o.amount).filter((v) => v > 0).slice(-8);
    if (xs.length < 3) continue;
    const mid = median(xs);
    // 이웃한 달끼리의 차이로 잰다: 한 번 오른 월세나 연봉은 흔들림이 아니다
    let d2 = 0;
    for (let i = 1; i < xs.length; i++) d2 += Math.log(xs[i] / xs[i - 1]) ** 2;
    const steps = xs.slice(1).filter((v, i) => Math.abs(v / xs[i] - 1) > 0.01).length;
    if (steps < 2) continue;
    const sd = Math.min(0.4, Math.sqrt(d2 / (2 * (xs.length - 1))));
    // 지출을 최근 석 달 실제보다도 적게 적어 뒀을 때만 옮긴다. 방금 올려 적은 값이나 수입은 적은 대로 둔다
    const moved = e.type === 'expense' && xs.slice(-3).every((v) => v > Number(e.amount) * 1.02);
    out.set(e.id, { amount: moved ? Math.round(mid) : Number(e.amount), sd, moved });
  }
  return out;
}
