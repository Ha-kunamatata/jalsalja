/**
 * 연말정산 신용카드 등 소득공제 어림 계산 (근로소득자, 한 해 1월 1일~12월 31일 사용분).
 *
 * - 공제 문턱: 총급여의 25%. 문턱은 공제율이 낮은 것부터 채운다 (신용 → 체크 → 도서, 공연 → 대중교통)
 * - 공제율: 신용카드 15%, 체크카드 30%, 도서와 공연 30% (총급여 7천만 원 이하만, 넘으면 카드 종류 공제율), 대중교통 40%
 * - 기본 한도: 총급여 7천만 원 이하 300만 원, 넘으면 250만 원
 * - 추가 한도: 기본 한도를 넘은 몫 중 도서, 공연, 대중교통 공제분만, 7천만 원 이하 300만 원, 넘으면 200만 원
 * - 빼는 것: 세금, 보험, 공과금, 관리비, 인터넷과 통신 요금 (법에서 공제 대상이 아님), 이체, 저축, 카드대금
 * - 카드로 쓴 기록만 센다. 현금영수증, 전통시장, 전년 대비 늘어난 몫 추가 공제는 넣지 않는다
 */
import type { Card, Entry, LedgerData } from './types';
import { isSpendItem } from './insights';
import { fixedCountForDate } from './fixedSync';

/** 법에서 신용카드 공제 대상이 아닌 분류 */
export const TAX_EXCLUDED = new Set(['세금', '보험', '대출, 할부', '공과금', '관리비', '인터넷, 통신']);
const CULTURE = new Set(['도서', '문화, 공연']);
const TRANSIT = new Set(['대중교통']);

export const RATE = { credit: 0.15, debit: 0.3, culture: 0.3, transit: 0.4 } as const;
const HIGH_PAY = 70_000_000;

export interface CardTaxSpend {
  credit: number;
  debit: number;
  culture: number;
  transit: number;
}

export interface CardTaxResult {
  pay: number;
  threshold: number;
  spend: CardTaxSpend;
  total: number;
  /** 문턱까지 남은 돈 (넘었으면 0) */
  toThreshold: number;
  /** 한도 적용 전 공제액 */
  raw: number;
  /** 한도 적용 후 공제액 */
  deduction: number;
  baseLimit: number;
  extraLimit: number;
  /** 한도가 다 찼나 */
  capped: boolean;
  /** 어림 한계세율 (지방세 포함) */
  marginal: number;
  /** 어림 세금 줄어드는 돈 */
  saved: number;
}

const pad = (n: number) => String(n).padStart(2, '0');
const won = (n: number) => Math.max(0, Math.round(Number(n) || 0));

/** 한 기록이 어느 칸에 들어가나 (카드 기록 아니면 null) */
export function taxBucket(
  it: { type: string; category?: string; cardId?: string | null; acct?: string },
  cards: Card[],
  pay: number,
): keyof CardTaxSpend | null {
  if (!isSpendItem(it) || TAX_EXCLUDED.has(it.category || '')) return null;
  let kind: 'credit' | 'debit';
  if (it.cardId) {
    const c = cards.find((x) => x.id === it.cardId);
    if (!c && it.acct !== 'card') return null;
    kind = c?.type === 'debit' ? 'debit' : 'credit';
  } else if (it.acct === 'card') {
    kind = 'credit'; // 신용카드 명세서로 불러온 줄
  } else {
    return null;
  }
  const cat = it.category || '';
  if (TRANSIT.has(cat)) return 'transit';
  if (CULTURE.has(cat) && pay <= HIGH_PAY) return 'culture';
  return kind;
}

/** 그 해 1월 1일부터 upTo(포함)까지 카드로 쓴 돈 */
export function cardTaxSpend(
  ledger: LedgerData | null | undefined,
  entries: Entry[] | null | undefined,
  cards: Card[],
  year: number,
  upTo: string,
  pay: number,
): CardTaxSpend {
  const s: CardTaxSpend = { credit: 0, debit: 0, culture: 0, transit: 0 };
  const start = `${year}-01-01`;
  const end = upTo < `${year}-12-31` ? upTo : `${year}-12-31`;
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (dk < start || dk > end) continue;
    for (const it of items || []) {
      const b = taxBucket(it, cards, pay);
      if (b) s[b] += won(it.amount);
    }
  }
  // 기록으로 아직 안 들어온 카드 고정 지출 (cardPerf 와 같은 기준)
  for (let d = new Date(year, 0, 1); ; d.setDate(d.getDate() + 1)) {
    const dk = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    if (dk > end || d.getFullYear() !== year) break;
    for (const e of fixedCountForDate(entries, ledger, dk)) {
      const cardId = (e as Entry & { card?: string }).card || e.cardId;
      if (e.type !== 'expense' || !cardId) continue;
      const b = taxBucket({ type: 'expense', category: e.category, cardId }, cards, pay);
      if (b) s[b] += won(e.amount);
    }
  }
  return s;
}

