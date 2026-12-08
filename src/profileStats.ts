// ════════════════════════════════════════════════════════
// profileStats.ts — 프로필 탭의 "나의 기록" 계산 (순수 함수, 테스트 대상)
//  세 공간에서 오래 쌓인 기록만 고른다 (오늘 상태는 홈이 보여준다).
// ════════════════════════════════════════════════════════
import * as D from './health/date';
import * as GA from './growth/analytics';
import * as HA from './health/analytics';
import type { GrowthData } from './growth/model';
import type { HealthData } from './health/model';
import type { Goal, LedgerData } from './types';

export interface ProfileFact { label: string; value: string }
export interface ProfileStats {
  /** 처음 기록한 날 ('YYYY-MM-DD'), 기록이 없으면 null */
  since: string | null;
  /** 처음 기록한 날부터 오늘까지 (첫날이 1일째) */
  days: number;
  growth: ProfileFact[];
  money: ProfileFact[];
  health: ProfileFact[];
}

export interface ProfileInput {
  today: string;
  growth: GrowthData | null;
  health: HealthData | null;
  ledger: LedgerData;
  goals: Goal[];
  noSpendDays: string[];
}

const hours = (min: number) => (min < 60 ? `${Math.round(min)}분` : `${Math.round(min / 6) / 10}시간`.replace('.0시간', '시간'));

function firstDay(xs: (string | null | undefined)[]): string | null {
  return xs.filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()[0] || null;
}

/** 운동한 날: 근력 세트를 적었거나 운동 체크를 한 날 */
export function workoutDays(h: HealthData): string[] {
  const s = new Set<string>();
  for (const [d, sets] of Object.entries(h.lifts || {})) if ((sets || []).length) s.add(d);
  for (const [d, logs] of Object.entries(h.logs || {})) if (Object.values(logs || {}).some((l) => l?.done)) s.add(d);
  return [...s].sort();
}

export function profileStats(x: ProfileInput): ProfileStats {
  const { today, growth: g, health: h } = x;
  const ledgerDays = Object.keys(x.ledger || {}).filter((d) => d <= today && (x.ledger[d] || []).length > 0);
  const studyDays = g ? Object.keys(g.sessions).filter((d) => d <= today && GA.minutesOn(g, d) > 0) : [];
  const wDays = h ? workoutDays(h).filter((d) => d <= today) : [];
  const weighDays = h ? Object.keys(h.weights).filter((d) => d <= today) : [];

  const since = firstDay([ledgerDays.sort()[0], studyDays.sort()[0], wDays[0], weighDays.sort()[0]]);
  const days = since ? D.diff(since, today) + 1 : 0;

  const growth: ProfileFact[] = [];
  if (g) {
    const total = studyDays.reduce((s, d) => s + GA.minutesOn(g, d), 0);
    if (total > 0) growth.push({ label: '누적 공부', value: hours(total) });
    const best = GA.streak(g, today).best;
    if (best > 0) growth.push({ label: '최고 연속', value: `${best}일` });
    const books = g.books.reduce((n, b) => n + (b.status === 'done' ? 1 : 0) + (b.reads?.length || 0), 0);
    if (books > 0) growth.push({ label: '다 읽은 책', value: `${books}권` });
  }

  const money: ProfileFact[] = [];
  if (ledgerDays.length) money.push({ label: '가계부 쓴 날', value: `${ledgerDays.length}일` });
  const reached = (x.goals || []).filter((gl) => (gl.targetAmount || 0) > 0 && (gl.savedAmount || 0) >= gl.targetAmount).length;
  if (reached) money.push({ label: '이룬 저축 목표', value: `${reached}개` });
  const noSpend = (x.noSpendDays || []).filter((d) => d <= today).length;
  if (noSpend) money.push({ label: '무지출 날', value: `${noSpend}일` });

  const health: ProfileFact[] = [];
  if (h) {
    if (wDays.length) health.push({ label: '운동한 날', value: `${wDays.length}일` });
    const series = HA.weightSeries(h).filter((p) => p.date <= today);
    const start = HA.startPoint(h, series).w;
    const cur = series[series.length - 1]?.w ?? null;
    if (start != null && cur != null && series.length >= 2) {
      const diff = Math.round((cur - start) * 10) / 10;
      health.push({ label: '체중 변화', value: diff === 0 ? '그대로' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)}kg` });
    }
    if (weighDays.length) health.push({ label: '체중 기록', value: `${weighDays.length}번` });
  }

  return { since, days, growth: growth.slice(0, 3), money: money.slice(0, 3), health: health.slice(0, 3) };
}

export { cleanProfile } from './profileClean';
