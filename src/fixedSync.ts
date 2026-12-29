// ════════════════════════════════════════════════════════
// fixedSync.ts — 고정 항목을 실제 기록(가계부)과 맞춰 본다 (순수 함수)
//  1) 등록된 고정 항목이 매달 실제로 얼마에, 며칠에 들어오고 나갔는지 짝을 찾는다
//  2) 금액이나 날짜가 바뀌었으면 고치자고, 안 보이면 끝났는지 묻는다
//  3) 아직 등록 안 된 반복 수입과 지출을 찾는다
//  4) 이번 달 이미 들어온(나간) 항목은 예측에서 다시 세지 않게 알려준다
// ════════════════════════════════════════════════════════
import type { Card, Entry, EntryType, LedgerData, LedgerItem } from './types';
import { merchantKey, entryCategoryFor, UNKNOWN_CATS } from './bankImport';
import { looksLikeSubscription } from './subscriptions';

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DAY = 86400000;
const parse = (dk: string) => { const [y, m, d] = dk.split('-').map(Number); return new Date(y, m - 1, d); };
const daysIn = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate();

/** 그 달에 실제로 오는 날 (31일 항목은 30일까지인 달엔 30일) */
export function effectiveDay(day: number, y: number, m0: number) {
  return Math.min(Math.max(1, day || 1), daysIn(y, m0));
}

/** 두 날짜(일)의 거리. 말일 근처는 달을 넘겨 본다 (31일과 1일은 1일 차이) */
export function dayDist(a: number, b: number) {
  const d = Math.abs(a - b);
  return Math.min(d, 31 - d);
}

export interface Occ { dk: string; month: string; day: number; amount: number; item: LedgerItem }

interface Flat { /** 그날 0시 */ t: number; dk: string; it: LedgerItem; key: string; amount: number; day: number }

function flatten(ledger: LedgerData, from: string, to: string): Flat[] {
  const out: Flat[] = [];
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (dk < from || dk > to) continue;
    const t = parse(dk).getTime();
    for (const it of items || []) {
      const amount = Number(it.amount) || 0;
      if (amount <= 0) continue;
      out.push({ t, dk, it, key: merchantKey(it.memo || '') || merchantKey(it.category || ''), amount, day: +dk.slice(8, 10) });
    }
  }
  return out.sort((a, b) => (a.dk < b.dk ? -1 : a.dk > b.dk ? 1 : 0));
}

function nameMatch(a: string, b: string) {
  if (a.length < 2 || b.length < 2) return false;
  return a === b || (a.length >= 3 && b.includes(a)) || (b.length >= 3 && a.includes(b));
}

/** 고정 항목 카테고리와 가계부 카테고리가 같은 종류인지 (아직 모르는 분류 '기타', '이체'는 맞는 것으로 본다) */
function catFits(e: Entry, it: LedgerItem) {
  if (e.type === 'income') return e.category === '월급' ? it.category === '월급' || UNKNOWN_CATS.has(it.category) : true;
  return entryCategoryFor(it.category, 'expense') === e.category || e.category === '기타지출' || UNKNOWN_CATS.has(it.category) || it.category === '이체';
}

/**
 * 고정 항목마다 달별로 가장 그럴듯한 실제 기록 하나를 짝짓는다.
 * 이름이 맞으면 금액이 꽤 달라도 (수입 ±40%, 지출 ±50%) 같은 것으로 보고,
 * 이름이 안 맞으면 수입은 ±30%와 ±5일, 지출은 ±8%와 ±3일 안에서 카테고리까지 맞아야 짝으로 본다.
 * 아직 모르는 분류(기타, 이체)는 맞는 것으로 본다 ('차 할부'와 기타로 들어온 '우리금융캐피탈 FBS출금').
 * 기록에 fixedId가 달려 있으면 (불러올 때 짝지은 것) 그 항목에만 쓴다. 항목의 aliases도 이름으로 본다.
 * 한 기록은 한 항목에만 쓴다 (큰 항목부터).
 */