/** 총급여로 어림한 한계세율 (지방세 10% 포함). 4대 보험료와 본인 기본공제만 빼서 과세표준을 어림한다 */
export function marginalRate(pay: number): number {
  const p = won(pay);
  const work = p <= 5_000_000 ? p * 0.7
    : p <= 15_000_000 ? 3_500_000 + (p - 5_000_000) * 0.4
      : p <= 45_000_000 ? 7_500_000 + (p - 15_000_000) * 0.15
        : p <= 100_000_000 ? 12_000_000 + (p - 45_000_000) * 0.05
          : 14_750_000 + (p - 100_000_000) * 0.02;
  const base = p - Math.min(work, 20_000_000) - 1_500_000 - p * 0.094;
  const r = base <= 14_000_000 ? 0.06
    : base <= 50_000_000 ? 0.15
      : base <= 88_000_000 ? 0.24
        : base <= 150_000_000 ? 0.35
          : base <= 300_000_000 ? 0.38
            : base <= 500_000_000 ? 0.4
              : base <= 1_000_000_000 ? 0.42 : 0.45;
  return Math.round(r * 1.1 * 1000) / 1000;
}

export function cardTaxDeduction(payIn: number, spendIn: CardTaxSpend): CardTaxResult {
  const pay = won(payIn);
  const spend: CardTaxSpend = {
    credit: won(spendIn.credit), debit: won(spendIn.debit), culture: won(spendIn.culture), transit: won(spendIn.transit),
  };
  const threshold = Math.round(pay * 0.25);
  const total = spend.credit + spend.debit + spend.culture + spend.transit;
  let left = threshold;
  const over = (amt: number) => {
    const used = Math.min(left, amt);
    left -= used;
    return amt - used;
  };
  const ded = {
    credit: over(spend.credit) * RATE.credit,
    debit: over(spend.debit) * RATE.debit,
    culture: over(spend.culture) * RATE.culture,
    transit: over(spend.transit) * RATE.transit,
  };
  const raw = Math.floor(ded.credit + ded.debit + ded.culture + ded.transit);
  const baseLimit = pay <= HIGH_PAY ? 3_000_000 : 2_500_000;
  const extraLimit = pay <= HIGH_PAY ? 3_000_000 : 2_000_000;
  const special = Math.floor(ded.culture + ded.transit);
  const deduction = raw <= baseLimit ? raw : baseLimit + Math.min(raw - baseLimit, special, extraLimit);
  const capped = raw > baseLimit && deduction < raw;
  const marginal = pay > 0 ? marginalRate(pay) : 0;
  return {
    pay, threshold, spend, total,
    toThreshold: Math.max(0, threshold - total),
    raw, deduction, baseLimit, extraLimit, capped, marginal,
    saved: Math.round(deduction * marginal),
  };
}

/** 이대로 쓰면 연말까지 쓸 돈 (1월 말 전엔 너무 흔들려서 null) */
export function projectYear(spend: CardTaxSpend, today: Date): CardTaxSpend | null {
  const y = today.getFullYear();
  const start = new Date(y, 0, 1).getTime();
  const days = Math.floor((new Date(y, today.getMonth(), today.getDate()).getTime() - start) / 86_400_000) + 1;
  const inYear = Math.round((new Date(y + 1, 0, 1).getTime() - start) / 86_400_000);
  if (days < 31) return null;
  const k = inYear / days;
  return {
    credit: Math.round(spend.credit * k), debit: Math.round(spend.debit * k),
    culture: Math.round(spend.culture * k), transit: Math.round(spend.transit * k),
  };
}

/** 지금 어떤 카드를 쓰는 게 공제에 나은가 한 줄. r 은 연말 어림(없으면 지금까지), now 는 지금까지 */
export function cardTaxTip(r: CardTaxResult, now?: CardTaxResult): string {
  if (!r.pay) return '';
  if (r.toThreshold > 0) return '연말까지 공제 문턱을 못 넘을 것 같아요. 문턱 아래에서는 공제가 없으니 혜택 좋은 신용카드를 쓰는 게 나아요';
  if (r.capped || r.raw >= r.baseLimit) return '연말이면 공제 한도가 찰 것 같아요. 그 뒤로는 공제보다 카드 혜택을 보고 고르세요';
  if (now && now.toThreshold > 0) return '연말까지 문턱을 넘을 것 같아요. 공제는 한 해 합계로 따지니, 지금부터 체크카드를 쓰면 신용카드보다 공제를 두 배(30%) 받아요';
  return '문턱을 넘었어요. 지금부터는 체크카드가 신용카드보다 공제를 두 배(30%) 받아요';
}
