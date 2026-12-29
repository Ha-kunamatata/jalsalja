// ════════════════════════════════════════════════════════
// types.ts — 앱 전체에서 사용되는 핵심 데이터 모델
// ════════════════════════════════════════════════════════

export type EntryType = 'income' | 'expense';

/** 고정 수입/지출 항목 (매월 반복 또는 1회) */
export interface Entry {
  id: string;
  type: EntryType;
  category: string;
  name: string;
  amount: number;
  date?: string; // 'YYYY-MM-DD' (1회성, 격주, 매년 항목의 기준일)
  repeat?: '매월' | '1회성' | '격주' | '매년';
  day?: number; // 매월 며칠 (repeat='매월')
  endMonth?: string; // 'YYYYMM' — 할부 종료월
  startMonth?: string; // 'YYYYMM' — 이 달부터 센다 (없으면 가계부 첫 기록 달부터)
  cardId?: string; // 카드 결제 항목인 경우
  memo?: string;
  imp?: string; // 내역 불러오기로 추가된 묶음 ID
  /** 은행 내역에서 이 항목으로 찍히는 이름들 (가맹점 키, 예: '우리금융캐피탈'). 다음 달부터 이름으로 바로 짝짓는다 */
  aliases?: string[];
}

/** 가계부 일별 항목 */
export interface LedgerItem {
  id: string;
  type: EntryType;
  category: string;
  amount: number;
  memo?: string;
  tag?: string | null;
  cardId?: string | null; // 결제 카드 ID (지출 시)
  imp?: string; // 내역 불러오기로 들어온 묶음 ID (되돌리기용)
  /** 이 기록이 어느 고정 항목의 그달 몫인지 (고정 항목 ID). 짝이 정해져 합계에 두 번 들어가지 않는다 */
  fixedId?: string;
  /** 이체, 저축할 때 돈이 간(수입이면 온) 내 자산 ID. 그 자산 금액이 같이 바뀐다 (syncPeerAssets) */
  peer?: string;
  acct?: string; // 가계부 통장이 아닌 곳의 내역: 다른 통장(자산 ID) 또는 'card'(신용카드 명세서). 지출 통계엔 넣고 가계부 잔고엔 반영하지 않는다
}

/** 가계부 데이터: { 'YYYY-MM-DD': LedgerItem[] } */
export type LedgerData = Record<string, LedgerItem[]>;

/** 저장된 가계부 템플릿 */
export interface LedgerTemplate {
  id: string;
  type: EntryType;
  category: string;
  amount: number;
  memo?: string;
  tag?: string | null;
  cardId?: string | null;
}

/** 카드 정의 */
export interface Card {
  id: string;
  name: string;
  payDay: number; // 결제일 (매월 며칠)
  color?: string;
  type?: 'credit' | 'debit'; // 신용카드 | 체크카드
  /** 혜택 받으려고 한 달에 써야 하는 돈 (전월 실적 조건, 없으면 0) */
  perfGoal?: number;
  /** 이 카드를 쓰는 용도 (예: 생활비) */
  use?: string;
  /** 내가 정한 이 카드의 한 달 한도 (1일~말일, 없으면 0) */
  limit?: number;
}

