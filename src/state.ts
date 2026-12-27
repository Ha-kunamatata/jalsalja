// ════════════════════════════════════════════════════════
// state.ts — 앱 상태 관리 / 저장 / 로드
// ════════════════════════════════════════════════════════
import { cleanProfile } from './profileClean';
import { cleanCard, cleanCardBook, emptyCard, type CardData, type SavedCard } from './card/model';
import { STORAGE_KEY } from './config';
import { uid, isPastOrToday, showBadge, dateKey, today } from './utils';
import type { Entry, Card, LedgerData, LedgerItem, Goal, Asset, BudgetMap, WishItem, WatchlistItem, LedgerTemplate } from './types';
import { normalizeLoans, type Loan } from './loans';
import { normalizeNoSpendDays } from './rings';
import { migrateCategoryNames } from './categoryNames';
import { syncLinkedAsset, ledgerOnly, syncPeerAssets } from './assets';
import { cardPrepaidByDay } from './cardPrepaid';
import { syncSavingsAssets } from './savings';
import { trackAssetHistory } from './assetHistory';

declare global {
  interface Window {
    firebaseReady?: boolean;
    saveToFirebase?: (data: unknown) => Promise<boolean> | void;
    currentUser?: unknown;
  }
}

/** 화면 테마: 클린 라이트 / 딥 다크 / 웜 내추럴 */
export type ThemeName = 'clean' | 'dark' | 'warm';
export const THEMES: { key: ThemeName; label: string; desc: string; meta: string }[] = [
  { key: 'warm', label: '웜 내추럴', desc: '따뜻한 베이지와 숲색', meta: '#F6F3EE' },
  { key: 'clean', label: '클린 라이트', desc: '하얗고 깔끔하게', meta: '#F2F4F6' },
  { key: 'dark', label: '딥 다크', desc: '검정 바탕에 라임 포인트', meta: '#0B0C0F' },
];
/** 예전 값('light' 등)이나 잘못된 값을 지금 테마 이름으로 맞춘다 */
export function normalizeTheme(t: unknown): ThemeName {
  if (t === 'clean' || t === 'dark' || t === 'warm') return t;
  if (t === 'light') return 'clean';
  return 'warm';
}

export interface StateShape {
  balance: number;
  dangerLine: number;
  entries: Entry[];
  cards: Card[] | null;
  cardData: Record<string, Record<string, number>>;
  checkData: Record<string, unknown>;
  ledgerData: LedgerData;
  appliedCheckData: Record<string, number>;
  goals: Goal[];
  theme: ThemeName;
  assets: Asset[];
  /** 대출 (예전 데이터엔 없을 수 있다) */
  loans: Loan[];
  budgets: BudgetMap;
  badges: string[];
  streak: { count: number; lastDate: string };
  wishlist: WishItem[];
  watchlist: WatchlistItem[];
  geminiKey: string;
  ledgerTemplates: LedgerTemplate[];
  /** 순자산 기록. assets, debt 가 있으면 total 은 대출을 뺀 순자산 (예전 기록엔 없다) */
  netWorthHistory: { ym: number; total: number; assets?: number; debt?: number }[];
  lastSeenMonth: number;
  budgetCarryover: Record<string, number>;
  dismissedRecurringMemos: string[];
  /** 내역 불러오기에서 사용자가 고친 분류: 'expense:가맹점키' → 카테고리 */
  catRules: Record<string, string>;
  subsIgnored: string[];
  /** 프로필 탭: 부를 이름, 한 줄 소개, 태그 */
  profile: { nick: string; bio: string; tags: string[] };
  /** 전자명함 (card/model.ts) */
  card: CardData;
  /** 받은 명함첩 */
  cardBook: SavedCard[];
  /** 잔고 예측에 가계부 기반 생활비 추정을 넣을지 */
  forecastEstimate: boolean;
  /** 여윳돈 비교에 쓰는 세후 예금 금리 (연 %, 예전 데이터엔 없다) */
  depositRate: number;
  /** 오늘의 잘살자 링: "오늘 지출 없음"으로 표시한 날 (예전 데이터엔 없다, rings.ts) */
  noSpendDays: string[];
  /** 내 이름(예금주). 불러온 내역에서 내 통장끼리 옮긴 돈을 찾을 때 쓴다 (예전 데이터엔 없다) */
  ownerName?: string;
  /** cardData 중 가계부 카드 기록에서 자동으로 채운 칸 ('YYYYMM|카드id'). 없는 칸은 사람이 직접 적은 카드값 */
  cardAuto?: Record<string, 1>;
  /** 연말정산 카드 공제 어림에 쓰는 올해 총급여 (원, 없으면 0) */
  taxPay?: number;
}

