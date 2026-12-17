// ════════════════════════════════════════════════════════
// assets.ts — 자산 관리 헬퍼
// ════════════════════════════════════════════════════════
import type { Asset, Entry, LedgerData } from './types';
import { totalDebtAt, type Loan } from './loans';
import { fixedActiveIn } from './fixedSync';

export interface AssetTypeDef {
  icon: string;
  label: string;
}

export const ASSET_TYPES: Readonly<Record<string, AssetTypeDef>> = {
  bank:        { icon: '🏦', label: '은행 통장' },
  savings:     { icon: '💰', label: '적금/예금' },
  investment:  { icon: '📈', label: '주식/ETF' },
  cash:        { icon: '💵', label: '현금' },
  crypto:      { icon: '🪙', label: '가상화폐' },
  real_estate: { icon: '🏠', label: '부동산' },
  other:       { icon: '📦', label: '기타' },
};

export const ASSET_PURPOSES = ['생활비', '비상금', '투자금', '저축', '자유'] as const;

export const PURPOSE_COLORS: Readonly<Record<string, string>> = {
  생활비: 'var(--k1t)',
  비상금: 'var(--k4t)',
  투자금: 'var(--k0t)',
  저축:   'var(--k2t)',
  자유:   'var(--k5t)',
};

export function getTotalAssets(assets: Asset[] | null | undefined): number {
  return (assets || []).reduce((s, a) => s + a.amount, 0);
}

export function getUsableMoney(assets: Asset[] | null | undefined): number {
  return (assets || [])
    // 부동산(전세금, 집)은 당장 꺼내 쓸 수 없고, 저축(적금, 예금)은 깨야 쓸 수 있는 돈이라 뺀다
    .filter((a) => !['비상금', '투자금', '저축'].includes(a.purpose) && a.type !== 'real_estate')
    .reduce((s, a) => s + a.amount, 0);
}

export function getAssetsByPurpose(assets: Asset[] | null | undefined): Record<string, number> {
  const map: Record<string, number> = {};
  for (const a of assets || []) {
    map[a.purpose] = (map[a.purpose] || 0) + a.amount;
  }
  return map;
}

/** 바로 꺼내 쓸 수 있는 자산 (통장, 예적금, 현금) */
export const LIQUID_TYPES = new Set(['bank', 'savings', 'cash']);

export function liquidAssets(assets: Asset[] | null | undefined): number {
  // 비상금으로 정해 둔 돈은 종류가 '기타'여도 꺼내 쓸 돈으로 본다 (부동산 제외)
  return (assets || []).filter((a) => LIQUID_TYPES.has(a.type) || (a.purpose === '비상금' && a.type !== 'real_estate')).reduce((s, a) => s + (Number(a.amount) || 0), 0);
}

/** 한 달에 꼭 나가는 고정 지출 (매월, 격주, 매년을 한 달로 환산) */
export function monthlyFixedExpense(entries: Entry[] | null | undefined, ym: number): number {
  let s = 0;
  for (const e of entries || []) {
    // 시작 달 전, 종료 달 뒤는 안 센다
    // 적금 같은 '저축'은 꼭 나가야 하는 돈이 아니라 뺀다
    if (e.type !== 'expense' || e.category === '저축' || !fixedActiveIn(e, ym)) continue;
    if (e.repeat === '매월') s += Number(e.amount) || 0;
    else if (e.repeat === '격주') s += ((Number(e.amount) || 0) * 26) / 12;
    else if (e.repeat === '매년') s += (Number(e.amount) || 0) / 12;
  }
  return Math.round(s);
}

export interface Runway {
  months: number;
  liquid: number;
  need: number;
  level: 'low' | 'ok' | 'good';
}

/** 비상금 지수: 지금 꺼내 쓸 수 있는 돈으로 수입 없이 몇 달 버티나 (3개월 미만 부족, 6개월 이상 넉넉) */
export function runway(liquid: number, need: number): Runway | null {
  if (!(need > 0)) return null;
  const months = Math.max(0, liquid) / need;
  return { months, liquid, need, level: months < 3 ? 'low' : months < 6 ? 'ok' : 'good' };
}

// ── 순자산 = 자산 − 대출 남은 원금 ────────────────────────
/** 순자산 기록 한 달. debt 가 있으면 total 은 대출을 뺀 순자산. 예전 기록엔 assets, debt 가 없고 total 이 자산 합이다 */
export interface NetWorthPoint {
  ym: number;
  total: number;
  assets?: number;
  debt?: number;
}

/** 마이너스로 적은 자산. 대출 탭에도 같은 빚이 있으면 두 번 빠질 수 있다 */
export function negativeAssets(assets: Asset[] | null | undefined): Asset[] {
  return (assets || []).filter((a) => (Number(a.amount) || 0) < 0);
}

/** 이번 달 기록을 넣거나 바꾼다 (최근 24개월만). 원래 배열은 건드리지 않는다 */
export function upsertNetWorth(history: NetWorthPoint[] | null | undefined, ym: number, assets: number, debt: number): NetWorthPoint[] {
  const point: NetWorthPoint = { ym, total: assets - debt, assets, debt };
  const rest = (history || []).filter((h) => h && h.ym !== ym);
  return [...rest, point].sort((a, b) => a.ym - b.ym).slice(-24);
}

