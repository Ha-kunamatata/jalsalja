// ════════════════════════════════════════════════════════
// ledgerShards.ts — 가계부 거래를 연도별 문서로 나눠 저장하기 (순수 함수)
//
//  Firestore 문서 하나는 1MB를 넘을 수 없다. 은행 엑셀을 몇 년 치 올리면 main 문서가 넘칠 수 있어
//  올해와 작년 거래만 main 문서에 두고, 그보다 오래된 해는 같은 컬렉션의 `ledger-YYYY` 문서로 옮긴다.
//   - 앱 안의 state.ledgerData 모양은 그대로다. 나누고 합치는 일은 저장과 불러오기 경계에서만 한다.
//   - main 문서의 ledgerStamp 에 해마다 내용 지문을 적어 두어, 다른 기기는 바뀐 해만 다시 읽는다.
//   - 예전 버전 앱은 main 문서만 읽으므로 올해와 작년 거래는 그대로 보인다.
// ════════════════════════════════════════════════════════

export type LedgerDays = Record<string, unknown[]>;
export const SHARD_PREFIX = 'ledger-';
/** 지금 해에서 이만큼 지난 해까지는 main 문서에 둔다 (0: 올해, 1: 작년) */
export const HOT_YEARS = 1;

export const shardId = (year: string) => `${SHARD_PREFIX}${year}`;
export const shardYear = (id: string): string | null => {
  const m = /^ledger-(\d{4})$/.exec(id);
  return m ? m[1] : null;
};

/** 짧은 내용 지문 (FNV-1a 32비트). 같은 내용이면 같은 값 */
export function stampOf(days: LedgerDays): string {
  const keys = Object.keys(days).sort();
  const s = JSON.stringify(keys.map((k) => [k, days[k]]));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(36)}.${keys.length}`;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * 저장할 내용을 main 문서와 연도별 문서로 나눈다.
 * cutYear 보다 오래된 해(YYYY < cutYear)만 따로 뺀다. 날짜 모양이 아닌 키는 main 에 남는다.
 */
export function splitLedger(payload: Record<string, unknown>, nowYear: number): {
  main: Record<string, unknown>;
  years: Record<string, LedgerDays>;
} {
  const ledger = isObj(payload.ledgerData) ? (payload.ledgerData as LedgerDays) : {};
  const cut = nowYear - HOT_YEARS;
  const hot: LedgerDays = {};
  const years: Record<string, LedgerDays> = {};
  for (const [date, items] of Object.entries(ledger)) {
    const y = /^(\d{4})-\d{2}-\d{2}$/.exec(date)?.[1];
    if (y && Number(y) < cut) (years[y] ||= {})[date] = items;
    else hot[date] = items;
  }
  const ledgerStamp: Record<string, string> = {};
  for (const y of Object.keys(years)) ledgerStamp[y] = stampOf(years[y]);
  return { main: { ...payload, ledgerData: hot, ledgerStamp }, years };
}

/** main 문서와 연도별 문서를 합쳐 앱이 쓰는 모양으로 되돌린다. 같은 날짜가 겹치면 main 쪽을 쓴다 */
export function mergeLedger(main: Record<string, unknown>, years: Record<string, LedgerDays>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...main };
  delete out.ledgerStamp;
  const all: LedgerDays = {};
  for (const y of Object.keys(years)) Object.assign(all, years[y]);
  if (isObj(main.ledgerData)) Object.assign(all, main.ledgerData as LedgerDays);
  // 날짜 순으로 (어느 기기에서 합쳐도 같은 모양이 되게)
  const merged: LedgerDays = {};
  for (const k of Object.keys(all).sort()) merged[k] = all[k];
  out.ledgerData = merged;
  return out;
}

/** 연도 문서 본문에서 날짜별 거래만 꺼낸다 */
export function daysOf(doc: unknown): LedgerDays {
  return isObj(doc) && isObj(doc.days) ? (doc.days as LedgerDays) : {};
}

/** 이번 저장에서 실제로 써야 할 해만 고른다 (클라우드와 내용 지문이 다른 해) */
export function shardsToWrite(years: Record<string, LedgerDays>, known: Record<string, string>): Record<string, LedgerDays> {
  const write: Record<string, LedgerDays> = {};
  for (const [y, days] of Object.entries(years)) if (known[y] !== stampOf(days)) write[y] = days;
  return write;
}