/** 세후 예금 금리 기본값 (연 %) */
export const DEFAULT_DEPOSIT_RATE = 3;
/** 세후 예금 금리: 0~20 사이 숫자만, 아니면 기본값 */
export function normalizeDepositRate(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 20 ? Math.round(n * 100) / 100 : DEFAULT_DEPOSIT_RATE;
}

/** 총급여: 0~100억 사이 정수 원, 아니면 0 */
export function normalizeTaxPay(v: unknown): number {
  const n = typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) && n > 0 && n <= 10_000_000_000 ? Math.round(n) : 0;
}

export const DEFAULT_CARDS: Card[] = [];

export const state: StateShape = {
  balance: 0,
  dangerLine: 100000,
  entries: [],
  cards: null,
  cardData: {},
  checkData: {},
  ledgerData: {},
  appliedCheckData: {},
  goals: [],
  theme: 'warm',
  assets: [],
  loans: [],
  budgets: {},
  badges: [],
  streak: { count: 0, lastDate: '' },
  wishlist: [],
  watchlist: [],
  geminiKey: '',
  ledgerTemplates: [],
  netWorthHistory: [],
  lastSeenMonth: 0,
  budgetCarryover: {},
  dismissedRecurringMemos: [],
  catRules: {},
  subsIgnored: [],
  profile: { nick: '', bio: '', tags: [] },
  card: emptyCard(),
  cardBook: [],
  forecastEstimate: true,
  depositRate: DEFAULT_DEPOSIT_RATE,
  noSpendDays: [],
};

// ── 상태 완전 초기화 (계정 전환 시 메모리 상태 리셋) ──
export function resetState(): void {
  state.balance           = 0;
  state.dangerLine        = 100000;
  state.entries           = [];
  state.cards             = null;
  state.cardData          = {};
  state.checkData         = {};
  state.ledgerData        = {};
  state.appliedCheckData  = {};
  state.goals             = [];
  state.theme             = 'warm';
  state.assets            = [];
  state.loans             = [];
  state.budgets           = {};
  state.badges            = [];
  state.streak            = { count: 0, lastDate: '' };
  state.wishlist          = [];
  state.watchlist         = [];
  state.geminiKey         = '';
  state.ledgerTemplates   = [];
  state.netWorthHistory   = [];
  state.lastSeenMonth     = 0;
  state.budgetCarryover   = {};
  state.dismissedRecurringMemos = [];
  state.catRules = {};
  state.subsIgnored = [];
  state.profile = { nick: '', bio: '', tags: [] };
  state.card = emptyCard();
  state.cardBook = [];
  state.forecastEstimate = true;
  state.depositRate = DEFAULT_DEPOSIT_RATE;
  state.noSpendDays = [];
  state.taxPay = 0;
  delete state.ownerName;
  delete state.cardAuto;
}

