// ════════════════════════════════════════════════════════
// forecast.ts — 잔고 예측 계산 로직
// ════════════════════════════════════════════════════════
import { today, addDays, dateKey, keyDate, yyyymm } from './utils';
import { buildSpendModel, dayWeight, type SpendModel } from './spendModel';
import { effectiveDay, settledInMonth, biweeklySettled, yearlyOn } from './fixedSync';
import { fixedFits } from './fixedSpread';
import { ledgerOnly } from './assets';
import { state, DEFAULT_CARDS } from './state';
import { loanPaymentsBetween, loanStatus, paidThisMonth } from './loans';
import { maturityInflows } from './savings';
import type {
  Card,
  Entry,
  ExtraExpense,
  ForecastDay,
  ForecastEvent,
  WishItemForecastInput,
} from './types';

/** 현재 카드 정의 반환 (커스텀 없으면 기본값) */
export function getCards(): Card[] {
  return state.cards && state.cards.length > 0 ? state.cards : DEFAULT_CARDS;
}

/**
 * N일치 잔고 예측 배열 반환
 * @param extraExpenses 위시리스트 시뮬레이션 등 추가 지출
 */
/** 가계부 기록으로 만든 생활비 모델 (기록이 부족하면 ok=false) */
/** 생활비 추정에 쓰는 고정 항목 (대출 상환 포함). 모델과 되짚어 보기가 같은 목록을 쓴다 */
export function spendEntries(): Entry[] {
  return [...(state.entries as Entry[]), ...loanFixedEntries()];
}

export function getSpendModel(): SpendModel {
  return buildSpendModel(state.ledgerData || {}, spendEntries(), getCards(), today(), {
    cardData: state.cardData as Record<string, Record<string, number>>,
  });
}

/**
 * 대출 상환을 고정 지출처럼 보이게 한 가짜 항목 (생활비 추정용).
 * 가계부에 적은 대출 상환이 생활비로 잡혀 예측에서 두 번 빠지지 않게 한다.
 */
function loanFixedEntries(): Entry[] {
  const now = today();
  return (state.loans || []).filter((l) => l.inForecast !== false).map((l) => {
    const st = loanStatus(l, now);
    return { id: `loan:${l.id}`, type: 'expense', category: '대출', name: l.name, amount: st.next?.payment || 0, repeat: '매월', day: l.payDay } as Entry;
  }).filter((e) => e.amount > 0);
}

/** 생활비 추정을 예측에 넣을지 (기본은 넣는다) */
export function estimateOn(): boolean {
  return state.forecastEstimate !== false;
}