export function matchEntries(ledger: LedgerData, entries: Entry[], today: Date, months = 12): Map<string, Occ[]> {
  const from = key(new Date(today.getFullYear(), today.getMonth() - (months - 1), 1));
  const flat = flatten(ledger, from, key(today));
  const used = new Set<LedgerItem>();
  const out = new Map<string, Occ[]>();
  const monthly = entries.filter((e) => e.repeat === '매월' && (Number(e.amount) || 0) > 0)
    .sort((a, b) => b.amount - a.amount);
  const fixedIds = new Set(entries.map((e) => e.id));
  for (const e of monthly) {
    const ek = merchantKey(e.name || '');
    const aliases = (e.aliases || []).filter((a) => a.length >= 2);
    const occ: Occ[] = [];
    for (let k = months - 1; k >= 0; k--) {
      const y = today.getFullYear(), m0 = today.getMonth() - k;
      const ym = new Date(y, m0, 1);
      const mk = `${ym.getFullYear()}-${pad(ym.getMonth() + 1)}`;
      const due = effectiveDay(Number(e.day) || 1, ym.getFullYear(), ym.getMonth());
      const dueT = new Date(ym.getFullYear(), ym.getMonth(), due).getTime();
      let best: Flat | null = null, bestScore = Infinity;
      for (const f of flat) {
        // 달 경계 근처(1일 월급이 전달 말일에 들어오는 경우)도 그 달 몫으로 본다. 기록은 날짜순이다
        const gap = Math.round((f.t - dueT) / DAY);
        if (gap < -10) continue;
        if (gap > 10) break;
        if (f.it.type !== e.type || used.has(f.it)) continue;
        const linked = f.it.fixedId === e.id;
        if (f.it.fixedId && !linked && fixedIds.has(f.it.fixedId)) continue; // 다른 항목 몫으로 정해진 기록
        const rel = Math.abs(f.amount - e.amount) / Math.max(e.amount, 1);
        const byName = nameMatch(ek, f.key) || aliases.some((a) => nameMatch(a, f.key));
        let ok: boolean;
        if (linked) ok = true;
        else if (byName) ok = rel <= (e.type === 'income' ? 0.4 : 0.5);
        else if (e.type === 'income') ok = rel <= 0.3 && Math.abs(gap) <= 5 && catFits(e, f.it);
        else ok = rel <= 0.08 && Math.abs(gap) <= 3 && catFits(e, f.it) && !(f.it.cardId && !f.it.acct);
        if (!ok) continue;
        const score = (linked ? -1 : byName ? 0 : 1) + rel + Math.abs(gap) / 30;
        if (score < bestScore) { bestScore = score; best = f; }
      }
      if (best) {
        used.add(best.it);
        occ.push({ dk: best.dk, month: mk, day: best.day, amount: best.amount, item: best.it });
      }
    }
    out.set(e.id, occ);
  }
  return out;
}

// ───────────────────────── 고칠 것 제안 ─────────────────────────

export interface UpdateTip {
  kind: 'update';
  id: string;
  entryId: string;
  name: string;
  type: EntryType;
  from: { amount: number; day: number };
  to: { amount: number; day: number };
  /** 근거가 된 실제 기록 (최근 것부터) */
  basis: { dk: string; amount: number }[];
}

export interface EndTip {
  kind: 'end';
  id: string;
  entryId: string;
  name: string;
  type: EntryType;
  amount: number;
  lastSeen: string;
  /** 이 달까지만 (YYYYMM) */
  endMonth: string;
}

/**
 * 실제 기록과 어긋난 고정 항목.
 *  금액: 수입은 최근 한 번, 지출은 최근 두 번이 같은 방향으로 2%(최소 1,000원) 넘게 다르고 서로는 5% 안이면
 *  날짜: 최근 두 번이 같은 날 근처(±2일)인데 등록한 날과 3일 넘게 다르면
 *  끝남: 1년 안에 두 번 넘게 보였는데 마지막이 50일도 더 전이고, 그사이에도 가계부를 쓰고 있으면
 */