// ── 저장 ──────────────────────────────────────────────
export function save(): void {
  syncLinkedAsset(state.assets, state.balance);
  syncSavingsAssets(state.assets, dateKey(today()));
  trackAssetHistory(state.assets, dateKey(today()));
  // 예적금, 카드 실적 알림을 다시 적는다 (몇 초 모아서 한 번)
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    void import('./spaceNotesView').then((m) => m.scheduleSpaceNotes()).catch(() => {});
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {}

  // 클라우드에 닿기 전까지는 '안 올린 기록'으로 표시해 둔다: 다음에 켤 때 클라우드가 덮어쓰지 않게
  // (로그인 확인 전에 적은 것도 포함)
  const uid = localStorage.getItem('cashflow_uid') || '';
  const mark = `${uid}:${Date.now()}`;
  if (uid && !(typeof document !== 'undefined' && document.documentElement.classList.contains('is-demo'))) {
    try { localStorage.setItem(DIRTY_KEY, mark); } catch (_) {}
  }
  if (window.firebaseReady && window.saveToFirebase) {
    // API 키는 기기 로컬 전용 — 클라우드로 동기화하지 않음 (household/공유 코드
    // 노출 시 함께 새는 것을 방지)
    const cloudPayload = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
    delete cloudPayload.geminiKey;
    delete cloudPayload.alphaVantageKey; // 예전 버전이 남긴 값 정리

    const result = window.saveToFirebase(cloudPayload);
    if (result && typeof (result as Promise<boolean>).then === 'function') {
      (result as Promise<boolean>).then((ok) => {
        if (ok === false) { showBadge('동기화하지 못했어요. 인터넷에 연결되면 다시 올릴게요'); return; }
        // 그사이 또 저장했으면 그 표시는 그 저장이 지운다
        try { if (localStorage.getItem(DIRTY_KEY) === mark) localStorage.removeItem(DIRTY_KEY); } catch (_) {}
      });
    }
  }
}

/** 클라우드에 아직 못 올린 가계부가 있으면 'uid:시각' */
export const DIRTY_KEY = 'cashflow_dirty';
/** 이 계정에 아직 못 올린 가계부가 있나 */
export function hasUnsent(uid: string): boolean {
  try { return (localStorage.getItem(DIRTY_KEY) || '').startsWith(`${uid}:`); } catch { return false; }
}

// ── 상태 유효성 검사 ──────────────────────────────────
export function validateState(d: unknown): d is Partial<StateShape> {
  if (typeof d !== 'object' || d === null || Array.isArray(d)) return false;
  const o = d as Record<string, unknown>;
  if ('balance'          in o && typeof o.balance !== 'number') return false;
  if ('dangerLine'       in o && typeof o.dangerLine !== 'number') return false;
  if ('entries'          in o && !Array.isArray(o.entries)) return false;
  if ('goals'            in o && !Array.isArray(o.goals)) return false;
  if ('cardData'         in o && (typeof o.cardData !== 'object' || Array.isArray(o.cardData))) return false;
  if ('ledgerData'       in o && (typeof o.ledgerData !== 'object' || Array.isArray(o.ledgerData))) return false;
  if ('appliedCheckData' in o && (typeof o.appliedCheckData !== 'object' || Array.isArray(o.appliedCheckData))) return false;
  if ('assets'   in o && !Array.isArray(o.assets))   return false;
  if ('loans'    in o && !Array.isArray(o.loans))    return false;
  if ('badges'   in o && !Array.isArray(o.badges))   return false;
  if ('budgets'  in o && (typeof o.budgets  !== 'object' || Array.isArray(o.budgets)))  return false;
  if ('streak'   in o && (typeof o.streak   !== 'object' || Array.isArray(o.streak)))   return false;
  return true;
}

// ── 로드 ──────────────────────────────────────────────
export function load(): void {
  try {
    const d = localStorage.getItem(STORAGE_KEY);
    if (d) {
      const parsed: unknown = JSON.parse(d);
      if (validateState(parsed)) Object.assign(state, parsed);
    }
  } catch (_) {}
  if (!state.wishlist)        state.wishlist        = [];
  if (!state.watchlist)       state.watchlist       = [];
  state.loans = normalizeLoans(state.loans);
  state.depositRate = normalizeDepositRate(state.depositRate);
  if (!state.ledgerTemplates) state.ledgerTemplates = [];
  if (!state.netWorthHistory) state.netWorthHistory = [];
  if (!state.budgetCarryover) state.budgetCarryover = {};
  if (!state.lastSeenMonth)   state.lastSeenMonth   = 0;
  if (!state.dismissedRecurringMemos) state.dismissedRecurringMemos = [];
  if (!state.catRules || typeof state.catRules !== 'object') state.catRules = {};
  if (!Array.isArray(state.subsIgnored)) state.subsIgnored = [];
  state.profile = cleanProfile(state.profile || {});
  state.card = cleanCard(state.card);
  state.cardBook = cleanCardBook(state.cardBook);
  if (typeof state.forecastEstimate !== 'boolean') state.forecastEstimate = true;
  state.noSpendDays = normalizeNoSpendDays(state.noSpendDays);
  state.taxPay = normalizeTaxPay(state.taxPay);
  // 예전 분류 이름(가운데 점)을 고쳤으면 이 기기 저장본도 바로 고친다
  if (migrateCategoryNames(state)) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* 저장 불가 */ }
  }
}

