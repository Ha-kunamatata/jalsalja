// ════════════════════════════════════════════════════════
// money/ledgerDoctor.ts — 가계부 점검 (순수 계산)
//  불러오기를 여러 번 하거나 직접 적은 것과 불러온 것이 섞이면 같은 거래가 두 번 들어간다.
//  1) 겹친 거래: 같은 종류, 같은 금액, 같은 가게(이름이 같거나 한쪽이 다른 쪽을 품음), 하루 차이 안,
//     그리고 '서로 다른 출처'일 때만 (같은 파일 안의 똑같은 두 줄, 직접 적은 커피 두 잔은 진짜 두 번일 수 있다)
//  2) 내 통장끼리 오간 돈: 같은 날(하루 차이 안) 같은 금액이 한 출처에선 나가고 다른 출처에선 들어온 것.
//     둘 다 '이체'로 두면 지출과 수입에서 빠진다.
// ════════════════════════════════════════════════════════
import type { LedgerData, LedgerItem } from '../types';
import { merchantKey } from '../bankImport';

const DAY = 86400000;
const t = (dk: string) => { const [y, m, d] = dk.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

/** 어디서 왔나: 불러오기 묶음, 다른 통장, 직접 적음 */
export function sourceOf(it: LedgerItem): string {
  return `${it.acct || ''}|${it.imp || 'manual'}`;
}

function nameKey(it: LedgerItem) {
  return merchantKey(it.memo || '') || merchantKey(it.category || '');
}

function sameName(a: string, b: string) {
  if (!a || !b) return false;
  return a === b || (a.length >= 3 && b.includes(a)) || (b.length >= 3 && a.includes(b));
}

interface Flat { dk: string; it: LedgerItem; key: string; src: string; time: number }

export interface DupFix {
  id: string;
  /** 남길 기록 */
  keep: { dk: string; item: LedgerItem };
  /** 지울 기록 (겹친 것) */
  drop: { dk: string; item: LedgerItem }[];
}

export interface PairFix {
  id: string;
  out: { dk: string; item: LedgerItem };
  in: { dk: string; item: LedgerItem };
}

export interface DoctorReport {
  dups: DupFix[];
  pairs: PairFix[];
}

function flatten(ledger: LedgerData): Flat[] {
  const out: Flat[] = [];
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dk)) continue;
    for (const it of items || []) {
      if (!((Number(it.amount) || 0) > 0)) continue;
      out.push({ dk, it, key: nameKey(it), src: sourceOf(it), time: t(dk) });
    }
  }
  return out.sort((a, b) => a.time - b.time || (a.it.id < b.it.id ? -1 : 1));
}

/** 직접 적은 것을 남긴다 (사용자가 고친 분류, 카드가 붙어 있다). 아니면 먼저 들어온 것 */
function keepFirst(a: Flat, b: Flat): Flat {
  const am = !a.it.imp, bm = !b.it.imp;
  if (am !== bm) return am ? a : b;
  if (!!a.it.cardId !== !!b.it.cardId) return a.it.cardId ? a : b;
  return a;
}

export function diagnose(ledger: LedgerData | null | undefined): DoctorReport {
  const flat = flatten(ledger || {});
  const used = new Set<LedgerItem>();
  const dups: DupFix[] = [];

  // ── 겹친 거래 ──
  for (let i = 0; i < flat.length; i++) {
    const a = flat[i];
    if (used.has(a.it)) continue;
    const group: Flat[] = [a];
    for (let j = i + 1; j < flat.length && flat[j].time - a.time <= DAY; j++) {
      const b = flat[j];
      if (used.has(b.it) || b.it.type !== a.it.type || b.it.amount !== a.it.amount) continue;
      if (!sameName(a.key, b.key)) continue;
      // 같은 출처끼리는 진짜 두 번일 수 있다. 그룹 안 어느 것과도 출처가 달라야 겹친 것으로 본다
      if (group.some((g) => g.src === b.src)) continue;
      group.push(b);
    }
    if (group.length < 2) continue;
    const keep = group.reduce((k, g) => keepFirst(k, g));
    for (const g of group) used.add(g.it);
    dups.push({
      id: `dup:${keep.it.id}`,
      keep: { dk: keep.dk, item: keep.it },
      drop: group.filter((g) => g !== keep).map((g) => ({ dk: g.dk, item: g.it })),
    });
  }

  // ── 내 통장끼리 오간 돈 ──
  const pairs: PairFix[] = [];
  const paired = new Set<LedgerItem>();
  const outs = flat.filter((f) => f.it.type === 'expense' && f.it.category !== '이체' && !used.has(f.it) && f.it.amount >= 10000 && !(f.it.cardId && !f.it.acct));
  const ins = flat.filter((f) => f.it.type === 'income' && f.it.category !== '이체' && !used.has(f.it) && f.it.amount >= 10000);
  for (const o of outs) {
    let best: Flat | null = null;
    for (const n of ins) {
      if (paired.has(n.it) || n.it.amount !== o.it.amount || n.src === o.src) continue;
      // 두 통장 내역이어야 한다 (적어도 한쪽은 불러온 것이거나 다른 통장)
      if (!o.it.imp && !n.it.imp && !o.it.acct && !n.it.acct) continue;
      const gap = Math.abs(n.time - o.time);
      if (gap > DAY) continue;
      if (!best || gap < Math.abs(best.time - o.time)) best = n;
    }
    if (best) {
      paired.add(best.it);
      pairs.push({ id: `pair:${o.it.id}:${best.it.id}`, out: { dk: o.dk, item: o.it }, in: { dk: best.dk, item: best.it } });
    }
  }
  return { dups, pairs };
}

export interface DoctorApply {
  next: LedgerData;
  removed: { date: string; item: LedgerItem }[];
  retyped: number;
}

/** 고른 것만 고친다: 겹친 거래는 지우고, 오간 돈은 둘 다 '이체'로 (원래 기록은 건드리지 않고 새 가계부를 만든다) */
export function applyDoctor(ledger: LedgerData, report: DoctorReport, pick: Set<string>): DoctorApply {
  const drop = new Set<LedgerItem>();
  const retype = new Map<LedgerItem, string>();
  for (const d of report.dups) if (pick.has(d.id)) for (const x of d.drop) drop.add(x.item);
  for (const p of report.pairs) {
    if (!pick.has(p.id)) continue;
    retype.set(p.out.item, '내 계좌 이동');
    retype.set(p.in.item, '내 계좌 이동');
  }
  const next: LedgerData = {};
  const removed: { date: string; item: LedgerItem }[] = [];
  let retyped = 0;
  for (const [dk, items] of Object.entries(ledger || {})) {
    const left: LedgerItem[] = [];
    for (const it of items || []) {
      if (drop.has(it)) { removed.push({ date: dk, item: it }); continue; }
      if (retype.has(it)) {
        left.push({ ...it, category: '이체' });
        retyped++;
        continue;
      }
      left.push(it);
    }
    if (left.length) next[dk] = left;
  }
  return { next, removed, retyped };
}