export function reviewEntries(ledger: LedgerData, entries: Entry[], today: Date): (UpdateTip | EndTip)[] {
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const matches = matchEntries(ledger, entries, t0);
  // 최근 30일에 가계부를 쓰고 있는지 (안 쓰면 '안 보인다'가 근거가 안 된다)
  const recentFrom = key(new Date(t0.getTime() - 30 * DAY));
  const active = Object.entries(ledger || {}).some(([dk, items]) => dk >= recentFrom && items?.length);
  const out: (UpdateTip | EndTip)[] = [];
  for (const e of entries) {
    const occ = matches.get(e.id);
    if (!occ || !occ.length) continue;
    const last = occ[occ.length - 1];
    const ageDays = Math.round((t0.getTime() - parse(last.dk).getTime()) / DAY);

    if (ageDays > 50) {
      if (occ.length >= 2 && active && e.category !== '할부' && !e.endMonth) {
        out.push({
          kind: 'end', id: `end:${e.id}`, entryId: e.id, name: e.name, type: e.type, amount: e.amount,
          lastSeen: last.dk, endMonth: last.month.replace('-', ''),
        });
      }
      continue;
    }

    const need = e.type === 'income' ? 1 : 2;
    const recent = occ.slice(-need);
    let amount = e.amount;
    if (recent.length === need) {
      const tol = Math.max(1000, e.amount * 0.02);
      const diffs = recent.map((o) => o.amount - e.amount);
      const sameDir = diffs.every((d) => d > tol) || diffs.every((d) => d < -tol);
      const close = recent.every((o) => Math.abs(o.amount - last.amount) <= last.amount * 0.05);
      if (sameDir && close) amount = last.amount;
    }
    let day = Number(e.day) || 1;
    const lastTwo = occ.slice(-2);
    if (lastTwo.length === 2 && dayDist(lastTwo[0].day, lastTwo[1].day) <= 2) {
      const typical = Math.max(lastTwo[0].day, lastTwo[1].day);
      if (dayDist(typical, day) >= 3) day = typical;
    }
    if (amount !== e.amount || day !== (Number(e.day) || 1)) {
      out.push({
        kind: 'update', id: `upd:${e.id}:${amount}:${day}`, entryId: e.id, name: e.name, type: e.type,
        from: { amount: e.amount, day: Number(e.day) || 1 }, to: { amount, day },
        basis: occ.slice(-3).reverse().map((o) => ({ dk: o.dk, amount: o.amount })),
      });
    }
  }
  // 수입 먼저, 금액 차이가 큰 것부터
  const weight = (t: UpdateTip | EndTip) => (t.type === 'income' ? 1e12 : 0) + (t.kind === 'update' ? Math.abs(t.to.amount - t.from.amount) : t.amount);
  return out.sort((a, b) => weight(b) - weight(a));
}

// ───────────────────────── 새 반복 항목 ─────────────────────────

export interface NewTip {
  kind: 'new';
  id: string;
  type: EntryType;
  name: string;
  category: string;
  amount: number;
  day: number;
  months: number;
  lastSeen: string;
  confidence: 'high' | 'medium';
  /** 달마다 금액 (오래된 것부터) */
  history: { month: string; amount: number }[];
}

/**
 * 고정 항목으로 등록하지 않은 반복 수입과 지출.
 *  최근 1년 안에서 두 달 이상, 달마다 한 번쯤(한 달에 1.5번 이하), 비슷한 날(±5일, 말일 넘김 포함), 비슷한 금액
 *  (지출 ±15%, 수입 ±25%, 최소 1,000원), 마지막이 최근 45일 안 (끝난 건 빼고)
 *  신용카드로 긁은 것과 구독(따로 관리)은 뺀다
 */