// ── checkData → ledgerData 마이그레이션 ───────────────
export function migrateLedger(): void {
  if (!state.ledgerData) state.ledgerData = {};
  if (!state.checkData)  state.checkData  = {};

  const hasLedger = Object.keys(state.ledgerData).length > 0;
  if (hasLedger) return;

  for (const [dk, amount] of Object.entries(state.checkData)) {
    const amt = Number(amount);
    if (amt > 0) {
      state.ledgerData[dk] = [{
        id: uid(),
        type: 'expense',
        category: '기타',
        amount: amt,
        memo: '',
      } as LedgerItem];
    }
  }
}

// ── 카드값: 직접 적은 것과 가계부에서 채운 것 ─────────────
/** 그 달 그 카드로 가계부에 적은 지출 합계. 불러온 명세서(acct)는 잔고에서 빠진 적이 없어 카드값 셈에는 넣지 않는다 */
export function ledgerCardTotal(ledger: LedgerData | null | undefined, ym: string, cardId: string): number {
  const prefix = `${ym.slice(0, 4)}-${ym.slice(4, 6)}-`;
  let s = 0;
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (!dk.startsWith(prefix)) continue;
    for (const i of items || []) if (i.type === 'expense' && i.cardId === cardId && !i.acct) s += Number(i.amount) || 0;
  }
  return s;
}

/** 예전 데이터: 가계부 카드 합계와 똑같은 카드값은 자동으로 채운 것으로 본다 */
export function guessCardAuto(cardData: Record<string, Record<string, number>> | null | undefined, ledger: LedgerData | null | undefined): Record<string, 1> {
  const out: Record<string, 1> = {};
  for (const [ym, cards] of Object.entries(cardData || {})) {
    for (const [id, v] of Object.entries(cards || {})) {
      if ((Number(v) || 0) === ledgerCardTotal(ledger, ym, id)) out[`${ym}|${id}`] = 1;
    }
  }
  return out;
}

/**
 * 가계부 카드 기록이 바뀐 뒤 카드값 칸을 맞춘다.
 * 자동으로 채운 칸(또는 빈 칸)만 가계부 합계로 바꾸고, 사람이 직접 적은 카드값은 그대로 둔다
 * (직접 적은 값은 가계부 기록을 포함한 금액이라 합계에서 max 로 쓴다).
 */
export function syncCardAuto(s: Pick<StateShape, 'cardData' | 'ledgerData' | 'cardAuto'>, ym: string, cardId: string): void {
  if (!s.cardData) s.cardData = {};
  if (!s.cardAuto) s.cardAuto = {};
  const k = `${ym}|${cardId}`;
  const cur = s.cardData[ym]?.[cardId];
  if (cur != null && !s.cardAuto[k]) return;
  const total = ledgerCardTotal(s.ledgerData, ym, cardId);
  if (total > 0) {
    (s.cardData[ym] ||= {})[cardId] = total;
    s.cardAuto[k] = 1;
  } else {
    if (s.cardData[ym]) {
      delete s.cardData[ym][cardId];
      if (!Object.keys(s.cardData[ym]).length) delete s.cardData[ym];
    }
    delete s.cardAuto[k];
  }
}

