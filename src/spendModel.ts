// ════════════════════════════════════════════════════════
// spendModel.ts — 가계부로 앞으로의 생활비를 추정하는 모델 (순수 함수)
//  잔고 예측은 고정 항목과 입력된 카드값만 알고 있어서, 카드값을 아직 안 넣은
//  달부터는 생활비가 0원으로 잡혀 잔고가 부풀었다. 지난 기록으로 그 빈자리를 채운다.
// ════════════════════════════════════════════════════════
import type { Card, Entry, LedgerData, LedgerItem } from './types';
import { NON_SPENDING } from './insights';
import { merchantKey, entryCategoryFor } from './bankImport';
import { matchEntries } from './fixedSync';
import { fitLevel, shrunkFactors, nearHoliday, payPhase, KEEP } from './spendLevel';

export interface SpendModel {
  ok: boolean;
  /** 관측한 날 수 */
  days: number;
  /** 관측한 달 수 (근사, 표시용) */
  months: number;
  /** 하루에 나가는 생활비 기대값 (현금, 체크카드, 신용카드 모두) */
  daily: number;
  /** 요일별 비중 (일요일=0, 평균 1) */
  weekday: number[];
  /** 신용카드별 한 달 사용액 기대값 (daily 안에 포함) */
  cardMonthly: Record<string, number>;
  /** 가계부엔 안 적고 카드값만 직접 넣는 카드: 결제일에 나갈 예상액 (daily와 별개) */
  cardBill: Record<string, number>;
  /** 요일별 하루 지출 관측값 (시뮬레이션용) */
  pool: number[][];
  /** 카드값만 넣는 카드의 월 금액 관측값 (시뮬레이션용) */
  billPool: Record<string, number[]>;
  /** 요즘 수준이 평소(기록 전체)와 다른 비율 (0.3이면 30% 높다). 우연으로 볼 만하면 0 */
  shift?: number;
  /** 1년에 한두 번 나가는 큰 지출을 하루로 나눈 몫 (daily 안에 포함) */
  lumpy?: number;
  /** 은행 내역에서 찾은 카드값 흐름 (예측에 결제일마다 넣는다) */
  billStreams?: BillStream[];
  /** 지금 수준을 모르는 정도와, 한 주마다 수준이 움직이는 폭 (비율의 표준편차) */
  levelSd?: number;
  drift?: number;
  /** 기록 전체 평균 수준이 지금 수준의 몇 배인지 (앞날로 갈수록 이쪽으로 서서히 돌아간다) */
  home?: number;
  /** 기준일 (이날부터 며칠 뒤인지로 위 되돌아가기를 센다) */
  asOf?: number;
  /** 월급날과, 월급 뒤 구간별 비중 */
  payday?: number;
  phase?: number[];
  /** 설날, 추석 직전 한 주 비중 */
  holiday?: number;
  /** 큰 지출이 하루에 생길 확률, 나온 횟수, 금액들 */
  big?: { rate: number; n: number; pool: number[] };
}

export interface BillStream { id: string; name: string; day: number; amount: number; lastPaid: string }

const CARD_ISSUER = /(신한|삼성|현대|국민|KB|롯데|하나|우리|BC|비씨|NH|농협|씨티|카카오뱅크|토스)\s*카드/i;
/** 카드값 결제로 보이는 출금이면 카드사 이름 (아니면 null) */
export function cardPaymentIssuer(it: LedgerItem): string | null {
  const memo = String(it.memo || '');
  if (it.category !== '이체' && it.category !== '카드대금') return null;
  const m = memo.toUpperCase().match(CARD_ISSUER);
  if (m) return `${m[1].replace('비씨', 'BC').replace('KB', '국민')}카드`;
  if (/카드\s*(대금|결제)/.test(memo) || it.category === '카드대금') return '카드';
  return null;
}

const DAY = 86400000;
const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const AVG_MONTH = 365.25 / 12;