export function findNewRecurring(ledger: LedgerData, entries: Entry[], today: Date, cards: Card[] = []): NewTip[] {
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // 올린 내역 1년치를 모두 본다
  const from = key(new Date(t0.getFullYear(), t0.getMonth() - 11, 1));
  const credit = new Set(cards.filter((c) => c.type !== 'debit').map((c) => c.id));
  const matched = new Set<LedgerItem>();
  for (const occ of matchEntries(ledger, entries, t0).values()) for (const o of occ) matched.add(o.item);

  const groups = new Map<string, Flat[]>();
  for (const f of flatten(ledger, from, key(t0))) {
    if (matched.has(f.it) || (f.it.cardId && !f.it.acct && credit.has(f.it.cardId))) continue;
    if (f.key.length < 2 || f.it.category === '저축') continue;
    const g = `${f.it.type}:${f.key}`;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(f);
  }

  const out: NewTip[] = [];
  for (const [g, list] of groups) {
    const months = new Set(list.map((f) => f.dk.slice(0, 7)));
    if (months.size < 2 || list.length > months.size * 1.5) continue;
    const type = list[0].it.type;
    if (type === 'expense' && looksLikeSubscription(list[list.length - 1].it.memo || '', list[list.length - 1].it.category)) continue;
    // 금액은 최근 6번으로 본다 (1년 사이 요금이 바뀐 건 괜찮다)
    const sorted = list.slice(-6).map((f) => f.amount).sort((a, b) => a - b);
    const med = sorted[sorted.length >> 1];
    const tol = Math.max(1000, med * (type === 'income' ? 0.25 : 0.15));
    if (sorted.some((a) => Math.abs(a - med) > tol)) continue;
    // 날짜: 가장 흔한 날 기준 ±5일 (말일과 초순은 이어서 본다)
    const days = list.slice(-6).map((f) => f.day);
    const anchor = days.slice().sort((a, b) => days.filter((x) => dayDist(x, b) <= 2).length - days.filter((x) => dayDist(x, a) <= 2).length)[0];
    if (days.some((d) => dayDist(d, anchor) > 5)) continue;
    const last = list[list.length - 1];
    const age = Math.round((t0.getTime() - parse(last.dk).getTime()) / DAY);
    if (age > 45) continue;
    // 이미 이름이나 금액, 날짜로 등록된 것과 겹치면 뺀다
    const dup = entries.some((e) => e.repeat === '매월' && e.type === type &&
      (nameMatch(merchantKey(e.name || ''), last.key) || (Math.abs(e.amount - med) <= med * 0.05 && dayDist(Number(e.day) || 1, anchor) <= 3)));
    if (dup) continue;
    const byMonth = new Map<string, number>();
    for (const f of list) byMonth.set(f.dk.slice(0, 7), (byMonth.get(f.dk.slice(0, 7)) || 0) + f.amount);
    const recent3 = list.slice(-3).map((f) => f.amount).sort((a, b) => a - b);
    out.push({
      kind: 'new', id: `new:${g}`, type,
      name: (last.it.memo || last.it.category || '').trim().slice(0, 20),
      category: entryCategoryFor(last.it.category, type),
      amount: Math.round(recent3[recent3.length >> 1]),
      day: anchor,
      months: months.size,
      lastSeen: last.dk,
      confidence: months.size >= 3 ? 'high' : 'medium',
      history: [...byMonth].map(([month, amount]) => ({ month, amount })),
    });
  }
  return out.sort((a, b) =>
    (a.confidence === b.confidence ? 0 : a.confidence === 'high' ? -1 : 1) ||
    (a.type === b.type ? 0 : a.type === 'income' ? -1 : 1) ||
    b.amount - a.amount).slice(0, 8);
}

// ───────────────────────── 예측에서 빼기 ─────────────────────────

/**
 * 이번 달 몫이 벌써 들어오거나 나간 고정 항목 (예정일보다 일찍 기록됨).
 * 가계부 기록은 이미 잔고에 들어가 있으니, 예측이 예정일에 또 더하면 두 번 센다.
 * 돌려주는 값: 항목 id → 이번 달 이미 처리된 YYYYMM
 */
export function settledThisMonth(ledger: LedgerData, entries: Entry[], today: Date): Set<string> {
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const mk = `${t0.getFullYear()}-${pad(t0.getMonth() + 1)}`;
  const out = new Set<string>();
  const matches = matchEntries(ledger, entries, t0, 2);
  for (const e of entries) {
    if (e.repeat !== '매월') continue;
    const due = effectiveDay(Number(e.day) || 1, t0.getFullYear(), t0.getMonth());
    if (due < t0.getDate()) continue; // 이미 지난 예정일은 예측에 안 나온다
    const occ = matches.get(e.id) || [];
    if (occ.some((o) => o.month === mk && o.dk <= key(t0))) out.add(e.id);
  }
  return out;
}