/** 자산 항목 */
export interface Asset {
  id: string;
  type: string; // ASSET_TYPES key
  purpose: string; // ASSET_PURPOSES key
  name: string;
  amount: number;
  symbol?: string; // 주식/코인 심볼
  shares?: number; // 보유 수량
  buyPrice?: number; // 매입가
  rate?: number; // 이자율
  maturity?: string; // 만기일 'YYYY-MM-DD'
  /** 적금/예금: 예금(목돈 맡김)인지 적금(매달 넣음)인지 (savings.ts) */
  savKind?: 'deposit' | 'installment';
  /** 적금/예금: 가입일 'YYYY-MM-DD' */
  start?: string;
  /** 적금: 월 납입액 */
  monthly?: number;
  /** 적금/예금: 월복리면 true, 단리면 없음 */
  compound?: boolean;
  /** 적금/예금: 이자 세금 (없으면 일반과세) */
  taxKind?: 'normal' | 'favored' | 'free';
  /** 적금: 금액을 가입일부터 오늘까지 낸 돈으로 알아서 맞춘다 (syncSavingsAssets) */
  autoPaid?: boolean;
  /** 적금/예금: 만기에 가계부 통장으로 받는다. 잔고 예측에 만기 수령액을 넣는다 */
  toLedger?: boolean;
  memo?: string;
  /** 'ledger': 가계부 잔고와 연결된 통장. 금액이 잔고를 따라간다 (하나만) */
  link?: 'ledger';
  /** 가계부 이체, 저축 기록(peer)으로 이 자산에 이미 더한 돈 (syncPeerAssets 가 쓴다) */
  peerApplied?: number;
  /** 금액이 바뀐 기록 {날짜, 금액} (assetHistory.ts, 최근 60개) */
  history?: { d: string; v: number }[];
  /** 내가 금액을 마지막으로 확인한 날 'YYYY-MM-DD' */
  checkedAt?: string;
}

/** 저축 목표 */
export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string; // 'YYYYMM'
  emoji?: string;
  shareCode?: string;
  participants?: string[];
  createdAt?: number;
}

/** 위시리스트 항목 */
export interface WishItem {
  id: string;
  name: string;
  amount: number;
  category?: string;
  url?: string;
  emoji?: string;
  bought?: boolean;
  boughtAt?: string;
  createdAt?: number;
}

/** 워치리스트(관심 종목) */
export interface WatchlistItem {
  id: string;
  symbol: string;
  name?: string;
  market?: 'KRX' | 'US' | 'CRYPTO' | 'OTHER';
  buyPrice?: number | null;
  quantity?: number | null;
  note?: string | null;
  /** 사용자가 직접 입력한 현재가 (시세 API 미사용) */
  currentPrice?: number | null;
  /** 현재가를 입력한 날짜 YYYY-MM-DD */
  priceDate?: string | null;
}

/** 예산: { 'YYYY-MM': { category: amount } } */
export type BudgetMap = Record<string, Record<string, number>>;

/** 예측 한 행 (forecast.ts buildForecast 결과) */
export interface ForecastEvent {
  name: string;
  amt: number;
  type: EntryType;
  extra?: boolean;
  /** 지난 기록으로 추정한 금액 */
  estimate?: boolean;
  cardId?: string;
  /** 대출 상환이면 대출 ID */
  loanId?: string;
  /** 달마다 흔들리는 폭 (비율의 표준편차, 공과금 등) */
  sd?: number;
}

export interface ForecastDay {
  date: Date;
  income: number;
  expense: number;
  balance: number;
  events: ForecastEvent[];
  /** 추정 생활비 (expense에 이미 포함) */
  est?: number;
  ym: number;
  dom: number;
  dk: string;
}

export interface WishItemForecastInput {
  price?: number;
  targetDate?: string | null;
  name?: string;
}

export interface ExtraExpense {
  date: string;
  amount: number;
  name: string;
}

/** 가계부 일별 집계 */
export interface LedgerDaySummary {
  expense: number;
  income: number;
  items: LedgerItem[];
}

/** 재정 건강 점수 */
export interface HealthScore {
  score: number;
  grade: string;
  label: string;
  color: string;
  savingsRate: number;
  streak: number;
  budgetCompliance: number | null;
  halbuPct: number;
}

/** 가계 공유 정보 */
export interface Household {
  id: string;
  ownerUid: string;
  members: string[]; // uid 배열
  code: string;
  createdAt: number;
}

/** 앱 전역 상태 */
export interface AppState {
  balance: number;
  dangerLine: number;
  entries: Entry[];
  ledgerData: LedgerData;
  ledgerTemplates: LedgerTemplate[];
  cards: Card[];
  assets: Asset[];
  goals: Goal[];
  wishlist: WishItem[];
  watchlist: WatchlistItem[];
  budgets: BudgetMap;
  theme: 'dark' | 'light';
  geminiKey?: string;
  household?: Household | null;
  user?: { uid: string; email?: string; displayName?: string; photoURL?: string } | null;
}