export function buildForecast(
  days = 365,
  extraExpenses: ExtraExpense[] = [],
  opts: { estimate?: boolean; model?: SpendModel | null } = {},
): ForecastDay[] {
  const base = today();
  const result: ForecastDay[] = [];
  let running = state.balance;
  const cards = getCards();
  const useEst = opts.estimate ?? estimateOn();
  const model = useEst ? (opts.model ?? getSpendModel()) : null;
  const est = model?.ok ? model : null;
  const curYm = yyyymm(base);
  const monthlyEst = est ? Math.max(1, est.daily * (365.25 / 12)) : 1;

  // 달별, 카드별로 가계부에 적힌 카드 지출 (이미 잔고에서 빠진 돈)
  const ledgerCard = new Map<string, number>();
  for (const [dk, items] of Object.entries(state.ledgerData || {})) {
    for (const it of items || []) {
      if (it.type !== 'expense' || !it.cardId || it.acct) continue;
      const k = `${dk.slice(0, 4)}${dk.slice(5, 7)}|${it.cardId}`;
      ledgerCard.set(k, (ledgerCard.get(k) || 0) + (Number(it.amount) || 0));
    }
  }

  // 그 달 몫이 이미 가계부 기록으로 있는 고정 항목: 예정일에 또 더하지 않는다.
  // 기록이 오늘까지면 잔고에 이미 들어 있고, 앞날이면 아래 '앞날에 적어 둔 기록'으로 그날 센다.
  const settledMemo = new Map<number, Set<string>>();
  const settledIn = (ym: number) => {
    if (!settledMemo.has(ym)) settledMemo.set(ym, new Set(settledInMonth(state.ledgerData || {}, state.entries as Entry[], ym).keys()));
    return settledMemo.get(ym)!;
  };
  const todayKey = dateKey(base);
  const fits = useEst ? fixedFits(state.ledgerData || {}, state.entries as Entry[], base) : new Map();
  // 오늘 카드값을 이미 냈는지 (은행 '카드 대금' 줄이나 카드대금 기록이 비슷한 금액으로 있으면)
  const paidToday = (amt: number) => (state.ledgerData?.[todayKey] || []).some((it) =>
    it.type === 'expense' && (it.category === '이체' || it.category === '카드대금') && Math.abs((Number(it.amount) || 0) - amt) <= amt * 0.1);

  // 대출 상환: 상환일(짧은 달은 말일)마다 그달 상환액 (원금균등은 달마다 줄어든다).
  // 같은 대출을 고정 지출로도 넣었다면 대출 화면에서 둘 중 하나만 남기게 한다 (Loan.inForecast).
  const loanMap = new Map<string, ForecastEvent[]>();
  const lastDay = addDays(base, Math.max(0, days - 1));
  for (const loan of state.loans || []) {
    for (const r of loanPaymentsBetween(loan, base, lastDay)) {
      // 이번 달 몫을 상환일 전에 미리 내고 가계부에 적었으면 또 빼지 않는다
      if (yyyymm(r.date) === curYm && paidThisMonth(loan, state.ledgerData || {}, base, r.payment)) continue;
      if (!loanMap.has(r.dk)) loanMap.set(r.dk, []);
      loanMap.get(r.dk)!.push({ name: `${loan.name} 상환`, amt: r.payment, type: 'expense', loanId: loan.id });
    }
  }

  // 예적금 만기: 가계부 통장으로 받는다고 한 것만 그날 수입으로
  for (const m of maturityInflows(state.assets, state.ledgerData, todayKey)) {
    if (m.date > dateKey(lastDay)) continue;
    if (!loanMap.has(m.date)) loanMap.set(m.date, []);
    loanMap.get(m.date)!.push({ name: `${m.name} 만기`, amt: m.amount, type: 'income' });
  }

  const extraMap: Record<string, ExtraExpense[]> = {};
  for (const ex of extraExpenses) {
    if (!extraMap[ex.date]) extraMap[ex.date] = [];
    extraMap[ex.date].push(ex);
  }

  for (let i = 0; i < days; i++) {
    const d = addDays(base, i);
    const ym = yyyymm(d);
    const dom = d.getDate();
    const dk = dateKey(d);

    let income = 0;
    let expense = 0;
    let estCash = 0;
    const events: ForecastEvent[] = [];

    // ── 수입/지출 항목 ──────────────────────────────────
    for (const e of state.entries as Entry[]) {
      if (e.endMonth && ym > parseInt(e.endMonth, 10)) continue;
      if (e.startMonth && ym < parseInt(e.startMonth, 10)) continue;
      const amt = Number(e.amount || 0);

      // 31일 항목은 30일까지인 달엔 30일에 (2월은 말일에)
      if (e.repeat === '매월' && effectiveDay(Number(e.day), d.getFullYear(), d.getMonth()) === dom) {
        if (settledIn(ym).has(e.id)) continue;
        const fit = fits.get(e.id);
        pushEvent(e, fit?.amount ?? amt, events, (v) => {
          if (e.type === 'income') income += v;
          else expense += v;
        }, fit?.sd);
      } else if (e.repeat === '1회성' && e.date && String(e.date).slice(0, 10) === dk) {
        pushEvent(e, amt, events, (v) => {
          if (e.type === 'income') income += v;
          else expense += v;
        });
      } else if (e.repeat === '매년' && e.date && yearlyOn(String(e.date).slice(0, 10), d.getFullYear(), d.getMonth() + 1, dom)) {
        if (biweeklySettled(state.ledgerData, e, dk)) continue;
        pushEvent(e, amt, events, (v) => {
          if (e.type === 'income') income += v;
          else expense += v;
        });
      } else if (e.repeat === '격주' && e.date) {
        const diff = Math.round((d.getTime() - keyDate(e.date).getTime()) / 86400000);
        // 이번 회차가 이미 기록으로 들어왔으면(앞날 기록이면 그날 따로 센다) 또 넣지 않는다
        if (diff >= 0 && diff % 14 === 0 && !biweeklySettled(state.ledgerData, e, dk)) {
          pushEvent(e, amt, events, (v) => {
            if (e.type === 'income') income += v;
            else expense += v;
          });
        }
      }
    }

    // ── 신용카드 변동분 (커스텀 카드 지원) ────────────────
    // 가계부에 적은 카드 지출은 적는 날 잔고에서 이미 빠졌다. 결제일에는 그걸 뺀 나머지만 나간다.
    const ymStr = String(ym);
    const cd = (state.cardData as Record<string, Record<string, number>>)?.[ymStr] || {};
    let typedShare = 0;

    for (const card of cards) {
      const typed = Number(cd[card.id] || 0);
      const amt = Math.max(0, typed - (ledgerCard.get(`${ymStr}|${card.id}`) || 0));
      if (est && ym > curYm && typed > 0 && est.cardMonthly[card.id]) {
        // 이 달 카드값을 직접 넣었으면, 생활비 추정 중 이 카드 몫은 빼야 두 번 세지 않는다
        typedShare += est.cardMonthly[card.id] / monthlyEst;
      }
      if (effectiveDay(card.payDay, d.getFullYear(), d.getMonth()) !== dom) continue;
      if (amt > 0 && !(i === 0 && paidToday(amt))) {
        expense += amt;
        events.push({ name: card.name + ' 변동지출', amt, type: 'expense', cardId: card.id });
      } else if (est && ym > curYm && !(typed > 0) && est.cardBill[card.id] > 0) {
        // 카드값만 넣어 쓰는 카드: 아직 안 넣은 달은 지난 카드값으로 채운다
        const v = est.cardBill[card.id];
        expense += v;
        events.push({ name: card.name + ' 예상', amt: v, type: 'expense', estimate: true, cardId: card.id });
      }
    }

    // ── 은행 내역에서 찾은 카드값 (현대카드 결제 등) ──────────
    // 이번 달 몫을 이미 냈으면 다음 달부터
    for (const b of est?.billStreams || []) {
      if (effectiveDay(b.day, d.getFullYear(), d.getMonth()) !== dom) continue;
      if (ym === curYm && b.lastPaid.slice(0, 7) === dk.slice(0, 7)) continue;
      if (i === 0) continue; // 오늘 낼 돈은 내면 기록된다
      expense += b.amount;
      events.push({ name: `${b.name}값 예상`, amt: b.amount, type: 'expense', estimate: true, cardId: b.id });
    }

    // ── 앞날에 적어 둔 가계부 기록 (오늘까지는 이미 잔고에 들어 있다, 다른 통장 줄은 빼고) ──
    if (i >= 1 && dk > todayKey) {
      for (const it of ledgerOnly(state.ledgerData?.[dk] || [])) {
        const v = Number(it.amount) || 0;
        if (v <= 0) continue;
        if (it.type === 'income') income += v; else expense += v;
        events.push({ name: it.memo?.trim() || it.category || '기록', amt: v, type: it.type });
      }
    }

    // ── 대출 상환 ─────────────────────────────────────
    for (const ev of loanMap.get(dk) || []) {
      if (ev.type === 'income') income += ev.amt;
      else expense += ev.amt;
      events.push(ev);
    }

    // ── 체크카드(가계부) ───────────────────────────────
    const ck = (state.checkData as Record<string, number>) || {};
    if (ck[dk]) {
      expense += Number(ck[dk]);
      events.push({ name: '체크카드', amt: Number(ck[dk]), type: 'expense' });
    }

    // ── 추가 지출 (위시리스트 시뮬레이션 등) ─────────────
    if (extraMap[dk]) {
      for (const ex of extraMap[dk]) {
        expense += Number(ex.amount);
        events.push({ name: ex.name, amt: Number(ex.amount), type: 'expense', extra: true });
      }
    }

    // ── 생활비 추정 (현금, 체크카드) ── 오늘은 이미 잔고에 반영됐다고 본다
    if (est && i >= 1 && est.daily > 0) {
      estCash = Math.round(est.daily * dayWeight(est, d) * Math.max(0, 1 - typedShare));
      expense += estCash;
    }

    running += income - expense;

    result.push({
      date: d,
      income,
      expense,
      balance: running,
      events,
      est: estCash,
      ym,
      dom,
      dk,
    });
  }

  return result;
}