/** 이 고정 항목이 다음에 오는 날 (이번 달 몫이 이미 처리됐으면 다음 달) */
export function nextDue(e: Entry, today: Date, settled = false): Date {
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dThis = new Date(t0.getFullYear(), t0.getMonth(), effectiveDay(Number(e.day) || 1, t0.getFullYear(), t0.getMonth()));
  if (dThis >= t0 && !settled) return dThis;
  const y = t0.getFullYear(), m0 = t0.getMonth() + 1;
  return new Date(y, m0, effectiveDay(Number(e.day) || 1, y, m0));
}

/**
 * 그 날짜(YYYY-MM-DD)에 오는 고정 항목 (끝난 항목 빼고).
 * 매월: 31일 항목은 짧은 달 말일로. 격주: 시작일부터 14일마다. 매년: 기준일과 같은 달, 같은 날 (예측 forecast.ts 와 같은 규칙).
 * 1회성은 앞으로 쓸 계획이라 예측에만 넣는다 (실제로 쓰면 가계부에 적히니 달 합계에 또 넣으면 두 번 센다).
 */
export function fixedForDate(entries: Entry[], dk: string, floorYm: number | null = null): Entry[] {
  const [y, m, d] = dk.split('-').map(Number);
  if (!y || !m || !d) return [];
  const ym = y * 100 + m;
  const day = new Date(y, m - 1, d).getTime();
  return (entries || []).filter((e) => {
    if (!((Number(e.amount) || 0) > 0)) return false;
    if (e.repeat === '매월') return effectiveDay(Number(e.day) || 1, y, m - 1) === d && fixedActiveIn(e, ym, floorYm);
    const start = e.date ? String(e.date).slice(0, 10) : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return false;
    if (e.repeat === '격주') {
      const diff = Math.round((day - parse(start).getTime()) / DAY);
      return diff >= 0 && diff % 14 === 0 && !(e.endMonth && parseInt(e.endMonth, 10) < ym);
    }
    if (e.repeat === '매년') return yearlyOn(start, y, m, d) && !(e.endMonth && parseInt(e.endMonth, 10) < ym);
    return false;
  });
}

/** 매년 항목이 그 날(y, m 1~12, d)에 오나: 기준일과 같은 달, 같은 날 (29일, 31일은 그 달 말일로), 기준일부터 */
export function yearlyOn(start: string, y: number, m: number, d: number): boolean {
  const [sy, sm, sd] = start.split('-').map(Number);
  if (!sy || sm !== m || y < sy) return false;
  return effectiveDay(sd, y, m - 1) === d;
}

/** 그 달(YYYYMM 숫자)에 고정 항목을 셀까: 종료월 전이고, 시작월(없으면 가계부 첫 기록 달) 이후 */
export function fixedActiveIn(e: Entry, ym: number, floorYm: number | null = null): boolean {
  if (e.endMonth && parseInt(e.endMonth, 10) < ym) return false;
  const start = e.startMonth ? parseInt(e.startMonth, 10) : floorYm;
  return !(start && ym < start);
}

/** 가계부 첫 기록이 있는 달 (YYYYMM 숫자). 그보다 앞 달에는 고정 항목을 그리지 않는다 */
export function ledgerFloorYm(ledger: LedgerData | null | undefined): number {
  let min: string | null = null;
  for (const [dk, items] of Object.entries(ledger || {})) if ((items || []).length && (!min || dk < min)) min = dk;
  if (min) return Number(min.slice(0, 4)) * 100 + Number(min.slice(5, 7));
  // 가계부가 비었으면 이번 달부터 (지난 해 통계에 고정 항목만 12달 찍히지 않게)
  return Number(thisStartMonth());
}