export function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function quantile(sorted: ArrayLike<number>, q: number): number {
  const n = sorted.length;
  if (!n) return 0;
  const pos = (n - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/**
 * 고정 항목으로 이미 예측에 들어간 지출인지 (이중으로 세지 않는다).
 *  1) 가계부를 주면 고정 항목 점검과 같은 짝짓기(fixedSync.matchEntries, 최근 1년)로 짝이 된 기록
 *  2) 이름이 같거나 한쪽이 다른 쪽을 품는 기록
 *  3) 분류(고정 항목 분류로 바꿔서)가 같고 금액이 3% 안인 기록
 */
export function fixedMatcher(entries: Entry[], type: 'expense' | 'income' = 'expense', ledger?: LedgerData | null, today: Date = new Date()) {
  const paired = new Set<LedgerItem>();
  if (ledger) for (const occ of matchEntries(ledger, (entries || []).filter((e) => e.type === type), today, 12).values()) for (const o of occ) paired.add(o.item);
  const keys = new Set<string>();
  const byCatAmt: { cat: string; amt: number }[] = [];
  for (const e of entries || []) {
    if (e.type !== type || e.repeat === '1회성') continue;
    const k = merchantKey(e.name || '');
    if (k.length >= 2) keys.add(k);
    byCatAmt.push({ cat: e.category, amt: Number(e.amount) || 0 });
  }
  return (it: LedgerItem) => {
    if (paired.has(it)) return true;
    const k = merchantKey(it.memo || '');
    if (k.length >= 2) {
      for (const f of keys) if (k === f || (f.length >= 3 && k.includes(f)) || (k.length >= 3 && f.includes(k))) return true;
    }
    const a = Number(it.amount) || 0;
    const cat = entryCategoryFor(it.category, type);
    // '기타지출'은 식비, 쇼핑 같은 보통 지출이 다 바뀌어 들어가는 분류라, 분류와 금액만으로는 고정으로 보지 않는다
    // (헬스장 3만 원 고정 항목 때문에 3만 원짜리 밥값이 생활비에서 빠지던 것)
    return byCatAmt.some((f) => f.amt > 0 && Math.abs(a - f.amt) <= f.amt * 0.03 &&
      (f.cat === it.category || (f.cat === cat && f.cat !== '기타지출')));
  };
}

/** 이 지출이 생활비 추정에 들어가는가 */
export function isVariable(it: LedgerItem, isFixed: (it: LedgerItem) => boolean) {
  return it.type === 'expense' && !NON_SPENDING.has(it.category) && !isFixed(it);
}

export function buildSpendModel(
  ledger: LedgerData,
  entries: Entry[],
  cards: Card[],
  today: Date,
  opts: { lookback?: number; cardData?: Record<string, Record<string, number>> } = {},
): SpendModel {
  // 올린 내역 1년치를 다 본다: 수준은 최근 6개월로, 흔들림과 추세는 1년으로
  const lookback = opts.lookback ?? 365;
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(t0.getTime() - DAY); // 어제까지 (오늘은 아직 진행 중)
  const empty: SpendModel = { ok: false, days: 0, months: 0, daily: 0, weekday: [1, 1, 1, 1, 1, 1, 1], cardMonthly: {}, cardBill: {}, pool: [[], [], [], [], [], [], []], billPool: {} };

  const credit = new Set(cards.filter((c) => c.type !== 'debit').map((c) => c.id));
  const fixedFn = fixedMatcher(entries, 'expense', ledger, t0);
  // 다른 통장(acct = 자산 ID) 지출은 가계부 잔고에서 안 나가니 잔고 예측용 생활비에서 뺀다.
  // 신용카드 명세서(acct = 'card')는 넣고, 대신 아래 은행 카드값 흐름을 건너뛴다 (두 번 빼지 않게)
  const isFixed = (it: LedgerItem) => (!!it.acct && it.acct !== 'card') || fixedFn(it);

  // 기록이 시작된 날부터 센다 (기록 전 날을 0원으로 치면 생활비가 줄어 보인다)
  const minKey = key(new Date(end.getTime() - (lookback - 1) * DAY));
  const endKey = key(end);
  let firstKey: string | null = null;
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (dk < minKey || dk > endKey || !items?.some((i) => i.type === 'expense')) continue;
    if (!firstKey || dk < firstKey) firstKey = dk;
  }
  if (!firstKey) return empty;
  const [fy, fm, fd] = firstKey.split('-').map(Number);
  const start = new Date(fy, fm - 1, fd);
  const days = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
  if (days < 28) return { ...empty, days };

  // 1년에 한두 번 나가는 큰 지출 (보험료, 세금, 가전 등): 하루 생활비 흐름과 따로 센다.
  // 먼저 기간 전체의 하루 평균을 보고 그 6배(최소 20만원) 넘는 한 건을 '큰 지출'로 본다.
  let rawSum = 0;
  for (const [dk, items] of Object.entries(ledger || {})) {
    if (dk < key(start) || dk > endKey) continue;
    for (const it of items || []) if (isVariable(it, isFixed)) rawSum += Number(it.amount) || 0;
  }
  const bigLine = Math.max(200000, (rawSum / days) * 6);
  const isBig = (it: LedgerItem) => (Number(it.amount) || 0) >= bigLine;

  const byDay: number[] = [];
  const wdOf: number[] = [];
  const monthTotal = new Map<string, number>();
  const monthCard = new Map<string, Map<string, number>>();
  const monthDays = new Map<string, number>();
  for (let i = 0; i < days; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const dk = key(d);
    const mk = dk.slice(0, 7);
    monthDays.set(mk, (monthDays.get(mk) || 0) + 1);
    let sum = 0;
    for (const it of ledger[dk] || []) {
      if (!isVariable(it, isFixed)) continue;
      if (isBig(it)) continue;
      const amt = Number(it.amount) || 0;
      sum += amt;
      if (it.cardId && !it.acct && credit.has(it.cardId)) {
        const m = monthCard.get(mk) || new Map<string, number>();
        m.set(it.cardId, (m.get(it.cardId) || 0) + amt);
        monthCard.set(mk, m);
      }
    }
    byDay.push(sum);
    wdOf.push(d.getDay());
    monthTotal.set(mk, (monthTotal.get(mk) || 0) + sum);
  }

  const fullMonths = [...monthDays].filter(([mk, n]) => {
    const [y, m] = mk.split('-').map(Number);
    return n === new Date(y, m, 0).getDate();
  }).map(([mk]) => mk);
  const meanDaily = byDay.reduce((s, v) => s + v, 0) / days;

  // ── 그날의 평소 비중: 요일 × 월급 뒤 며칠째 × 명절 앞. 관측이 적으면 1로 당긴다 ──
  const payday = paydayOf(entries);
  const dates = byDay.map((_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  // 하루 한 번 크게 쓴 날이 비중을 흔들지 않게 상위 2%를 자른 값으로 본다
  const cap = quantile([...byDay].sort((x, y) => x - y), 0.98);
  const clip = byDay.map((v) => Math.min(v, cap));
  const ones = byDay.map(() => 1);
  let weekday = shrunkFactors(clip, wdOf, 7, ones, 0.35);
  const wAvg = weekday.reduce((s, v) => s + v, 0) / 7;
  weekday = weekday.map((w) => w / wAvg);
  let base = wdOf.map((w) => weekday[w]);
  let phase: number[] | undefined;
  if (payday && days >= 56) {
    const g = dates.map((d) => payPhase(d, payday));
    const f = shrunkFactors(clip, g, 4, base, 0.2);
    // 한 달을 평균 내면 1이 되게
    const fAvg = (f[0] * 4 + f[1] * 6 + f[2] * 10 + f[3] * 10.4) / 30.4;
    phase = f.map((v) => v / fAvg);
    base = base.map((w, i) => w * phase![g[i]]);
  }
  const hol = dates.map((d) => (nearHoliday(d) ? 0 : -1));
  const holiday = hol.some((h) => h === 0) ? Math.max(0.7, Math.min(2.5, shrunkFactors(byDay, hol, 1, base, 0.4)[0])) : 1;
  base = base.map((w, i) => (hol[i] === 0 ? w * holiday : w));

  const fit = fitLevel(byDay, base);
  let daily = fit ? fit.level : meanDaily;
  const home = fit ? fit.mean / fit.level : 1;
  // 요즘 수준이 평소와 다르다고 말할 만한가 (모르는 정도의 1.3배를 넘을 때만)
  const shift = fit && Math.abs(fit.level / fit.mean - 1) > Math.max(0.1, 1.3 * fit.sd) ? fit.level / fit.mean - 1 : 0;

  // 뽑기 주머니는 최근 반년 (요즘 쓰는 모습에 가깝게). 큰 지출은 따로 뽑는다
  const pool: number[][] = [[], [], [], [], [], [], []];
  byDay.forEach((v, i) => { if (i >= days - 183) pool[wdOf[i]].push(v / base[i]); });

  // 큰 지출은 최근 1년(기록이 그보다 짧으면 그 기간, 최소 90일)에 나간 총액을 하루로 나눠 더한다
  let lumpy = 0;
  let big: SpendModel['big'];
  {
    const yFrom = new Date(end.getTime() - 364 * DAY);
    let first: string | null = null, n = 0;
    const amts: number[] = [];
    for (const [dk, items] of Object.entries(ledger || {})) {
      if (dk < key(yFrom) || dk > endKey) continue;
      for (const it of items || []) {
        if (it.type !== 'expense') continue;
        if (!first || dk < first) first = dk;
        if (isVariable(it, isFixed) && isBig(it)) { amts.push(Number(it.amount) || 0); n++; }
      }
    }
    if (first && n) {
      const span = Math.round((end.getTime() - new Date(+first.slice(0, 4), +first.slice(5, 7) - 1, +first.slice(8, 10)).getTime()) / DAY) + 1;
      // 횟수: 1년에 두 번쯤은 누구나 있다고 보고 (반년치 사전값) 관측과 섞는다. 짧은 기록의 한 번을 1년 내내로 늘리지 않게
      const rate = (n + 1) / (span + 182);
      const avg = amts.reduce((a, b) => a + b, 0) / n;
      lumpy = rate * avg;
      big = { rate, n, pool: amts };
    }
  }
  daily += lumpy;

  // 신용카드: 가계부에 적힌 사용액 (생활비 안에서 카드가 차지하는 몫)
  const cardMonthly: Record<string, number> = {};
  const cardBill: Record<string, number> = {};
  const billPool: Record<string, number[]> = {};
  for (const id of credit) {
    const full = fullMonths.map((mk) => monthCard.get(mk)?.get(id) || 0);
    let total = 0;
    for (const m of monthCard.values()) total += m.get(id) || 0;
    const est = full.length >= 1 ? median(full) : (total / days) * AVG_MONTH;
    if (est > 0) { cardMonthly[id] = Math.round(est); continue; }
    // 가계부엔 안 적고 카드값만 넣는 카드: 직접 넣은 값의 중앙값
    if (!opts.cardData) continue;
    const typed: number[] = [];
    const ty = today.getFullYear(), tm = today.getMonth();
    for (let i = 1; i <= 6; i++) {
      const d = new Date(ty, tm - i, 1);
      const v = Number(opts.cardData[`${d.getFullYear()}${pad(d.getMonth() + 1)}`]?.[id]) || 0;
      if (v > 0) typed.push(v);
    }
    if (typed.length) { cardBill[id] = Math.round(median(typed)); billPool[id] = typed; }
  }

  // 은행 내역에 찍힌 카드값 (현대카드 결제 등): 가계부엔 '이체'로 들어와 생활비에서 빠지므로
  // 따로 모아 매달 결제일에 나갈 돈으로 넣는다. 고정 항목이나 카드 관리에서 이미 다루면 건너뛴다.
  const billStreams: BillStream[] = [];
  {
    const yFrom = key(new Date(t0.getTime() - 364 * DAY));
    const todayKey = key(t0);
    const groups = new Map<string, { dk: string; amt: number }[]>();
    for (const [dk, items] of Object.entries(ledger || {})) {
      if (dk < yFrom || dk > todayKey) continue;
      for (const it of items || []) {
        // 다른 통장에서 낸 카드값은 가계부 잔고에서 안 빠진다
        if (it.type !== 'expense' || it.acct) continue;
        const issuer = cardPaymentIssuer(it);
        if (!issuer) continue;
        if (!groups.has(issuer)) groups.set(issuer, []);
        groups.get(issuer)!.push({ dk, amt: Number(it.amount) || 0 });
      }
    }
    // 최근 두 달 안에 카드 명세서를 불러왔으면 카드 쓴 돈이 이미 생활비 추정에 들어 있다
    const recentKey = key(new Date(t0.getTime() - 60 * DAY));
    const cardImported = Object.entries(ledger || {}).some(([dk, items]) => dk >= recentKey && (items || []).some((i) => i.acct === 'card'));
    for (const [issuer, list] of groups) {
      const byMonth = new Map<string, number>();
      for (const x of list) byMonth.set(x.dk.slice(0, 7), (byMonth.get(x.dk.slice(0, 7)) || 0) + x.amt);
      if (byMonth.size < 2) continue;
      const lastDk = list.reduce((a, b) => (b.dk > a ? b.dk : a), '');
      const age = (t0.getTime() - new Date(+lastDk.slice(0, 4), +lastDk.slice(5, 7) - 1, +lastDk.slice(8, 10)).getTime()) / DAY;
      if (age > 45) continue; // 끊긴 카드
      const months = [...byMonth.keys()].sort().slice(-6);
      const amounts = months.map((m) => byMonth.get(m) || 0);
      const amount = Math.round(median(amounts));
      // 가장 흔한 결제일 (±2일 묶음)
      const ds = list.map((x) => +x.dk.slice(8, 10));
      const day = ds.slice().sort((a, b) => ds.filter((x) => Math.abs(x - b) <= 2).length - ds.filter((x) => Math.abs(x - a) <= 2).length)[0];
      const ik = merchantKey(issuer);
      const coveredByEntry = entries.some((e) => e.type === 'expense' && e.repeat === '매월' &&
        (e.category === '카드' || /카드/.test(e.name || '')) &&
        (merchantKey(e.name || '').includes(ik.replace('카드', '')) || Math.abs((Number(e.amount) || 0) - amount) <= amount * 0.35));
      const coveredByCard = cards.some((c) => c.type !== 'debit' && ik.includes(merchantKey(c.name || '').replace('카드', '') || '#') &&
        ((cardBill[c.id] || 0) > 0 || (cardMonthly[c.id] || 0) > 0));
      if (coveredByEntry || coveredByCard || cardImported) continue;
      const id = `bill:${issuer}`;
      cardBill[id] = amount;
      billPool[id] = amounts;
      billStreams.push({ id, name: issuer, day, amount, lastPaid: lastDk });
    }
  }

  return {
    billStreams,
    lumpy,
    ok: daily > 0 || Object.keys(cardBill).length > 0,
    days,
    months: Math.max(1, Math.round(days / AVG_MONTH)),
    daily,
    weekday,
    cardMonthly,
    cardBill,
    pool,
    billPool,
    shift,
    home,
    asOf: t0.getTime(),
    payday,
    phase,
    holiday,
    big,
    levelSd: fit?.sd ?? 0.3,
    drift: fit?.drift ?? 0.05,
  };
}

/** 월급날: 매달 들어오는 가장 큰 고정 수입의 날짜 (없으면 0) */
export function paydayOf(entries: Entry[]): number {
  let best = 0, day = 0;
  for (const e of entries || []) {
    if (e.type !== 'income' || e.repeat !== '매월') continue;
    const a = Number(e.amount) || 0, d = Number(e.day) || 0;
    if (a > best && d > 0) { best = a; day = d; }
  }
  return day;
}

/** 생활비를 k배로 바꾼 모델 ('10% 줄이면 어떻게 될까') */
export function scaleModel(m: SpendModel, k: number): SpendModel {
  return { ...m, daily: m.daily * k, lumpy: (m.lumpy || 0) * k, big: m.big && { ...m.big, pool: m.big.pool.map((v) => v * k) } };
}

/** 그날 생활비가 평소 하루(daily)의 몇 배인지: 요일, 월급 뒤 며칠째, 명절, 그리고 평소 수준으로 서서히 돌아가기 */
export function dayWeight(m: SpendModel, d: Date): number {
  let w = m.weekday[d.getDay()];
  if (m.phase && m.payday) w *= m.phase[payPhase(d, m.payday)];
  if (m.holiday && m.holiday !== 1 && nearHoliday(d)) w *= m.holiday;
  if (m.home && m.asOf) {
    const weeks = Math.max(0, (d.getTime() - m.asOf) / (7 * DAY));
    w *= m.home + (1 - m.home) * Math.pow(KEEP, weeks);
  }
  return w;
}

/** 같은 입력이면 같은 결과가 나오는 난수 (차트가 그릴 때마다 흔들리지 않게) */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 표준정규분포의 역함수 (에이클럼 근사, 오차 1e-9 아래) */
export function normInv(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const lo = 0.02425;
  if (p < lo || p > 1 - lo) {
    const q = Math.sqrt(-2 * Math.log(p < lo ? p : 1 - p));
    const x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    return p < lo ? x : -x;
  }
  const q = p - 0.5, r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export interface SimDayInput {
  /** 추정치를 뺀 확정 증감 (수입 - 고정 지출) */
  fixedDelta: number;
  weekday: number;
  /** 이 날 추정 생활비 (0이면 뽑지 않는다) */
  est: number;
  /** 이 날 결제될 카드 예상액 */
  bills: { id: string; amt: number }[];
  /** 금액이 흔들리는 고정 항목 (들어오면 +, 나가면 -). fixedDelta에 이미 들어 있고, 여기서는 흔들림만 더한다 */
  shaky?: { amt: number; sd: number }[];
}

export interface SimResult {
  p10: number[];
  p25: number[];
  p75: number[];
  p50: number[];
  p90: number[];
  /** 기간 안에 한 번이라도 기준선 아래로 내려갈 확률 */
  pBelow: number;
  /** 기간 안에 마이너스가 될 확률 */
  pNegative: number;
  runs: number;
  /** 각 시행에서 window 안 가장 낮았던 잔고 (작은 순) */
  mins: number[];
}

/**
 * 몬테카를로: 지난 기록의 하루하루를 같은 요일끼리 다시 뽑고,
 * 지금 수준을 모르는 정도, 수준이 주마다 움직이는 폭, 가끔 나가는 큰 지출까지 함께 흔든다.
 */
export function simulateBalance(
  start: number,
  daysIn: SimDayInput[],
  model: SpendModel,
  line: number,
  opts: {
    runs?: number;
    seed?: number;
    /** 생활비 크기 배율 (하루 써도 되는 돈을 찾을 때) */
    scale?: number;
    /** 확률과 최저 잔고를 볼 앞쪽 날 수 (기본 전체) */
    window?: number;
    /** 경로만 필요 없으면 false (빠르게) */
    paths?: boolean;
  } = {},
): SimResult {
  const runs = opts.runs ?? 400;
  const rand = rng(opts.seed ?? 12345);
  const n = daysIn.length;
  const scale = opts.scale ?? 1;
  const win = Math.min(n, opts.window ?? n);
  const wantPaths = opts.paths !== false;
  const mins: number[] = [];
  const out = new Float64Array(runs * n);
  // 요일별 평균으로 나눠, 뽑은 값의 평균이 모델 기대값과 같아지게 맞춘다
  const poolMean = model.pool.map((p) => (p.length ? p.reduce((s, v) => s + v, 0) / p.length : 0));
  const billMed: Record<string, number> = {};
  for (const [id, p] of Object.entries(model.billPool)) billMed[id] = median(p);
  const nrm = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const sd0 = model.levelSd ?? 0, drift = model.drift ?? 0;
  const lumpShare = model.big && model.daily > 0 ? Math.min(1, (model.lumpy || 0) / model.daily) : 0;
  const zs = Array.from({ length: runs }, (_, r) => normInv((r + 0.5) / runs));
  for (let i = runs - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [zs[i], zs[j]] = [zs[j], zs[i]]; }
  let below = 0, neg = 0;
  for (let r = 0; r < runs; r++) {
    // 첫 수준은 고르게 나눠 뽑는다 (층화): 같은 횟수로도 범위가 덜 출렁인다
    let dev = sd0 * zs[r];
    let lv = Math.exp(dev - (sd0 * sd0) / 2);
    let v = sd0 * sd0;
    // 큰 지출이 얼마나 자주 생기는 해인지도 모른다
    const bigP = model.big ? model.big.rate * Math.exp(0.7 / Math.sqrt(model.big.n + 1) * nrm() - 0.245 / (model.big.n + 1)) : 0;
    let bal = start, hitBelow = false, hitNeg = false, lo = Infinity;
    for (let i = 0; i < n; i++) {
      const d = daysIn[i];
      bal += d.fixedDelta;
      if (i > 0 && i % 7 === 0 && drift > 0) {
        dev = dev * KEEP + drift * nrm();
        v = v * KEEP * KEEP + drift * drift;
        lv = Math.exp(dev - v / 2);
      }
      if (d.est > 0) {
        const p = model.pool[d.weekday];
        const pm = poolMean[d.weekday];
        const reg = d.est * (1 - lumpShare);
        const draw = p.length && pm > 0 ? p[Math.floor(rand() * p.length)] * (reg / pm) : reg;
        bal -= draw * lv * scale;
        if (model.big && rand() < bigP) {
          const bp = model.big.pool;
          bal -= bp[Math.floor(rand() * bp.length)] * Math.exp(0.35 * nrm() - 0.06) * (d.est / (model.daily || 1)) * scale;
        }
      }
      if (d.shaky) for (const f of d.shaky) bal += f.amt * (Math.exp(f.sd * nrm() - (f.sd * f.sd) / 2) - 1);
      for (const c of d.bills) {
        const p = model.billPool[c.id];
        const pm = billMed[c.id] || 0;
        bal -= p && p.length >= 2 && pm > 0 ? p[Math.floor(rand() * p.length)] * (c.amt / pm) : c.amt;
      }
      out[r * n + i] = bal;
      if (i < win) {
        if (bal < line) hitBelow = true;
        if (bal < 0) hitNeg = true;
        if (bal < lo) lo = bal;
      }
    }
    mins.push(lo);
    if (hitBelow) below++;
    if (hitNeg) neg++;
  }
  const p10: number[] = [], p25: number[] = [], p50: number[] = [], p75: number[] = [], p90: number[] = [];
  const col = new Float64Array(runs);
  for (let i = 0; wantPaths && i < n; i++) {
    for (let r = 0; r < runs; r++) col[r] = out[r * n + i];
    col.sort();
    p10.push(quantile(col, 0.1));
    p25.push(quantile(col, 0.25));
    p50.push(quantile(col, 0.5));
    p75.push(quantile(col, 0.75));
    p90.push(quantile(col, 0.9));
  }
  mins.sort((a, b) => a - b);
  return { p10, p25, p50, p75, p90, pBelow: below / runs, pNegative: neg / runs, runs, mins };
}
