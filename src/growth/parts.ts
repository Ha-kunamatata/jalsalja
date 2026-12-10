// 모의고사 과목별 점수 (순수 함수): 입력 검사, 과목별 %, 약한 과목, 지난번과 비교, 과락 위험
import { PART_NAME_MAX, PARTS_MAX, type Goal, type ScoreEntry, type ScorePart } from './model';

/** 과목 만점을 비우면 이 점수로 본다 */
export const PART_DEFAULT_MAX = 100;

/** 폼에서 읽은 과목 한 줄 (비운 칸은 null) */
export interface PartInput { name: string; score: number | null; max: number | null }

export type ScoreBuild =
  | { ok: true; score: number; max: number | null; parts: ScorePart[] }
  | { ok: false; error: string };

const key = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const round = (v: number) => Math.round(v * 100) / 100;
const pts = (v: number) => String(round(v));

/**
 * 점수 폼 값을 검사해 저장할 점수를 만든다.
 * 다 비운 과목 줄은 넘어간다. 과목 만점을 비우면 100점으로 본다.
 * 과목이 있고 총점을 비우면 총점은 과목 점수 합, 만점은 과목 만점 합이다.
 * 총점을 넣었으면 그대로 쓰고, 만점을 비우면 목표 만점으로 본다 (max: null).
 */
export function buildScore(total: number | null, totalMax: number | null, rows: PartInput[], goalMax: number): ScoreBuild {
  const parts: ScorePart[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const name = r.name.trim().replace(/\s+/g, ' ');
    if (!name && r.score == null && r.max == null) continue;
    if (!name) return { ok: false, error: '과목 이름을 넣어 주세요' };
    if (name.length > PART_NAME_MAX) return { ok: false, error: `과목 이름은 ${PART_NAME_MAX}자까지예요` };
    if (seen.has(key(name))) return { ok: false, error: `'${name}' 과목이 두 번 있어요` };
    seen.add(key(name));
    if (r.score == null || r.score < 0) return { ok: false, error: `'${name}' 점수를 넣어 주세요` };
    const max = r.max ?? PART_DEFAULT_MAX;
    if (!(max > 0)) return { ok: false, error: `'${name}' 만점은 0보다 커야 해요` };
    if (r.score > max) return { ok: false, error: `'${name}' 점수가 만점 ${pts(max)}점보다 커요` };
    parts.push({ name, score: r.score, max });
  }
  if (parts.length > PARTS_MAX) return { ok: false, error: `과목은 ${PARTS_MAX}개까지 넣을 수 있어요` };
  if (total == null) {
    if (!parts.length) return { ok: false, error: '점수를 넣어 주세요' };
    return { ok: true, score: round(parts.reduce((p, x) => p + x.score, 0)), max: round(parts.reduce((p, x) => p + x.max, 0)), parts };
  }
  if (total < 0) return { ok: false, error: '점수를 넣어 주세요' };
  const max = totalMax != null && totalMax > 0 ? totalMax : null;
  const top = max ?? goalMax;
  if (total > top) return { ok: false, error: `만점 ${pts(top)}점보다 클 수 없어요` };
  return { ok: true, score: total, max, parts };
}

export const partPct = (p: ScorePart): number => (p.score / p.max) * 100;

const byDate = (x: Goal) => (x.scores || []).slice().sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0));

export interface PartRow {
  name: string;
  score: number;
  max: number;
  pct: number;
  /** 지난번 같은 과목보다 오른 점수. 만점이 같으면 점, 다르면 %p */
  change: number | null;
  changeUnit: 'pt' | 'pctp';
  /** 과락 기준 아래 */
  risk: boolean;
}

export interface PartsInsight {
  /** 과목 점수를 넣은 가장 최근 시험 */
  entry: ScoreEntry;
  rows: PartRow[];
  /** 비교한 지난 시험 (과목 점수를 넣은 바로 앞 시험) */
  prev: ScoreEntry | null;
  /** 과목 점수를 넣은 모든 시험에서 평균 %가 가장 낮은 과목. 과목이 2개 이상일 때만 */
  weak: { name: string; avg: number; n: number } | null;
}

/**
 * 과목별 점수 요약. 과목 점수를 넣은 시험이 없으면 null.
 * 지난번 비교는 과목 점수를 넣은 바로 앞 시험에서 이름이 같은 과목(대소문자, 띄어쓰기 무시)과 한다.
 */
export function partsInsight(x: Goal): PartsInsight | null {
  const withParts = byDate(x).filter((s) => s.parts?.length);
  if (!withParts.length) return null;
  const entry = withParts[withParts.length - 1];
  const prev = withParts.length > 1 ? withParts[withParts.length - 2] : null;
  const prevBy = new Map((prev?.parts || []).map((p) => [key(p.name), p]));
  const cut = x.cutPct;
  const rows: PartRow[] = entry.parts!.map((p) => {
    const before = prevBy.get(key(p.name));
    const same = !!before && before.max === p.max;
    return {
      name: p.name, score: p.score, max: p.max, pct: partPct(p),
      change: before ? (same ? p.score - before.score : partPct(p) - partPct(before)) : null,
      changeUnit: same ? 'pt' : 'pctp',
      risk: cut != null && partPct(p) < cut,
    };
  });
  const sums = new Map<string, { name: string; sum: number; n: number }>();
  for (const s of withParts) {
    for (const p of s.parts!) {
      const k = key(p.name);
      const v = sums.get(k) || { name: p.name, sum: 0, n: 0 };
      v.name = p.name; // 최근 이름으로 보여 준다
      v.sum += partPct(p);
      v.n++;
      sums.set(k, v);
    }
  }
  let weak: PartsInsight['weak'] = null;
  if (sums.size >= 2) {
    for (const v of sums.values()) {
      const avg = v.sum / v.n;
      if (!weak || avg < weak.avg - 1e-9) weak = { name: v.name, avg, n: v.n };
    }
  }
  return { entry, rows, prev, weak };
}

/** 새 점수 폼에 미리 채울 과목: 가장 최근에 넣은 과목 이름과 만점 */
export function lastPartNames(x: Goal): { name: string; max: number }[] {
  const withParts = byDate(x).filter((s) => s.parts?.length);
  const last = withParts[withParts.length - 1];
  return last ? last.parts!.map((p) => ({ name: p.name, max: p.max })) : [];
}