/** 새 고정 항목의 시작 달 ('YYYYMM') */
export function thisStartMonth(d: Date = new Date()): string {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * 고정 항목 금액을 이번 달부터만 바꿀 수 있나: 매월 항목이고, 금액이 바뀌었고, 지난달 이전부터 세던 항목.
 * 그렇게 나누면 지난 달 통계는 옛 금액 그대로 남는다.
 */
export function canSplitFromThisMonth(prev: Entry | null | undefined, next: Entry, floorYm: number | null, now: Date = new Date()): boolean {
  if (!prev || prev.repeat !== '매월' || next.repeat !== '매월') return false;
  if ((Number(prev.amount) || 0) === (Number(next.amount) || 0)) return false;
  const cur = Number(thisStartMonth(now));
  if (prev.endMonth && parseInt(prev.endMonth, 10) < cur) return false;
  const start = prev.startMonth ? parseInt(prev.startMonth, 10) : floorYm;
  return !!start && start < cur;
}

/** 옛 항목은 지난달에 끝내고, 새 항목은 이번 달부터 (새 id) */
export function splitFromThisMonth(prev: Entry, next: Entry, newId: string, now: Date = new Date()): [Entry, Entry] {
  const last = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const ended: Entry = { ...prev, endMonth: thisStartMonth(last) };
  const fresh: Entry = { ...next, id: newId, startMonth: thisStartMonth(now) };
  return [ended, fresh];
}

// ───────────────────────── 고정 항목과 실제 기록 겹침 ─────────────────────────
// 고정 항목은 "매달 이만큼 들어오고 나간다"는 약속이고, 가계부 기록은 실제로 들어오고 나간 돈이다.
// 같은 돈이 둘 다 있으면 (예: 고정 '수당' 30만원과 은행에서 불러온 'DKT11월수당' 30.6만원)
// 그 달은 실제 기록만 센다. 고정 항목은 '기록으로 들어옴'으로 보여 주고 합계에서 뺀다.
// 짝짓기는 matchEntries 와 같은 규칙이라, 고정 항목 점검 화면과 합계가 같은 짝을 쓴다.

const _settledCache = new Map<string, { sig: string; res: Map<string, Occ> }>();

/**
 * 그 달(YYYYMM 숫자)에 실제 기록으로 이미 들어온(나간) 고정 항목: 항목 id → 짝이 된 기록.
 * 달 앞뒤 10일까지 본다 (25일 월급이 24일에, 1일 월세가 전달 말일에 나가는 경우).
 */
export function settledInMonth(ledger: LedgerData | null | undefined, entries: Entry[] | null | undefined, ym: number): Map<string, Occ> {
  const y = Math.floor(ym / 100), m0 = (ym % 100) - 1;
  const ref = new Date(y, m0 + 1, 10); // 다음 달 10일까지 (그달 말일 + 10일 언저리)
  const from = key(new Date(y, m0 - 1, 1));
  const to = key(ref);
  const list = (entries || []).filter((e) => e.repeat === '매월' && (Number(e.amount) || 0) > 0);
  if (!list.length) return new Map();
  // 같은 입력이면 다시 계산하지 않는다 (달력은 하루마다 부른다)
  let sig = list.map((e) => `${e.id}|${e.type}|${e.amount}|${e.day}|${e.name}|${e.category}|${(e.aliases || []).join(',')}`).join(';') + '#';
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (dk < from || dk > to) continue;
    for (const it of items || []) sig += `${dk}|${it.id}|${it.type}|${it.amount}|${it.category}|${it.memo || ''}|${it.cardId || ''}|${it.fixedId || ''};`;
  }
  const ck = String(ym);
  const hit = _settledCache.get(ck);
  if (hit && hit.sig === sig) return hit.res;
  const mk = `${y}-${pad(m0 + 1)}`;
  const res = new Map<string, Occ>();
  for (const [id, occ] of matchEntries(ledger || {}, list, ref, 3)) {
    const o = occ.find((x) => x.month === mk);
    if (o) res.set(id, o);
  }
  if (_settledCache.size > 24) _settledCache.clear();
  _settledCache.set(ck, { sig, res });
  return res;
}

/**
 * 그 달에 합계로 셀 고정 항목, 오는 날마다 한 번씩 (격주는 두세 번).
 * 실제 기록으로 이미 들어온 매월 항목은 빠진다.
 */