function pushEvent(
  entry: Entry,
  amt: number,
  events: ForecastEvent[],
  addFn: (v: number) => void,
  sd?: number,
): void {
  addFn(amt);
  events.push({
    name: entry.name,
    amt,
    type: entry.type,
    ...(sd ? { sd } : {}),
  });
}

interface WishSimResult {
  safeDate: string | null;
  impactSummary: string;
  canAfford: boolean;
  balanceAfter: number;
}

/** 위시리스트 항목 구매 시뮬레이션 */
export function simulateWishPurchase(item: WishItemForecastInput): WishSimResult {
  const price = Number(item.price || 0);
  if (!price) {
    return { safeDate: null, impactSummary: '금액 없음', canAfford: false, balanceAfter: 0 };
  }

  const targetDk = item.targetDate || null;
  const fc = buildForecast(365);

  // 사면 그날부터 모든 날의 잔고가 price 만큼 준다. 그날 하루만이 아니라 그 뒤 가장 낮은 잔고로 판단한다
  // (내일 월세가 나가는데 오늘 잔고만 보고 '지금 살 수 있어요'라고 하던 것)
  const low: number[] = new Array(fc.length);
  for (let i = fc.length - 1; i >= 0; i--) low[i] = Math.min(fc[i].balance, i + 1 < fc.length ? low[i + 1] : Infinity);
  const dangerLine = state.dangerLine || 0;
  const lineText = dangerLine > 0 ? `위험 기준선(${fmt(dangerLine)})` : '0원';
  const impactOf = (after: number) => after < dangerLine
    ? `구매하면 앞으로 잔고가 ${lineText} 아래로 내려가는 날이 있어요 (가장 낮을 때 ${fmt(after)})`
    : `구매해도 앞으로 가장 낮을 때 잔고 ${fmt(after)}이 남아요`;

  let safeIdx = -1;
  for (let i = 0; i < fc.length; i++) if (low[i] - price >= dangerLine) { safeIdx = i; break; }
  const safeDate = safeIdx >= 0 ? fc[safeIdx].dk : null;
  const canAffordNow = fc.length > 0 && low[0] - price >= dangerLine;

  if (targetDk) {
    const idx = fc.findIndex((d) => d.dk === targetDk);
    if (idx >= 0) {
      const afterBuy = low[idx] - price;
      return { safeDate, impactSummary: impactOf(afterBuy), canAfford: afterBuy >= dangerLine, balanceAfter: afterBuy };
    }
  }

  if (!safeDate) {
    return {
      safeDate: null,
      impactSummary: '1년 안에는 사고 나서도 잔고가 부족해지지 않는 날이 없어요',
      canAfford: false,
      balanceAfter: 0,
    };
  }

  const balanceAfter = low[safeIdx] - price;
  return { safeDate, impactSummary: impactOf(balanceAfter), canAfford: canAffordNow, balanceAfter };
}

function fmt(n: number): string {
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '만원';
  return n.toLocaleString() + '원';
}