export interface NetWorthShown {
  ym: number;
  net: number;
  /** 대출을 빼기 전 기록이라 그달 대출 잔액을 일정으로 추정해 뺐다 */
  estimated: boolean;
}

/**
 * 화면에 보일 순자산 추이. 대출을 빼기 전 기록(debt 없음)은 그달 말(이번 달이면 오늘)
 * 대출 남은 원금을 일정으로 추정해 뺀다. 그래서 대출을 넣은 달에 그래프가 뚝 떨어지지 않는다.
 */
export function netWorthSeries(history: NetWorthPoint[] | null | undefined, loans: Loan[] | null | undefined, now: Date): NetWorthShown[] {
  return (history || []).filter((h) => h && Number.isFinite(h.ym) && Number.isFinite(h.total)).map((h) => {
    if (typeof h.debt === 'number') return { ym: h.ym, net: h.total, estimated: false };
    const y = Math.floor(h.ym / 100), m = (h.ym % 100) - 1;
    const end = new Date(y, m + 1, 1);
    const at = end.getTime() > now.getTime() ? now : end;
    const debt = totalDebtAt(loans, at);
    return { ym: h.ym, net: h.total - debt, estimated: debt > 0 };
  });
}

// ── 가계부 통장 연결, 여러 통장 ──────────────────────────
// 토스, 뱅크샐러드처럼 모든 통장을 합쳐 자산을 보고, 지출은 통장과 상관없이 하나로 센다.
// 가계부 잔고(state.balance)는 '가계부 통장' 한 개의 잔액이고, 다른 통장은 자산 목록에서 따로 센다.

/** 가계부 잔고와 연결된 자산 (없으면 null) */
export function ledgerAsset(assets: Asset[] | null | undefined): Asset | null {
  return (assets || []).find((a) => a.link === 'ledger') || null;
}

/** 연결된 자산의 금액을 잔고에 맞춘다. 바뀌었으면 true */
export function syncLinkedAsset(assets: Asset[] | null | undefined, balance: number): boolean {
  const a = ledgerAsset(assets);
  const b = Number(balance) || 0;
  if (!a || a.amount === b) return false;
  a.amount = b;
  return true;
}

/** 한 자산만 가계부와 연결한다 (id 가 없으면 모두 끊는다) */
export function setLedgerLink(assets: Asset[], id: string | null): void {
  for (const a of assets) {
    if (a.id === id) a.link = 'ledger';
    else if (a.link) delete a.link;
  }
}

/** 가계부 통장 내역만 (다른 통장 내역 acct 는 뺀다) */
export function ledgerOnly<T extends { acct?: string }>(items: T[]): T[] {
  return items.some((i) => i.acct) ? items.filter((i) => !i.acct) : items;
}

/** 내역을 불러올 수 있는 다른 통장 (통장, 예적금, 현금) */
export function accountAssets(assets: Asset[] | null | undefined): Asset[] {
  return (assets || []).filter((a) => a.link !== 'ledger' && LIQUID_TYPES.has(a.type));
}

const normName = (s: string) => s.replace(/[\s()（）*]/g, '');

/** 거래 설명에 내 이름(예금주)이 있으면 내 통장끼리 옮긴 돈으로 본다. 두 글자 이상일 때만 */
export function isSelfTransfer(desc: string, ownerName: string | null | undefined): boolean {
  const n = normName(ownerName || '');
  if (n.length < 2) return false;
  return normName(desc || '').includes(n);
}

interface SelfRow {
  desc: string;
  category: string;
  catSource: string;
  note: string;
  duplicate?: boolean;
  selfPrev?: { category: string; catSource: string; note: string };
}

/** 불러온 내역에서 내 이름이 적힌 거래를 '이체, 내 계좌 이동'으로 바꾼다. 이름을 바꾸거나 지우면 원래대로. 바꾼 건수 */
export function markSelfTransfers<T extends SelfRow>(rows: T[], ownerName: string | null | undefined): number {
  let n = 0;
  for (const r of rows) {
    if (!r.duplicate && isSelfTransfer(r.desc, ownerName)) {
      if (!r.selfPrev) r.selfPrev = { category: r.category, catSource: r.catSource, note: r.note };
      r.category = '이체';
      r.catSource = 'keyword';
      r.note = '내 계좌 이동';
      n++;
    } else if (r.selfPrev) {
      Object.assign(r, r.selfPrev);
      delete r.selfPrev;
    }
  }
  return n;
}

// ── 통장 쪼개기 추천 ──────────────────────────────────────
// 토스, 뱅크샐러드에서 흔히 권하는 방식: 생활비 통장(한 달 쓸 돈), 비상금 통장(한 달 필요한 돈의 3~6배),
// 남는 돈은 저축, 투자 통장. 지금 가진 돈이 어디에 얼마 있는지 보고, 옮기면 좋은 돈 하나를 알려 준다.