export function fixedToCount(entries: Entry[] | null | undefined, ledger: LedgerData | null | undefined, ym: number, floorYm: number | null = null): Entry[] {
  const y = Math.floor(ym / 100), m = ym % 100;
  const dim = daysIn(y, m - 1);
  const out: Entry[] = [];
  for (let d = 1; d <= dim; d++) out.push(...fixedCountForDate(entries, ledger, `${y}-${pad(m)}-${pad(d)}`, floorYm));
  return out;
}

/** 그 달 고정 항목 중 afterDay일 뒤에 올 것 (아직 안 나가고 안 들어온 예정분) */
export function fixedPendingAfter(entries: Entry[] | null | undefined, ledger: LedgerData | null | undefined, ym: number, afterDay: number, floorYm: number | null = null): Entry[] {
  const y = Math.floor(ym / 100), m = ym % 100;
  const dim = daysIn(y, m - 1);
  const out: Entry[] = [];
  for (let d = afterDay + 1; d <= dim; d++) out.push(...fixedCountForDate(entries, ledger, `${y}-${pad(m)}-${pad(d)}`, floorYm));
  return out;
}

export interface FixedRow { e: Entry; settled: Occ | null }

/** 그 날짜의 고정 항목과, 실제 기록으로 들어왔으면 그 기록 (합계에는 settled 가 없는 것만 센다) */
export function fixedRowsForDate(entries: Entry[] | null | undefined, ledger: LedgerData | null | undefined, dk: string, floorYm: number | null = null): FixedRow[] {
  const list = fixedForDate(entries || [], dk, floorYm);
  if (!list.length) return [];
  const ym = Number(dk.slice(0, 4)) * 100 + Number(dk.slice(5, 7));
  const settled = settledInMonth(ledger, entries, ym);
  // 매월 항목과 짝지어진 기록은 격주 짝으로 다시 쓰지 않는다
  const used = new Set<LedgerItem>([...settled.values()].map((o) => o.item));
  return list.map((e) => ({ e, settled: e.repeat === '격주' || e.repeat === '매년' ? biweeklySettled(ledger, e, dk, used) : settled.get(e.id) || null }));
}

/**
 * 격주 항목의 한 번(dk)이 실제 기록으로 들어왔나. 격주는 달마다 두세 번이라 회차마다 따로 짝짓는다.
 * 수입은 ±5일, 지출은 ±3일 안에서 매월 짝짓기와 같은 금액, 이름, 분류 규칙. 짝이 된 기록은 used 에 넣는다.
 */
export function biweeklySettled(ledger: LedgerData | null | undefined, e: Entry, dk: string, used: Set<LedgerItem> = new Set()): Occ | null {
  const win = e.type === 'income' ? 5 : 3;
  const base = parse(dk).getTime();
  const flat = flatten(ledger || {}, key(new Date(base - win * DAY)), key(new Date(base + win * DAY)));
  const ek = merchantKey(e.name || '');
  const amt = Number(e.amount) || 0;
  let best: Flat | null = null, bestScore = Infinity;
  for (const f of flat) {
    if (f.it.type !== e.type || used.has(f.it)) continue;
    const gap = Math.round((parse(f.dk).getTime() - base) / DAY);
    const rel = Math.abs(f.amount - amt) / Math.max(amt, 1);
    const byName = nameMatch(ek, f.key);
    let ok: boolean;
    if (byName) ok = rel <= (e.type === 'income' ? 0.4 : 0.5);
    else if (e.type === 'income') ok = rel <= 0.3 && catFits(e, f.it);
    else ok = rel <= 0.08 && catFits(e, f.it) && !(f.it.cardId && !f.it.acct);
    if (!ok) continue;
    const score = (byName ? 0 : 1) + rel + Math.abs(gap) / 30;
    if (score < bestScore) { bestScore = score; best = f; }
  }
  if (!best) return null;
  used.add(best.it);
  return { dk: best.dk, month: best.dk.slice(0, 7), day: best.day, amount: best.amount, item: best.it };
}

/** 그 날짜에 합계로 셀 고정 항목 */
export function fixedCountForDate(entries: Entry[] | null | undefined, ledger: LedgerData | null | undefined, dk: string, floorYm: number | null = null): Entry[] {
  return fixedRowsForDate(entries, ledger, dk, floorYm).filter((r) => !r.settled).map((r) => r.e);
}
