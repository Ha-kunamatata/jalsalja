/**
 * 공간별로 미리 적어 두는 알림 (앱을 안 열어도 서비스 워커가 보낸다, notifySchedule.ts).
 *  - 자금: 예적금 만기 7일 전과 전날, 카드 실적 마감 3일 전인데 아직 못 채웠을 때, 카드 한도의 80%를 넘었을 때
 *  - 건강: 병원 다음 방문일 전날, 오늘 영양제를 덜 챙겼으면 밤 9시
 *  - 공부: 시험 7일 전과 전날, 복습 카드가 20장 넘게 밀렸으면 저녁 8시
 * 계산은 여기서만 하고 (테스트), 저장과 권한은 spaceNotesView.ts 가 맡는다.
 */
import type { ScheduledNote } from './notifySchedule';
import type { Asset, Card, Entry, LedgerData } from './types';
import type { HealthData } from './health/model';
import type { GrowthData } from './growth/model';
import { assetSavings } from './savings';
import { cardPerf } from './cardPerf';
import { cardLimitNow, limitText } from './cardLimit';
import { suppFor } from './health/wellness';
import { dueCards, isNew } from './growth/cards';
import { josa } from './utils';

type Note = Omit<ScheduledNote, 'group'>;
type Fmt = (n: number) => string;

const pad = (n: number) => String(n).padStart(2, '0');
const at = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDay = (s: string, n: number) => { const d = at(s); d.setDate(d.getDate() + n); return key(d); };

/** 복습 카드가 이만큼 넘게 밀리면 알린다 */
export const BACKLOG_MIN = 20;

export function moneyNotes(
  src: { assets: Asset[]; cards: Card[]; entries: Entry[]; ledger: LedgerData },
  today: string,
  fmt: Fmt,
): Note[] {
  const out: Note[] = [];
  for (const a of src.assets || []) {
    const r = assetSavings(a, today);
    if (!r || r.daysLeft < 1 || !a.maturity) continue;
    const body = `${a.name}, ${Number(a.maturity.slice(5, 7))}월 ${Number(a.maturity.slice(8))}일 만기예요. 세후 ${fmt(r.payout)}을 받아요`;
    if (r.daysLeft >= 7) out.push({ key: `sav7_${a.id}_${a.maturity}`, at: addDay(a.maturity, -7), until: addDay(a.maturity, -5), time: '09:00', title: '예적금 만기가 일주일 남았어요', body, url: '/?action=assets' });
    out.push({ key: `sav1_${a.id}_${a.maturity}`, at: addDay(a.maturity, -1), until: a.maturity, time: '09:00', title: '내일 예적금이 만기예요', body, url: '/?action=assets' });
  }
  const now = at(today);
  const last = key(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const send = addDay(last, -3);
  // 내가 정한 카드 한도의 80%를 넘었거나 다 쓰면 다음 날 아침에 한 번씩
  for (const c of src.cards || []) {
    const m = cardLimitNow(c, src.cards, src.entries, src.ledger, now);
    if (!m || m.state === 'ok' || m.state === 'none') continue;
    const next = addDay(today, 1);
    if (next > last) continue;
    out.push({
      key: `lim_${m.state}_${c.id}_${last.slice(0, 7)}`, at: next, until: last, time: '09:00',
      title: m.state === 'over' ? '카드 한도를 넘었어요' : '카드 한도가 얼마 안 남았어요',
      body: `${c.name}, 이번 달 ${fmt(m.spent)} 썼어요. ${m.state === 'over' ? limitText(m, fmt) : `한도까지 ${fmt(m.left)} 남았어요`}`, url: '/?action=cards',
    });
  }
  if (send >= today) {
    for (const c of src.cards || []) {
      const p = cardPerf(c, src.entries, src.ledger, now);
      if (!p || p.done) continue;
      out.push({
        key: `perf_${c.id}_${last.slice(0, 7)}`, at: send, until: addDay(send, 1), time: '19:00',
        title: '카드 실적까지 조금 남았어요',
        body: `${c.name} 이번 달 실적까지 ${fmt(p.left)} 남았어요 (${Number(today.slice(5, 7))}월 ${Number(today.slice(8))}일 기준)`,
        url: '/?action=cards',
      });
    }
  }
  return out;
}

export function healthNotes(h: HealthData, today: string): Note[] {
  const out: Note[] = [];
  const list = h.visits || [];
  const seen = new Set<string>();
  const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
  for (const v of list) {
    if (!v.next || v.next < addDay(today, 1)) continue;
    // 그 뒤에 같은 병원에 이미 다녀왔으면 알리지 않는다
    if (list.some((x) => x !== v && x.date > v.date && norm(x.name) === norm(v.name))) continue;
    const k = `${norm(v.name)}|${v.next}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const where = v.dept === '기타' || v.name.includes(v.dept) ? v.name : `${v.name} ${v.dept}`;
    out.push({ key: `visit_${v.next}_${norm(v.name)}`, at: addDay(v.next, -1), until: addDay(v.next, -1), time: '19:00', title: '내일 병원 가는 날이에요', body: `${where}에 다시 가는 날이에요`, url: '/?action=health' });
  }
  const due = suppFor(h, today);
  const taken = new Set(h.suppLog?.[today] || []);
  const left = due.filter((s) => !taken.has(s.id));
  if (left.length) {
    const names = left.slice(0, 3).map((s) => s.name).join(', ') + (left.length > 3 ? ` 외 ${left.length - 3}개` : '');
    out.push({ key: `supp_${today}`, at: today, until: today, time: '21:00', title: '오늘 챙길 게 남았어요', body: `${josa(names, '을', '를')} 아직 체크하지 않았어요`, url: '/?action=health' });
  }
  return out;
}

export function growthNotes(g: GrowthData, today: string): Note[] {
  const out: Note[] = [];
  for (const x of g.goals || []) {
    if (x.kind !== 'exam' || x.status !== 'active' || !x.date || x.date <= today) continue;
    const name = x.name;
    if (addDay(x.date, -7) >= today) out.push({ key: `exam7_${x.id}_${x.date}`, at: addDay(x.date, -7), until: addDay(x.date, -6), time: '09:00', title: '시험이 일주일 남았어요', body: `${name}, 남은 일주일 계획을 세워 보세요`, url: '/?action=growth' });
    out.push({ key: `exam1_${x.id}_${x.date}`, at: addDay(x.date, -1), until: addDay(x.date, -1), time: '09:00', title: '내일이 시험이에요', body: `${name}, 오늘은 정리하고 푹 자요`, url: '/?action=growth' });
  }
  const overdue = dueCards(g.cards || [], today).filter((c) => !isNew(c)).length;
  if (overdue > BACKLOG_MIN) {
    out.push({ key: `backlog_${today}`, at: today, until: today, time: '20:00', title: `복습 카드 ${overdue}장이 밀렸어요`, body: '오늘 조금만 봐도 내일이 가벼워져요', url: '/?action=growth' });
  }
  return out;
}
