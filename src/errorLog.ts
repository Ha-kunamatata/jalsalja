// ════════════════════════════════════════════════════════
// errorLog.ts — 최근 오류 기록 (테스터의 '의견 보내기'에 같이 붙는다)
//  서버로 보내지 않는다. 이 기기에만 최근 8개를 7일 동안 남기고,
//  이용자가 의견 메일에 기기 정보를 같이 보내기로 켜 둔 경우에만 메일 본문에 붙는다.
//  금액 같은 숫자가 섞여 나가지 않게 메시지 안의 긴 숫자는 가린다.
// ════════════════════════════════════════════════════════
export const ERR_KEY = 'jalsalja_errlog';
const MAX = 8;
const KEEP_MS = 7 * 24 * 3600 * 1000;

export type ErrEntry = { t: number; msg: string; at: string; n: number };

/** 메시지 다듬기: 한 줄, 200자, 4자리 넘는 숫자는 가린다 */
export function cleanMsg(s: unknown): string {
  return String(s ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\d[\d,.]{3,}/g, '#')
    .trim()
    .slice(0, 200) || '알 수 없는 오류';
}

/** 위치 다듬기: 파일 이름과 줄만 (주소의 경로와 쿼리는 뺀다) */
export function cleanAt(file: unknown, line?: unknown): string {
  const f = String(file || '').split(/[?#]/)[0].split('/').pop() || '';
  return f ? `${f}${line ? `:${line}` : ''}` : '';
}

/** 같은 오류는 횟수만 늘리고, 오래된 것은 버린다 (순수 함수) */
export function pushErr(list: ErrEntry[], e: { msg: string; at: string }, now: number): ErrEntry[] {
  const fresh = list.filter((x) => now - x.t < KEEP_MS);
  const same = fresh.find((x) => x.msg === e.msg && x.at === e.at);
  if (same) {
    same.t = now;
    same.n += 1;
    return fresh;
  }
  return [...fresh, { t: now, msg: e.msg, at: e.at, n: 1 }].slice(-MAX);
}

function read(): ErrEntry[] {
  try {
    const v = JSON.parse(localStorage.getItem(ERR_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.msg === 'string' && typeof x.t === 'number') : [];
  } catch { return []; }
}

export function recentErrors(now = Date.now()): ErrEntry[] {
  return read().filter((x) => now - x.t < KEEP_MS);
}

export function clearErrors(): void {
  try { localStorage.removeItem(ERR_KEY); } catch { /* 저장소 접근 불가 */ }
}

export function logError(msg: unknown, at = ''): void {
  try {
    localStorage.setItem(ERR_KEY, JSON.stringify(pushErr(read(), { msg: cleanMsg(msg), at }, Date.now())));
  } catch { /* 저장소가 꽉 찼거나 막혔으면 조용히 넘어간다 */ }
}

/** 메일 본문에 붙일 글 (없으면 빈 문자열) */
export function errorsText(list: ErrEntry[]): string {
  if (!list.length) return '';
  const kst = (t: number) => new Date(t + 9 * 3600 * 1000).toISOString().slice(5, 16).replace('T', ' ');
  // 메일 주소 길이 제한이 있어 최근 5개, 한 줄 120자까지만
  return ['최근 오류:', ...list.slice(-5).map((x) => `- ${kst(x.t)} ${x.msg.slice(0, 120)}${x.at ? ` (${x.at})` : ''}${x.n > 1 ? ` x${x.n}` : ''}`)].join('\n');
}

let installed = false;
export function installErrorLog(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (ev) => {
    // 이미지나 스크립트를 못 불러온 것(리소스 오류)은 target 이 요소다. 화면 오류만 남긴다
    if (!(ev instanceof ErrorEvent)) return;
    logError(ev.message || ev.error, cleanAt(ev.filename, ev.lineno));
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev.reason as { message?: string; code?: string } | undefined;
    logError(r?.code ? `${r.code} ${r.message || ''}` : r?.message || r, 'promise');
  });
}