export interface SplitBucket {
  key: 'living' | 'emergency' | 'saving';
  label: string;
  now: number;
  /** 권하는 금액 (저축은 목표가 없어 null) */
  target: number | null;
}

export interface SplitAdvice {
  need: number; // 한 달 필요한 돈 (고정 지출 + 생활비)
  buckets: SplitBucket[];
  /** 옮기면 좋은 돈: from → to, 금액 */
  move: { from: SplitBucket['key']; to: SplitBucket['key']; amount: number } | null;
  /** 비상금이 몇 달치인지 */
  emergencyMonths: number;
}

/**
 * living: 가계부 잔고(가계부 통장) + 생활비 용도 통장(연결 통장 빼고)
 * emergency: 비상금 용도 (꺼내 쓸 수 있는 것)
 * saving: 저축, 투자금 용도
 * 생활비 통장 목표 = 한 달 필요한 돈의 1.2배 (월급 전 며칠 여유), 비상금 목표 = 3개월 (넉넉히 6개월)
 */
export function splitAdvice(assets: Asset[] | null | undefined, balance: number, need: number): SplitAdvice | null {
  if (!(need > 0)) return null;
  const list = (assets || []).filter((a) => a.link !== 'ledger');
  const sum = (f: (a: Asset) => boolean) => list.filter(f).reduce((s, a) => s + Math.max(0, Number(a.amount) || 0), 0);
  const living = Math.max(0, balance || 0) + sum((a) => a.purpose === '생활비' && LIQUID_TYPES.has(a.type));
  const emergency = sum((a) => a.purpose === '비상금' && a.type !== 'real_estate');
  const saving = sum((a) => a.purpose === '저축' || a.purpose === '투자금');
  const livingT = Math.round(need * 1.2);
  const emerT = need * 3;
  const buckets: SplitBucket[] = [
    { key: 'living', label: '생활비 통장', now: living, target: livingT },
    { key: 'emergency', label: '비상금 통장', now: emergency, target: emerT },
    { key: 'saving', label: '저축, 투자', now: saving, target: null },
  ];
  // 만원 단위로 끊어 권한다
  const man = (v: number) => Math.floor(v / 10000) * 10000;
  let move: SplitAdvice['move'] = null;
  const extraLiving = man(living - livingT);
  const lackEmer = Math.max(0, emerT - emergency);
  if (extraLiving >= 10000 && lackEmer > 0) move = { from: 'living', to: 'emergency', amount: Math.min(extraLiving, Math.ceil(lackEmer / 10000) * 10000) };
  else if (extraLiving >= 100000 && lackEmer <= 0) move = { from: 'living', to: 'saving', amount: extraLiving };
  else if (living < need && emergency > 0) {
    // 생활비가 한 달치도 안 되면 비상금에서 꺼내 쓰는 게 아니라 지출을 줄여야 한다: 옮기기는 권하지 않는다
    move = null;
  }
  return { need, buckets, move, emergencyMonths: emergency / need };
}

// ── 이체, 저축 기록으로 다른 자산 금액 맞추기 ─────────────────
/** 가계부에서 돈을 옮길 수 있는 내 자산 (가계부 통장 자신과 부동산은 빼고) */
export function peerAssets(assets: Asset[] | null | undefined): Asset[] {
  return (assets || []).filter((a) => a.link !== 'ledger' && a.type !== 'real_estate');
}

/**
 * 가계부 통장에서 비상금 통장으로 50만 원 옮긴 기록(peer)이 있으면, 잔고가 줄어든 만큼 그 자산이 는다.
 * 오늘까지의 기록만, 자산마다 이미 더한 돈(peerApplied)과의 차이만큼 바꾼다 (기록을 지우거나 고쳐도 맞는다).
 * 다른 통장 줄(acct)은 가계부 잔고와 상관없으니 안 센다. 바뀐 자산이 있으면 true.
 */
export function syncPeerAssets(assets: Asset[] | null | undefined, ledger: LedgerData | null | undefined, todayKey: string): boolean {
  const want = new Map<string, number>();
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (dk > todayKey) continue;
    for (const it of items || []) {
      if (!it.peer || it.acct) continue;
      const v = Math.max(0, Number(it.amount) || 0) * (it.type === 'expense' ? 1 : -1);
      want.set(it.peer, (want.get(it.peer) || 0) + v);
    }
  }
  let changed = false;
  for (const a of assets || []) {
    if (a.link === 'ledger') continue;
    const target = want.get(a.id) || 0;
    const applied = Number(a.peerApplied) || 0;
    if (target === applied) continue;
    // 낸 돈으로 금액을 맞추는 적금은 저축 기록으로 또 더하지 않는다 (적어 둔 몫만 기억)
    if (a.autoPaid && a.savKind === 'installment') {
      if (target) a.peerApplied = target; else delete a.peerApplied;
      changed = true;
      continue;
    }
    a.amount = (Number(a.amount) || 0) + (target - applied);
    if (target) a.peerApplied = target; else delete a.peerApplied;
    changed = true;
  }
  return changed;
}
