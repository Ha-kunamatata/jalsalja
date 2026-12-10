// 병원 진료 기록 계산 — 순수 함수만 둔다 (테스트 대상)
import * as D from './date';
import { CLINIC_LIMITS, isClinicDept, type ClinicVisit, type HealthData } from './model';

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && D.fmt(D.parse(s)) === s;

/** '12,000원', '12000' 같은 입력을 원 단위 정수로. 비었으면 null, 못 읽으면 NaN */
export function parseWon(v: unknown): number | null {
  const s = String(v ?? '').replace(/[,\s]/g, '').replace(/원$/, '');
  if (!s) return null;
  return /^\d+$/.test(s) ? Number(s) : NaN;
}

export const fmtWon = (n: number) => `${n.toLocaleString('ko-KR')}원`;

/** 입력을 검사해 진료 기록 하나를 만든다 */
export function makeVisit(
  input: { date?: unknown; name?: unknown; dept?: unknown; memo?: unknown; cost?: unknown; next?: unknown },
  id: string,
  today = D.today(),
): { visit: ClinicVisit } | { error: string } {
  const date = String(input.date ?? '').trim();
  if (!isDate(date)) return { error: '진료 날짜를 넣어 주세요' };
  if (date > today) return { error: '진료 날짜는 오늘까지만 넣을 수 있어요. 앞으로 갈 날은 다음 방문일에 적어 주세요' };
  const name = String(input.name ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return { error: '병원 이름을 넣어 주세요' };
  if (name.length > CLINIC_LIMITS.name) return { error: `병원 이름은 ${CLINIC_LIMITS.name}자까지 넣을 수 있어요` };
  if (!isClinicDept(input.dept)) return { error: '진료과를 골라 주세요' };
  const memo = String(input.memo ?? '').trim();
  if (memo.length > CLINIC_LIMITS.memo) return { error: `메모는 ${CLINIC_LIMITS.memo}자까지 넣을 수 있어요` };
  const cost = parseWon(input.cost);
  if (cost != null && (!Number.isFinite(cost) || cost > CLINIC_LIMITS.cost)) {
    return { error: `비용은 0~${CLINIC_LIMITS.cost.toLocaleString('ko-KR')}원 사이 숫자로 넣어 주세요` };
  }
  const next = String(input.next ?? '').trim();
  if (next && !isDate(next)) return { error: '다음 방문일을 다시 확인해 주세요' };
  if (next && next <= date) return { error: '다음 방문일은 진료 날짜 뒤로 넣어 주세요' };
  const visit: ClinicVisit = { id, date, name, dept: input.dept };
  if (memo) visit.memo = memo;
  if (cost != null) visit.cost = cost;
  if (next) visit.next = next;
  return { visit };
}

/** 1년 전 같은 날 (2월 29일이면 2월 28일) */
export function oneYearBefore(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${y - 1}-${m === 2 && d === 29 ? '02-28' : date.slice(5)}`;
}

/** 최근 12개월 진료 기록 (최근 것부터, 같은 날이면 나중에 적은 것부터) */
export function recentVisits(h: HealthData, today = D.today()): ClinicVisit[] {
  const from = oneYearBefore(today);
  return (h.visits || [])
    .map((v, i) => ({ v, i }))
    .filter(({ v }) => v.date >= from && v.date <= today)
    .sort((a, b) => (a.v.date === b.v.date ? b.i - a.i : a.v.date < b.v.date ? 1 : -1))
    .map(({ v }) => v);
}

/** 그해 진료 횟수와 비용 합계 */
export function yearCost(h: HealthData, year: string): { count: number; total: number } {
  const list = (h.visits || []).filter((v) => v.date.startsWith(`${year}-`));
  return { count: list.length, total: list.reduce((a, v) => a + (v.cost ?? 0), 0) };
}

const sameClinic = (a: string, b: string) => a.replace(/\s+/g, '').toLowerCase() === b.replace(/\s+/g, '').toLowerCase();

/**
 * 다음 방문일이 오늘부터 within일 안인 기록 (가까운 날부터).
 * 그 뒤에 같은 병원에 다녀온 기록이 있으면 이미 다녀온 것으로 보고 뺀다.
 */
export function upcomingVisits(h: HealthData, today = D.today(), within = 3): (ClinicVisit & { next: string; days: number })[] {
  const list = h.visits || [];
  const end = D.add(today, within);
  const seen = new Set<string>();
  const out: (ClinicVisit & { next: string; days: number })[] = [];
  for (const v of list) {
    if (!v.next || v.next < today || v.next > end) continue;
    if (list.some((x) => x !== v && x.date > v.date && sameClinic(x.name, v.name))) continue;
    const key = `${v.name.replace(/\s+/g, '').toLowerCase()}|${v.next}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...v, next: v.next, days: D.diff(today, v.next) });
  }
  return out.sort((a, b) => (a.next < b.next ? -1 : a.next > b.next ? 1 : 0));
}

const whenText = (days: number) => (days === 0 ? '오늘' : days === 1 ? '내일' : days === 2 ? '모레' : `${days}일 뒤`);

/** 오늘 탭에 띄울 한 줄 */
export function reminderText(v: { name: string; dept: string; days: number }): string {
  const where = v.dept === '기타' || v.name.includes(v.dept) ? v.name : `${v.name} ${v.dept}`;
  return `${whenText(v.days)} ${where}에 다시 가는 날이에요`;
}