// ── 가계부 → 잔고 반영 ────────────────────────────────
/** 카드 쓸 때 이미 뺀 돈은 은행 카드대금 줄에서 다시 빼지 않는다 (날짜별 금액) */
export function cardPrepaidNow(): Map<string, number> {
  return cardPrepaidByDay(state.ledgerData || {}, (state.cards && state.cards.length ? state.cards : DEFAULT_CARDS) as Card[], dateKey(today()));
}

/** 그날 가계부 기록이 잔고에서 뺄 돈 (수입은 마이너스). 다른 통장 줄은 빼고, 카드 쓸 때 이미 뺀 대금도 뺀다 */
export function ledgerDayRaw(dk: string, prepaid: Map<string, number>): number {
  // 다른 통장 내역(acct)은 그 통장 잔액에만 들어 있다. 가계부 잔고는 가계부 통장 내역만 반영한다
  const items = ledgerOnly(state.ledgerData?.[dk] || []);
  const expense = items.filter(i => i.type === 'expense').reduce((s, i) => s + i.amount, 0);
  const income  = items.filter(i => i.type === 'income' ).reduce((s, i) => s + i.amount, 0);
  return expense - income - (prepaid.get(dk) || 0);
}

export function syncLedgerToBalance(): void {
  if (!state.appliedCheckData) state.appliedCheckData = {};
  if (!state.ledgerData)       state.ledgerData       = {};

  const allKeys = new Set([
    ...Object.keys(state.ledgerData),
    ...Object.keys(state.appliedCheckData),
  ]);

  const prepaid = cardPrepaidNow();
  for (const dk of allKeys) {
    const raw     = ledgerDayRaw(dk, prepaid);
    const applied = Number(state.appliedCheckData[dk] || 0);
    const target  = isPastOrToday(dk) ? raw : 0;
    const delta   = target - applied;

    if (delta !== 0) state.balance -= delta;

    if (target !== 0) state.appliedCheckData[dk] = target;
    else              delete state.appliedCheckData[dk];
  }
  // 이체, 저축 기록이 가리키는 내 자산도 같이 맞춘다 (잔고가 준 만큼 그 자산이 늘어 순자산이 그대로)
  syncPeerAssets(state.assets, state.ledgerData, dateKey(today()));
}

export { syncLedgerToBalance as syncCheckDataToBalance };

// ── state 필드 초기화 (누락 필드 보완) ────────────────
/** 예전 분류 이름을 고쳤으면 true (클라우드에도 다시 저장할지 정할 때 쓴다) */
export function ensureStateFields(): boolean {
  state.theme = normalizeTheme(state.theme);
  if (!state.goals)           state.goals           = [];
  if (!state.checkData)       state.checkData       = {};
  if (!state.ledgerData)      state.ledgerData      = {};
  if (!state.assets)          state.assets          = [];
  state.loans = normalizeLoans(state.loans);
  state.depositRate = normalizeDepositRate(state.depositRate);
  if (!state.budgets)         state.budgets         = {};
  if (!state.badges)          state.badges          = [];
  if (!state.streak)          state.streak          = { count: 0, lastDate: '' };
  if (!state.wishlist)        state.wishlist        = [];
  if (!state.watchlist)       state.watchlist       = [];
  if (!state.cards)           state.cards           = null;
  if (!state.netWorthHistory) state.netWorthHistory = [];
  if (!state.budgetCarryover) state.budgetCarryover = {};
  if (!state.dismissedRecurringMemos) state.dismissedRecurringMemos = [];
  if (!state.catRules || typeof state.catRules !== 'object') state.catRules = {};
  if (!Array.isArray(state.subsIgnored)) state.subsIgnored = [];
  state.profile = cleanProfile(state.profile || {});
  state.card = cleanCard(state.card);
  state.cardBook = cleanCardBook(state.cardBook);
  if (typeof state.forecastEstimate !== 'boolean') state.forecastEstimate = true;
  state.noSpendDays = normalizeNoSpendDays(state.noSpendDays);
  if (!state.cardAuto || typeof state.cardAuto !== 'object') state.cardAuto = guessCardAuto(state.cardData, state.ledgerData);
  return migrateCategoryNames(state);
}

export function initDefaultData(): void {
  ensureStateFields();
}
