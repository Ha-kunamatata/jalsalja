// 영어 레슨 엔진 (순수 함수): 문제 만들기, 채점, 단어 복습 간격, 경험치와 연속 학습
import * as D from '../../health/date';
import { UNITS, allWords, deckById, unitById, wordById, wordId, type Sentence, type Unit, type WordRef } from './content';
import { TALKS, TIPS } from './content2';
import type { Deck } from './parse';
import * as M from './memory';
import { PATTERNS, patternById, type Pattern } from './patterns';
import { STORIES, storyById, type SLine, type Story } from './stories';
import { clearVoices, SOUNDS, soundById } from './sounds';
import { MISSIONS, missionById, nodeOf, type Mission, type Way } from './missions';

// ---------- 저장 모양 ----------
export interface EngWord {
  /** 다음 복습일 */
  due: string;
  /** 간격 (일) */
  iv: number;
  /** 연속으로 맞힌 번 */
  reps: number;
  /** 틀린 번 */
  lapses: number;
  /** 처음 배운 날 */
  first: string;
  /** 기억이 버티는 날 수 (memory.ts) */
  s: number;
  /** 어려운 정도 1~10 */
  d: number;
  /** 마지막으로 본 날 */
  last: string;
}

/** 실력 네 갈래 */
export const SKILLS = ['listen', 'speak', 'write', 'know'] as const;
export type Skill = typeof SKILLS[number];
/** 오늘 코스의 네 칸 */
export const SLOTS = ['review', 'learn', 'speak', 'listen'] as const;
export type Slot = typeof SLOTS[number];

export interface EngData {
  /** 끝낸 레슨: id → 최고 정답률 (0~100) */
  done: Record<string, number>;
  /** 건너뛰고 연 단원 */
  open: string[];
  /** 여기서부터 이어서 한다 (실력 확인이나 바로 열기로 고른 단원) */
  from: string;
  words: Record<string, EngWord>;
  /** 틀려서 다시 볼 문장 (영어, 최근 것이 뒤) */
  miss: string[];
  /** 날짜 → 경험치 */
  xp: Record<string, number>;
  /** 날짜 → 공부한 초 */
  sec: Record<string, number>;
  /** 하루 목표 경험치 */
  goal: number;
  /** 난이도: 1 쉽게(고르기 위주), 2 보통(빈칸 직접 쓰기), 3 어렵게(받아쓰기, 문장 쓰기) */
  level: Level;
  listen: boolean;
  speak: boolean;
  sfx: boolean;
  /** 잊는 빠르기 (1이 보통, 크면 빨리 잊는다). 맞히고 틀린 결과로 맞춰 간다 */
  pace: number;
  /** 갈래마다 [맞힌 무게, 푼 무게]. 새 결과일수록 무겁다 */
  sk: Partial<Record<Skill, [number, number]>>;
  /** 바로 말하기 판마다 첫마디까지 걸린 평균 (0.1초), 최근 30판 */
  react: number[];
  /** 오늘 코스에서 끝낸 칸 */
  course: { d: string; k: Slot[] };
}

export type Level = 1 | 2 | 3;
export const GOALS = [10, 20, 30, 50];
export const LESSONS_PER_UNIT = 5;
export const LESSON_XP = 10;
export const PERFECT_XP = 5;
export const COURSE_XP = 10;
const OLD_EASE = 2.5;
const DAY_KEEP = 400;
const MISS_MAX = 60;

export function emptyEng(): EngData {
  return { done: {}, open: [], from: '', words: {}, miss: [], xp: {}, sec: {}, goal: 20, level: 2, listen: true, speak: true, sfx: true, pace: 1, sk: {}, react: [], course: { d: '', k: [] } };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isDate = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);

/** 날짜 키 맵을 최근 DAY_KEEP일만 남긴다 */
function dayNums(v: unknown, max: number): Record<string, number> {
  if (!isObj(v)) return {};
  const keys = Object.keys(v).filter(isDate).sort().slice(-DAY_KEEP);
  const out: Record<string, number> = {};
  for (const k of keys) {
    const n = Math.round(Number(v[k]));
    if (n > 0) out[k] = Math.min(max, n);
  }
  return out;
}

export function normalizeEng(raw: unknown): EngData {
  const b = emptyEng();
  if (!isObj(raw)) return b;
  const done: Record<string, number> = {};
  if (isObj(raw.done)) for (const [k, v] of Object.entries(raw.done)) {
    const n = Number(v);
    if (/^[a-z0-9]+-\d$/.test(k) && n >= 0) done[k] = Math.min(100, Math.round(n));
  }
  const words: Record<string, EngWord> = {};
  if (isObj(raw.words)) for (const [k, v] of Object.entries(raw.words)) {
    if (!isObj(v) || !wordById(k)) continue;
    const due = typeof v.due === 'string' && isDate(v.due) ? v.due : null;
    const first = typeof v.first === 'string' && isDate(v.first) ? v.first : due;
    if (!due || !first) continue;
    const iv = Math.max(0, Math.min(3650, Math.round(Number(v.iv) || 0)));
    // 예전 기록에는 기억 상태가 없다: 간격과 쉬운 정도에서 옮긴다
    const old = M.fromOld(iv, Number(v.ease) || OLD_EASE);
    const s = Number(v.s), d = Number(v.d);
    words[k] = {
      due, first, iv,
      s: s > 0 ? Math.min(3650, s) : old.s,
      d: d >= 1 && d <= 10 ? d : old.d,
      last: typeof v.last === 'string' && isDate(v.last) ? v.last : D.add(due, -iv),
      reps: Math.max(0, Math.round(Number(v.reps) || 0)),
      lapses: Math.max(0, Math.round(Number(v.lapses) || 0)),
    };
  }
  const goal = Number(raw.goal), pace = Number(raw.pace);
  const sk: EngData['sk'] = {};
  if (isObj(raw.sk)) for (const k of SKILLS) {
    const v = raw.sk[k];
    if (Array.isArray(v) && Number(v[1]) > 0 && Number(v[0]) >= 0 && Number(v[0]) <= Number(v[1])) sk[k] = [Number(v[0]), Number(v[1])];
  }
  const c = isObj(raw.course) ? raw.course : {};
  return {
    done,
    open: Array.isArray(raw.open) ? raw.open.filter((x): x is string => typeof x === 'string' && !!unitById(x)) : [],
    from: typeof raw.from === 'string' && unitById(raw.from) ? raw.from : '',
    words,
    miss: Array.isArray(raw.miss) ? [...new Set(raw.miss.filter((x): x is string => typeof x === 'string' && !!sentenceOf(x)))].slice(-MISS_MAX) : [],
    xp: dayNums(raw.xp, 10000),
    sec: dayNums(raw.sec, 86400),
    goal: GOALS.includes(goal) ? goal : b.goal,
    level: raw.level === 1 || raw.level === 3 ? raw.level : 2,
    listen: raw.listen !== false,
    speak: raw.speak !== false,
    sfx: raw.sfx !== false,
    pace: pace >= 0.5 && pace <= 2.5 ? pace : 1,
    sk,
    react: Array.isArray(raw.react) ? raw.react.map(Number).filter((x) => x > 0 && x < 1000).slice(-30) : [],
    course: typeof c.d === 'string' && isDate(c.d) && Array.isArray(c.k) ? { d: c.d, k: SLOTS.filter((x) => (c.k as unknown[]).includes(x)) } : b.course,
  };
}

export const hasEng = (e: EngData) => Object.keys(e.done).length > 0 || Object.keys(e.words).length > 0;

// ---------- 레슨 위치와 잠금 ----------
export const lessonId = (unitId: string, n: number) => `${unitId}-${n}`;
export const LESSON_NAMES = ['새 단어 1', '새 단어 2', '문장 만들기', '대화', '단원 마무리'];

export function unitDone(e: EngData, u: Unit): number {
  let n = 0;
  for (let i = 0; i < LESSONS_PER_UNIT; i++) if (e.done[lessonId(u.id, i)] != null) n++;
  return n;
}

/** 이 레슨을 할 수 있나: 앞 레슨을 끝냈거나, 단원 첫 레슨이고 앞 단원을 다 했거나 건너뛰어 열었다 */
export function isUnlocked(e: EngData, unitId: string, n: number): boolean {
  if (n > 0) return e.done[lessonId(unitId, n - 1)] != null || e.done[lessonId(unitId, n)] != null;
  const i = UNITS.findIndex((u) => u.id === unitId);
  if (i <= 0) return true;
  if (e.open.includes(unitId)) return true;
  const prev = UNITS[i - 1];
  return unitDone(e, prev) === LESSONS_PER_UNIT || e.done[lessonId(unitId, 0)] != null;
}

/** 지금 할 레슨: 열린 레슨 중 아직 안 한 첫 레슨. 다 했으면 null */
export function nextLesson(e: EngData): { unitId: string; n: number } | null {
  const at = Math.max(0, UNITS.findIndex((u) => u.id === e.from));
  // 고른 단원부터 끝까지, 그다음에 건너뛴 앞 단원
  for (const u of [...UNITS.slice(at), ...UNITS.slice(0, at)]) for (let n = 0; n < LESSONS_PER_UNIT; n++) {
    if (e.done[lessonId(u.id, n)] == null && isUnlocked(e, u.id, n)) return { unitId: u.id, n };
  }
  return null;
}

// ---------- 글자 다듬기와 채점 ----------
const CONTRACT: [RegExp, string][] = [
  [/\bi'm\b/g, 'i am'], [/\byou're\b/g, 'you are'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'],
  [/\bit's\b/g, 'it is'], [/\bthat's\b/g, 'that is'], [/\bwhat's\b/g, 'what is'], [/\bhe's\b/g, 'he is'], [/\bshe's\b/g, 'she is'],
  [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bdidn't\b/g, 'did not'], [/\bcan't\b/g, 'cannot'], [/\bcan not\b/g, 'cannot'],
  [/\bisn't\b/g, 'is not'], [/\baren't\b/g, 'are not'], [/\bwon't\b/g, 'will not'], [/\bi'll\b/g, 'i will'], [/\bi'd\b/g, 'i would'],
  [/\blet's\b/g, 'let us'], [/\b(i|you|we|they)'ve\b/g, '$1 have'], [/\b(you|we|they|he|she|it)'ll\b/g, '$1 will'],
  [/\b(was|were|could|would|should|has|have|had)n't\b/g, '$1 not'], [/\bokay\b/g, 'ok'],
];

/** 비교용: 소문자, 곧은 따옴표, 문장 부호 빼기 (낱말 속 '와 -는 둔다) */
export function norm(s: string): string {
  return s.toLowerCase().replace(/[‘’`]/g, "'").replace(/[^a-z0-9'\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const NUMS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** 줄임말을 풀어서 비교 (말하기, 쓰기) */
export function loose(s: string): string {
  let t = norm(s);
  for (const [re, to] of CONTRACT) t = t.replace(re, to);
  // 음성 인식은 three를 3으로 적곤 한다
  return t.replace(/-/g, ' ').replace(/\b(\d{1,2})\b/g, (d) => NUMS[+d] || d).replace(/\s+/g, ' ').trim();
}

/** 낱말 조각: 문장 끝 부호를 떼고 띄어쓰기로 나눈다 */
export function tokens(s: string): string[] {
  return s.split(/\s+/).map((w) => w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '')).filter(Boolean);
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** 낱말 수가 같고, 다섯 글자 넘는 낱말의 한 글자짜리 실수만 max곳까지 있나 (get in과 get on은 다른 말이다) */
function onlyTypos(a: string, b: string, max: number): boolean {
  const x = a.split(' '), y = b.split(' ');
  if (x.length !== y.length) return false;
  const bad = y.map((w, i) => ({ w, d: x[i] === w ? 0 : levenshtein(x[i], w) })).filter((z) => z.d);
  return bad.length <= max && bad.every((z) => z.d === 1 && z.w.length >= 5);
}
/** 문장 쓰기: 줄임말, 대소문자, 부호는 봐주고 긴 낱말의 철자 실수는 여섯 낱말에 하나까지 */
export function checkSentence(input: string, s: Sentence): 'ok' | 'typo' | 'no' {
  const a = loose(input);
  const all = [s.en, ...(s.alt || [])].map(loose);
  if (all.includes(a)) return 'ok';
  return all.some((b) => onlyTypos(a, b, Math.ceil(b.split(' ').length / 6))) ? 'typo' : 'no';
}

/** 예문을 빈칸과 나머지로 나눈다. 예문에 그 단어가 그대로 없으면 null */
export function gapParts(w: { en: string; ex: string; gap?: string[] }): { t: string; gap: boolean }[] | null {
  const out: { t: string; gap: boolean }[] = [];
  let rest = w.ex;
  for (const g of w.gap || [w.en]) {
    const m = new RegExp(`(^|[^A-Za-z])(${g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![A-Za-z])`, 'i').exec(rest);
    if (!m) return null;
    const at = m.index + m[1].length;
    if (at) out.push({ t: rest.slice(0, at), gap: false });
    out.push({ t: m[2], gap: true });
    rest = rest.slice(at + m[2].length);
  }
  if (rest) out.push({ t: rest, gap: false });
  return out;
}
/** 빈칸에 들어갈 말 (떨어져 있으면 차례로 이어서) */
export const gapAnswer = (w: { en: string; ex: string; gap?: string[] }) => (gapParts(w) || []).filter((p) => p.gap).map((p) => p.t).join(' ') || w.en;
/** 첫 글자만 남긴 힌트: turned off → t_____ o__ */
export const initials = (s: string) => s.replace(/[A-Za-z']+/g, (x) => x[0] + '_'.repeat(x.length - 1));

/** 쓰기 정답: 정확하면 'ok', 다섯 글자 넘는 낱말에서 한 글자 틀리면 'typo', 아니면 'no' */
export function checkTyped(input: string, answers: string[]): 'ok' | 'typo' | 'no' {
  const a = loose(input);
  if (!a) return 'no';
  let typo = false;
  for (const ans of answers) {
    const b = loose(ans);
    if (a === b) return 'ok';
    if (onlyTypos(a, b, 1)) typo = true;
  }
  return typo ? 'typo' : 'no';
}

/** 조립한 문장이 맞는지 (대소문자, 부호 무시, 다른 순서 정답도) */
export function checkBuilt(picked: string[], s: Sentence): boolean {
  const got = loose(picked.join(' '));
  return [s.en, ...(s.alt || [])].some((x) => loose(x) === got);
}

/** 말한 문장이 얼마나 맞나 (0~1): 순서를 지킨 맞힌 낱말 수 / 문장 낱말 수 */
export function speechScore(heard: string, target: string): number {
  const a = loose(heard).split(' ').filter(Boolean);
  const b = loose(target).split(' ').filter(Boolean);
  if (!b.length) return 0;
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const same = a[i - 1] === b[j - 1] || (b[j - 1].length >= 5 && levenshtein(a[i - 1], b[j - 1]) <= 1);
    dp[i][j] = same ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  }
  return dp[a.length][b.length] / b.length;
}
export const SPEAK_PASS = 0.75;
/** 화면에 보이는 낱말마다 들렸는지 */
export function wordHits(heard: string, target: string): { t: string; ok: boolean }[] {
  const got = loose(heard).split(' ');
  return target.split(/\s+/).map((t) => ({ t, ok: loose(t).split(' ').filter(Boolean).every((w) => { const i = got.indexOf(w); if (i < 0) return false; got.splice(i, 1); return true; }) }));
}
/** 말했는데 안 들린 낱말 (문장 순서대로) */
export function missedWords(heard: string, target: string): string[] {
  const got = loose(heard).split(' ');
  return loose(target).split(' ').filter((w) => { const i = got.indexOf(w); if (i < 0) return true; got.splice(i, 1); return false; });
}

/** 여러 후보 중 가장 잘 맞는 것 */
export function bestHeard(alts: string[], target: string): { text: string; score: number } {
  let best = { text: alts[0] || '', score: 0 };
  for (const t of alts) { const s = speechScore(t, target); if (s > best.score) best = { text: t, score: s }; }
  return best;
}

// ---------- 문제 ----------
export type Ex =
  | { k: 'learn'; w: string }
  | { k: 'mcKo'; w: string; opts: string[]; ans: number }
  | { k: 'mcEn'; w: string; opts: string[]; ans: number }
  | { k: 'listen'; w: string; opts: string[]; ans: number }
  | { k: 'pairs'; ws: string[]; right: string[] }
  | { k: 'type'; w: string }
  /** 예문의 빈칸을 직접 쓰기 */
  | { k: 'fill'; w: string }
  /** 문장 통째로 쓰기 (audio면 받아쓰기) */
  | { k: 'write'; s: Sentence; audio: boolean; ws: string[] }
  | { k: 'build'; s: Sentence; tiles: string[]; audio: boolean; ws: string[]; /** 이야기 속 목소리 */ tag?: string }
  | { k: 'cloze'; s: Sentence; blank: number; opts: string[]; ans: number; ws: string[] }
  | { k: 'speak'; s: Sentence; ws: string[]; cue?: { en: string; ko: string }; /** 역할극에서 내가 말할 줄 */ role?: { u: string; at: number } }
  | { k: 'tip'; u: string }
  | { k: 'talk'; u: string }
  | { k: 'talkQ'; u: string; q: string; opts: string[]; ans: number }
  /** 대화에서 상대 말(at번째 줄)에 답하기 */
  | { k: 'reply'; u: string; at: number; opts: string[]; ans: number }
  /** 문장 패턴 소개 */
  | { k: 'pattern'; p: string }
  /** 해석을 보고 sec초 안에 바로 말하기 */
  | { k: 'quick'; s: Sentence; sec: number; ws: string[] }
  | { k: 'story'; st: string; sc: number }
  | { k: 'storyQ'; st: string; sc: number; q: string; opts: string[]; ans: number }
  /** 소리 쌍 소개와 듣고 가려내기 */
  | { k: 'sound'; sd: string }
  | { k: 'ear'; sd: string; pr: [string, string]; ans: 0 | 1; voice: string }
  /** 본보기를 듣고 따라 말해 억양 견주기 */
  | { k: 'shadow'; s: Sentence; tag: string }
  | { k: 'mission'; ms: string; at: string };

/** 채점하는 문제인가 (새 단어 소개, 표현 설명, 대화 듣기는 아니다) */
export const graded = (x: Ex) => !['learn', 'tip', 'talk', 'pattern', 'story', 'sound', 'shadow'].includes(x.k) && !(x.k === 'mission' && missionNode(x).end);
export const missionNode = (x: { ms: string; at: string }) => nodeOf(missionById(x.ms)!, x.at);

/** 이 문제로 재는 실력. 재지 않으면 null */
export function skillOf(x: Ex): Skill | null {
  if (!graded(x)) return null;
  switch (x.k) {
    case 'listen': case 'ear': case 'storyQ': case 'talkQ': return 'listen';
    case 'build': case 'write': return x.audio ? 'listen' : 'write';
    case 'type': case 'fill': return 'write';
    case 'speak': case 'quick': case 'mission': return 'speak';
    default: return 'know';
  }
}
/** 보기 없이 스스로 떠올려 쓰는 문제 (기억을 더 단단하게 한다) */
export const recalled = (x: Ex) => x.k === 'type' || x.k === 'fill' || x.k === 'write';

/** 이 문제가 다루는 단어 id */
export function wordsOf(x: Ex): string[] {
  if ('w' in x) return [x.w];
  return 'ws' in x ? x.ws : [];
}

export type Rng = () => number;
/** 같은 씨앗이면 같은 순서 (시험용) */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(xs: T[], rng: Rng): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** 오답 보기: 같은 단원 먼저, 모자라면 다른 단원에서 (글자가 겹치지 않게) */
function distractors(w: WordRef, field: 'en' | 'ko', n: number, rng: Rng): string[] {
  const seen = new Set([w[field]]);
  const out: string[] = [];
  const pools = [allWords().filter((x) => x.unitId === w.unitId), allWords().filter((x) => x.unitId !== w.unitId)];
  for (const pool of pools) for (const x of shuffle(pool, rng)) {
    if (out.length >= n) return out;
    if (seen.has(x[field])) continue;
    seen.add(x[field]);
    out.push(x[field]);
  }
  return out;
}

function choice(k: 'mcKo' | 'mcEn' | 'listen', w: WordRef, rng: Rng): Ex {
  const field = k === 'mcKo' ? 'ko' : 'en';
  const opts = shuffle([w[field], ...distractors(w, field, 3, rng)], rng);
  return { k, w: w.id, opts, ans: opts.indexOf(w[field]) };
}

/** 문장에 나오는 단원 단어 */
function sentenceWords(s: Sentence, unit: Unit): string[] {
  const t = ` ${loose(s.en)} `;
  return unit.words.filter((w) => t.includes(` ${loose(w.en)} `)).map((w) => wordId(unit.id, w.en));
}

function buildEx(s: Sentence, unit: Unit, audio: boolean, rng: Rng): Ex {
  const toks = tokens(s.en);
  const have = new Set(toks.map((x) => x.toLowerCase()));
  const extra = shuffle(unit.sentences.filter((x) => x !== s).flatMap((x) => tokens(x.en)), rng)
    .filter((x) => { const l = x.toLowerCase(); if (have.has(l)) return false; have.add(l); return true; })
    .slice(0, toks.length > 6 ? 3 : 2);
  return { k: 'build', s, tiles: shuffle([...toks, ...extra], rng), audio, ws: sentenceWords(s, unit) };
}


/** 문장 문제: 어렵게면 통째로 쓰고, 아니면 낱말 조각으로 만든다 */
function sentEx(s: Sentence, unit: Unit, audio: boolean, caps: Caps, rng: Rng): Ex {
  return caps.lv === 3 ? { k: 'write', s, audio, ws: sentenceWords(s, unit) } : buildEx(s, unit, audio, rng);
}

function clozeEx(s: Sentence, unit: Unit, rng: Rng): Ex | null {
  const toks = tokens(s.en);
  const low = toks.map((x) => x.toLowerCase());
  // 단원 한 낱말 단어가 문장에 있으면 그걸, 없으면 가장 긴 낱말을 비운다
  const unitSingles = unit.words.map((w) => w.en.toLowerCase()).filter((x) => !x.includes(' '));
  let blank = low.findIndex((x) => unitSingles.includes(x));
  if (blank < 0) blank = low.reduce((bi, x, i) => (x.length > low[bi].length ? i : bi), 0);
  const ans = toks[blank];
  if (ans.length < 2) return null;
  const pool = shuffle([...unitSingles, ...unit.sentences.flatMap((x) => tokens(x.en).map((y) => y.toLowerCase()))], rng)
    .filter((x) => x.length > 2 && !low.includes(x));
  const opts: string[] = [];
  for (const x of pool) if (!opts.includes(x) && opts.length < 3) opts.push(x);
  if (opts.length < 3) return null;
  const all = shuffle([ans.toLowerCase(), ...opts], rng);
  return { k: 'cloze', s, blank, opts: all, ans: all.indexOf(ans.toLowerCase()), ws: sentenceWords(s, unit) };
}

export interface Caps { listen: boolean; speak: boolean; lv?: Level; /** 녹음할 수 있나 */ rec?: boolean }

const fillEx = (w: WordRef): Ex => ({ k: gapParts(w) ? 'fill' : 'type', w: w.id });
const exSentence = (w: WordRef): Sentence => ({ en: w.ex, ko: w.exKo });
const speakEx = (w: WordRef): Ex => ({ k: 'speak', s: exSentence(w), ws: [] });

/** 새 단어 몇 개를 배우는 묶음: 소개 → 뜻 고르기, 마지막에 짝 맞추기와 쓰기 */
function wordBlock(ws: WordRef[], caps: Caps, rng: Rng): Ex[] {
  const out: Ex[] = [];
  const mix = shuffle(ws, rng);
  if (caps.lv === 3) {
    // 어렵게: 고르기 없이 두 개씩 배우고 바로 빈칸, 그다음 뜻만 보고 쓰기와 받아쓰기
    for (let i = 0; i < ws.length; i += 2) {
      const two = ws.slice(i, i + 2);
      out.push(...two.map((w): Ex => ({ k: 'learn', w: w.id })), ...shuffle(two, rng).map(fillEx));
    }
    out.push(...mix.map((w): Ex => ({ k: 'type', w: w.id })));
    out.push(...mix.slice(0, 2).map((w, i): Ex => ({ k: 'write', s: exSentence(w), audio: caps.listen && i === 0, ws: [w.id] })));
    if (caps.speak) out.push(...mix.slice(2, 4).map(speakEx));
    return out;
  }
  if (caps.lv === 2) {
    ws.forEach((w, i) => {
      out.push({ k: 'learn', w: w.id });
      out.push(choice(i % 2 ? (caps.listen ? 'listen' : 'mcEn') : 'mcKo', w, rng));
      if (i > 0) out.push(fillEx(ws[i - 1]));
    });
    out.push({ k: 'pairs', ws: ws.map((w) => w.id), right: shuffle(ws.map((w) => w.id), rng) });
    out.push(fillEx(ws[ws.length - 1]));
    out.push(...mix.slice(0, 2).map((w): Ex => ({ k: 'type', w: w.id })));
    if (caps.speak) out.push(speakEx(mix[2]));
    return out;
  }
  ws.forEach((w, i) => {
    out.push({ k: 'learn', w: w.id });
    out.push(choice('mcKo', w, rng));
    if (i > 0) out.push(choice(caps.listen && i % 2 ? 'listen' : 'mcEn', ws[i - 1], rng));
  });
  out.push({ k: 'pairs', ws: ws.map((w) => w.id), right: shuffle(ws.map((w) => w.id), rng) });
  out.push(choice('mcEn', ws[ws.length - 1], rng));
  const typeTwo = shuffle(ws, rng).slice(0, 2);
  for (const w of typeTwo) out.push({ k: 'type', w: w.id });
  return out;
}

/** 대화 레슨: 먼저 듣고, 내용을 묻고, 답을 고르고, 만들고, 말한다 */
function talkLesson(unit: Unit, caps: Caps, rng: Rng): Ex[] {
  const t = TALKS[unit.id];
  const mine = t.lines.map((l, i) => ({ l, i })).filter(({ l }) => l.who === 'B');
  const out: Ex[] = [{ k: 'talk', u: unit.id }];
  for (const { q, opts } of t.qs) {
    const all = shuffle(opts, rng);
    out.push({ k: 'talkQ', u: unit.id, q, opts: all, ans: all.indexOf(opts[0]) });
  }
  for (const { l, i } of mine.slice(0, 2)) {
    const opts = shuffle([l.en, ...shuffle(mine.filter((x) => x.i !== i), rng).slice(0, 2).map((x) => x.l.en)], rng);
    out.push({ k: 'reply', u: unit.id, at: i - 1, opts, ans: opts.indexOf(l.en) });
  }
  const s = (x: { l: { en: string; ko: string } }): Sentence => ({ en: x.l.en, ko: x.l.ko });
  out.push(sentEx(s(mine[1]), unit, false, caps, rng));
  out.push(sentEx(s(mine[2]), unit, caps.listen, caps, rng));
  if (caps.speak) for (const x of [mine[0], mine[2]]) {
    const c = t.lines[x.i - 1];
    out.push({ k: 'speak', s: s(x), ws: [], cue: { en: c.en, ko: c.ko } });
  }
  return out;
}

// ---------- 바로 말하기 (문장 패턴) ----------
export const PATTERN_ROUNDS = 2;
const patternUnit = (p: Pattern): Unit => ({ id: p.id, title: p.ko, mark: '', level: p.level, words: [], sentences: p.sentences });
/** 떠올려 첫마디를 뗄 시간: 긴 문장일수록 조금 더 */
export const quickSec = (s: Sentence, lv: Level = 2) => Math.round((tokens(s.en).length * 0.35 + 3) * [1.6, 1.2, 0.9][lv - 1]);
const quickEx = (s: Sentence, caps: Caps): Ex => ({ k: 'quick', s, sec: quickSec(s, caps.lv), ws: [] });
/** 한 판: 틀을 보고 만들어 본 다음 해석만 보고 말한다. 둘째 판은 여섯 문장을 모두 섞어 말한다 */
export function buildPattern(id: string, round: number, caps: Caps, rng: Rng = Math.random): Ex[] {
  const p = patternById(id);
  if (!p) return [];
  const u = patternUnit(p), [a, b, c, d, e, f] = p.sentences, q = (s: Sentence) => quickEx(s, caps);
  if (!round) return [{ k: 'pattern', p: id }, buildEx(a, u, false, rng), q(a), buildEx(b, u, caps.listen, rng), q(b), sentEx(c, u, false, caps, rng), q(c), ...shuffle([a, b, c], rng).map(q)];
  return [buildEx(d, u, false, rng), q(d), buildEx(e, u, caps.listen, rng), q(e), sentEx(f, u, false, caps, rng), q(f), ...shuffle(p.sentences, rng).map(q)];
}
/** 이 패턴에서 다음에 할 판 (0, 1). 다 했으면 null */
export const patternNext = (e: EngData, id: string) => { for (let n = 0; n < PATTERN_ROUNDS; n++) if (e.done[lessonId(id, n)] == null) return n; return null; };

// ---------- 이야기 ----------
/** 앞 화를 끝내면 다음 화가 열린다 */
export const storyOpen = (e: EngData, i: number) => i === 0 || e.done[lessonId(STORIES[i - 1].id, 0)] != null || e.done[lessonId(STORIES[i].id, 0)] != null;
export function buildStory(id: string, caps: Caps, rng: Rng = Math.random): Ex[] {
  const st = storyById(id);
  if (!st) return [];
  const out: Ex[] = [];
  st.scenes.forEach((sc, i) => {
    out.push({ k: 'story', st: id, sc: i });
    for (const { q, opts } of sc.qs) { const all = shuffle(opts, rng); out.push({ k: 'storyQ', st: id, sc: i, q, opts: all, ans: all.indexOf(opts[0]) }); }
  });
  // 마지막에 들은 문장 하나를 만들고, 하나를 따라 말한다
  const fit = shuffle(st.scenes.flatMap((s) => s.lines).filter((l) => { const n = tokens(l.en).length; return n >= 5 && n <= 11; }), rng);
  const x = buildEx({ en: fit[0].en, ko: fit[0].ko }, storyUnit(st), caps.listen, rng);
  out.push(x.k === 'build' ? { ...x, tag: fit[0].voice } : x);
  if (caps.rec) out.push({ k: 'shadow', s: { en: fit[1].en, ko: fit[1].ko }, tag: fit[1].voice });
  return out;
}
const storyUnit = (st: Story): Unit => ({ id: st.id, title: st.ko, mark: '', level: st.level, words: [], sentences: st.scenes.flatMap((s) => s.lines).map((l: SLine) => ({ en: l.en, ko: l.ko })) });

// ---------- 소리 구별 ----------
export const EAR_N = 12;
export function buildEar(id: string, caps: Caps, rng: Rng = Math.random): Ex[] {
  const sd = soundById(id);
  if (!sd) return [];
  // 쌍마다 두 번 (답은 반반). 두 낱말이 모두 또렷한 목소리 가운데 바꿔 가며 고른다: 목소리로 답을 알아채지 못하게
  const trials = shuffle(sd.pairs.flatMap((pr) => { const vs = shuffle(clearVoices(...pr), rng); return [0, 1].map((j): Ex => ({ k: 'ear', sd: id, pr, ans: j as 0 | 1, voice: vs[j % vs.length] })); }), rng);
  return [{ k: 'sound', sd: id }, ...trials, ...(caps.speak ? [{ k: 'speak', s: sd.say, ws: [] } as Ex] : caps.rec ? [{ k: 'shadow', s: sd.say, tag: '' } as Ex] : [])];
}

// ---------- 따라 말하기 ----------
/** 배운 단원과 패턴의 문장에서 다섯 개 (아직 없으면 첫 단원) */
export function buildShadow(e: EngData, rng: Rng = Math.random): Ex[] {
  const pool = [...UNITS.filter((u) => unitDone(e, u) >= 3).slice(-6), ...PATTERNS.filter((p) => e.done[lessonId(p.id, 0)] != null).slice(-6)].flatMap((x) => x.sentences);
  const from = (pool.length ? pool : UNITS[0].sentences).filter((s) => tokens(s.en).length >= 4);
  return shuffle(from, rng).slice(0, 5).map((s) => ({ k: 'shadow', s, tag: '' }));
}

// ---------- 상황 미션 ----------
export const buildMission = (id: string): Ex[] => { const m = missionById(id); return m ? [{ k: 'mission', ms: id, at: m.nodes[0].id }] : []; };
/** 이 장면부터 끝까지 가장 긴 길 (진행 막대) */
export function missionLeft(m: Mission, at: string, seen: string[] = []): number {
  const n = nodeOf(m, at);
  if (n.end) return 1;
  return 1 + Math.max(...n.ways.map((w) => (seen.includes(w.to) ? 0 : missionLeft(m, w.to, [...seen, at]))));
}
/** 자유롭게 한 말이 어느 뜻인지: 꼭 필요한 말이 들어 있거나 모범 문장과 충분히 비슷하면 통한다. 여럿이면 더 비슷한 쪽 */
export function understand(said: string[], ways: Way[]): { way: Way; heard: string } | null {
  let best: { way: Way; heard: string; v: number } | null = null;
  for (const raw of said) {
    const t = ` ${loose(raw)} `;
    if (!t.trim()) continue;
    for (const way of ways) {
      const near = speechScore(raw, way.model);
      const hits = way.keys.filter((g) => g.some((k) => t.includes(` ${loose(k)} `))).length;
      const ok = hits === way.keys.length || near >= SPEAK_PASS;
      const v = near + hits / way.keys.length;
      if (ok && (!best || v > best.v + 1e-9)) best = { way, heard: raw, v };
    }
  }
  return best && { way: best.way, heard: best.heard };
}

let sentMap: Map<string, { s: Sentence; u: Unit }> | null = null;
/** 영어로 문장 찾기 (단원 문장과 대화) */
export function sentenceOf(en: string): { s: Sentence; u: Unit } | undefined {
  if (!sentMap) {
    sentMap = new Map();
    for (const u of UNITS) {
      for (const l of TALKS[u.id]?.lines || []) if (l.who === 'B') sentMap.set(l.en, { s: { en: l.en, ko: l.ko }, u });
      for (const s of u.sentences) sentMap.set(s.en, { s, u });
    }
    for (const u of [...PATTERNS.map(patternUnit), ...STORIES.map(storyUnit)]) for (const s of u.sentences) if (!sentMap.has(s.en)) sentMap.set(s.en, { s, u });
  }
  return sentMap.get(en);
}

/** 역할극: 대화를 듣고, 내 줄을 해석만 보고 차례로 말한다. 말하기를 못 쓰면 문장 만들기로 */
export const ROLE_N = 9;
export function buildRole(unitId: string, caps: Caps, rng: Rng = Math.random): Ex[] {
  const unit = unitById(unitId)!;
  return [{ k: 'talk', u: unitId }, ...TALKS[unitId].lines.flatMap((l, at): Ex[] => {
    if (l.who !== 'B') return [];
    const c = TALKS[unitId].lines[at - 1];
    const x: Ex = { k: 'speak', s: { en: l.en, ko: l.ko }, ws: [], cue: { en: c.en, ko: c.ko }, role: { u: unitId, at } };
    return [caps.speak ? x : buildEx(x.s, unit, false, rng)];
  })];
}
/** 말하기를 끄면 역할극의 내 줄을 문장 만들기로 바꾼다 */
export const roleToBuild = (x: Ex, rng: Rng = Math.random): Ex => (x.k === 'speak' && x.role ? buildEx(x.s, unitById(x.role.u)!, false, rng) : x);

/** 실력 확인: 세 단원마다 두 문제, 쉬운 단원부터 */
export function buildPlacement(rng: Rng = Math.random): Ex[] {
  const out: Ex[] = [];
  for (let i = 0; i < UNITS.length; i += PLACE_STEP) {
    const u = UNITS[i + 1] || UNITS[i];
    out.push(choice('mcKo', wordById(wordId(u.id, shuffle(u.words, rng)[0].en))!, rng));
    const v = UNITS[i + 2] || u;
    out.push(clozeEx(v.sentences[3], v, rng) || choice('mcEn', wordById(wordId(v.id, v.words[0].en))!, rng));
  }
  return out;
}
export const PLACE_STEP = 3;
/** 맞힌 결과(문제 순서대로)로 시작할 단원 번호를 정한다: 두 문제를 다 맞힌 묶음까지 건너뛴다 */
/** 한 묶음에서 하나라도 틀렸으면 더 물어볼 것이 없다 */
export const placeOver = (oks: boolean[]) => oks.length % 2 === 0 && oks.length > 0 && !(oks[oks.length - 1] && oks[oks.length - 2]);
export function placeAt(oks: boolean[]): number {
  let g = 0;
  while (oks[g * 2] && oks[g * 2 + 1]) g++;
  return Math.min(UNITS.length - 1, g * PLACE_STEP);
}
/** 이 단원까지 열고 여기서부터 이어서 한다 */
export function startFrom(e: EngData, i: number) {
  e.from = UNITS[i].id;
  for (const u of UNITS.slice(1, i + 1)) if (!e.open.includes(u.id)) e.open.push(u.id);
}

/** 조립한 문장이 어디서부터 다른지 (0부터, 없으면 -1) */
export function firstDiff(picked: string[], s: Sentence): number {
  const want = tokens(s.en).map(norm);
  const got = picked.map(norm);
  for (let i = 0; i < Math.max(want.length, got.length); i++) if (want[i] !== got[i]) return i;
  return -1;
}

/** 레슨 문제 목록. n: 0 단어 앞 절반, 1 뒤 절반, 2 문장, 3 대화, 4 마무리 */
export function buildLesson(unitId: string, n: number, caps: Caps, rng: Rng = Math.random): Ex[] {
  const unit = unitById(unitId);
  if (!unit) return [];
  const words = unit.words.map((w) => wordById(wordId(unit.id, w.en))!);
  const half = Math.ceil(words.length / 2);
  if (n === 0) return wordBlock(words.slice(0, half), caps, rng);
  if (n === 1) {
    const ex = wordBlock(words.slice(half), caps, rng);
    // 앞에서 배운 단어도 두 번 섞어 다시 본다
    const back = shuffle(words.slice(0, half), rng).slice(0, 2).map((w) => ((caps.lv ?? 1) > 1 ? fillEx(w) : choice('mcKo', w, rng)));
    return [...ex.slice(0, 6), back[0], ...ex.slice(6), back[1]].filter(Boolean);
  }
  const ss = unit.sentences;
  if (n === 2) {
    const out: Ex[] = TIPS[unit.id] ? [{ k: 'tip', u: unit.id }] : [];
    ss.forEach((s, i) => {
      if (caps.lv === 3) { out.push(i ? { k: 'write', s, audio: caps.listen && i % 2 === 0, ws: sentenceWords(s, unit) } : buildEx(s, unit, false, rng)); return; }
      if (caps.lv === 2 && i === 5) { out.push({ k: 'write', s, audio: caps.listen, ws: sentenceWords(s, unit) }); return; }
      if (i === 2 || i === 5) { const c = clozeEx(s, unit, rng); if (c) { out.push(c); return; } }
      out.push(buildEx(s, unit, caps.listen && i === 4, rng));
    });
    return out;
  }
  if (n === 3) return talkLesson(unit, caps, rng);
  // 마무리: 단어 쓰기, 듣고 고르기, 문장 조립, 빈칸, 말하기를 고루
  const sw = shuffle(words, rng);
  if ((caps.lv ?? 1) > 1) {
    const say = (i: number): Ex => (caps.speak ? { k: 'speak', s: ss[i], ws: [] } : buildEx(ss[i], unit, false, rng));
    return [
      { k: 'type', w: sw[0].id }, fillEx(sw[1]), sentEx(ss[0], unit, false, caps, rng), { k: 'type', w: sw[2].id }, say(1), fillEx(sw[3]),
      sentEx(ss[2], unit, caps.listen, caps, rng), fillEx(sw[4]), { k: 'write', s: ss[3], audio: caps.listen, ws: sentenceWords(ss[3], unit) },
      { k: 'type', w: sw[5].id }, say(4), sentEx(ss[5], unit, false, caps, rng),
    ];
  }
  const out: Ex[] = [
    { k: 'type', w: sw[0].id },
    choice(caps.listen ? 'listen' : 'mcEn', sw[1], rng),
    buildEx(ss[0], unit, false, rng),
    { k: 'type', w: sw[2].id },
    ...(caps.speak ? [{ k: 'speak', s: ss[1], ws: sentenceWords(ss[1], unit) } as Ex] : [buildEx(ss[1], unit, false, rng)]),
    choice('mcKo', sw[3], rng),
    clozeEx(ss[3], unit, rng) || buildEx(ss[3], unit, false, rng),
    buildEx(ss[2], unit, caps.listen, rng),
    { k: 'pairs', ws: sw.slice(4, 8).map((w) => w.id), right: shuffle(sw.slice(4, 8).map((w) => w.id), rng) },
    ...(caps.speak ? [{ k: 'speak', s: ss[4], ws: sentenceWords(ss[4], unit) } as Ex] : [buildEx(ss[4], unit, false, rng)]),
    buildEx(ss[5], unit, false, rng),
  ];
  return out;
}

// ---------- 주제별 단어장 ----------
export const DECK_STEP = 5;
export const deckParts = (d: Deck) => Math.ceil(d.words.length / DECK_STEP);
/** 다음에 할 몫 (0부터). 다 했으면 null */
export function deckNext(e: EngData, d: Deck): number | null {
  for (let n = 0; n < deckParts(d); n++) if (e.done[lessonId(d.id, n)] == null) return n;
  return null;
}
export const deckLearned = (e: EngData, d: Deck) => d.words.filter((w) => e.words[wordId(d.id, w.en)]).length;
/** 단어장 한 번: 새 단어 다섯 개. 다 배운 묶음이면 기억이 약한 열 개를 섞어 묻는다 */
export function buildDeck(e: EngData, id: string, caps: Caps, rng: Rng = Math.random): Ex[] {
  const d = deckById(id);
  if (!d) return [];
  const ws = d.words.map((w) => wordById(wordId(id, w.en))!);
  const n = deckNext(e, d);
  if (n != null) return [...(n === 0 && TIPS[id] ? [{ k: 'tip', u: id } as Ex] : []), ...wordBlock(ws.slice(n * DECK_STEP, (n + 1) * DECK_STEP), caps, rng)];
  const weak = shuffle(ws, rng).sort((a, b) => (e.words[a.id]?.iv ?? 0) - (e.words[b.id]?.iv ?? 0)).slice(0, 10);
  if ((caps.lv ?? 1) > 1) return shuffle(weak, rng).map((w, i): Ex => (i % 3 === 0 ? { k: 'type', w: w.id } : i % 3 === 2 && caps.lv === 2 && caps.listen ? choice('listen', w, rng) : fillEx(w)));
  return shuffle(weak, rng).map((w, i) => (i % 3 === 0 ? { k: 'type', w: w.id } : choice(i % 3 === 1 ? 'mcEn' : caps.listen ? 'listen' : 'mcKo', w, rng)));
}

// ---------- 단어 복습 ----------
/** 레슨에서 처음 본 단어를 단어장에 넣는다. 첫 복습은 늘 다음 날 (자고 나서 한 번 떠올리기) */
export function learnWord(e: EngData, id: string, today: string, ok = true) {
  if (e.words[id]) return;
  const m = M.firstMem(ok ? 3 : 1);
  e.words[id] = { due: D.add(today, 1), iv: 1, reps: 0, lapses: ok ? 0 : 1, first: today, last: today, ...m };
}

/** 레슨 한 번의 결과로 기억 상태와 다음 복습일을 고친다. hard는 보기에서 고르기만 한 것 */
export function gradeWord(w: EngWord, ok: boolean, today: string, pace = 1, hard = false): EngWord {
  const t = Math.max(0, D.diff(w.last, today));
  const m = M.review({ s: w.s, d: w.d }, !ok ? 1 : hard ? 2 : 3, t, pace);
  const iv = ok ? M.nextIv(m, pace) : 1;
  return { ...w, ...m, iv, reps: ok ? (t ? w.reps + 1 : w.reps) : 0, lapses: w.lapses + (ok ? 0 : 1), last: today, due: D.add(today, iv) };
}

/** 지금 이 단어를 기억할 확률 */
export const recallNow = (e: EngData, w: EngWord, today: string) => M.recall(D.diff(w.last, today), w.s, e.pace);
/** 배운 단어 가운데 지금 (또는 days일 뒤에) 기억할 것으로 보이는 수 */
export const remembered = (e: EngData, today: string, days = 0) => Math.round(Object.values(e.words).reduce((s, w) => s + M.recall(D.diff(w.last, today) + days, w.s, e.pace), 0));

/** 오늘 복습할 단어 (밀린 순) */
export function dueWords(e: EngData, today: string): string[] {
  return Object.entries(e.words).filter(([id, w]) => w.due <= today && wordById(id)).sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : b[1].lapses - a[1].lapses)).map(([id]) => id);
}

/** 단어 세기: 1 막 배움, 2 익숙, 3 거의 외움, 4 외움 */
export function strength(w: EngWord): 1 | 2 | 3 | 4 {
  if (w.iv >= 21) return 4;
  if (w.iv >= 7) return 3;
  if (w.iv >= 3) return 2;
  return 1;
}

/** 복습 묶음: 때가 된 단어부터 최대 8개, 모자라면 약한 단어로 채운다 */
export function practiceWords(e: EngData, today: string, max = 8): string[] {
  const due = dueWords(e, today);
  if (due.length >= max) return due.slice(0, max);
  const weak = Object.entries(e.words).filter(([id]) => !due.includes(id) && wordById(id))
    .sort((a, b) => a[1].iv - b[1].iv || b[1].lapses - a[1].lapses).map(([id]) => id);
  return [...due, ...weak].slice(0, max);
}

export function buildPractice(e: EngData, today: string, caps: Caps, rng: Rng = Math.random): Ex[] {
  const ids = practiceWords(e, today);
  const again = e.miss.slice(-3).map((en) => sentenceOf(en)!).filter(Boolean);
  if (!ids.length && !again.length) return [];
  const ws = ids.map((id) => wordById(id)!);
  const out: Ex[] = ws.map((w, i) => {
    // 막 배운 단어는 알아보기, 익숙해질수록 직접 떠올려 쓰기
    const lv = strength(e.words[w.id]);
    if (caps.lv === 3) return i % 2 ? { k: 'type', w: w.id } : fillEx(w);
    if (caps.lv === 2) return lv === 1 ? (caps.listen && i % 3 === 1 ? choice('listen', w, rng) : fillEx(w)) : i % 3 === 0 ? fillEx(w) : { k: 'type', w: w.id };
    const k = lv === 1 ? (caps.listen && i % 2 ? 'listen' : 'mcKo') : lv === 2 ? (i % 2 ? 'mcEn' : 'type') : 'type';
    return k === 'type' ? { k: 'type', w: w.id } : choice(k, w, rng);
  });
  if (ws.length >= 4) out.splice(Math.min(4, out.length), 0, { k: 'pairs', ws: ws.slice(0, 4).map((w) => w.id), right: shuffle(ws.slice(0, 4).map((w) => w.id), rng) });
  // 그 단어가 나오는 문장 둘을 조립
  const units = [...new Set(ws.map((w) => w.unitId))];
  const sents: { s: Sentence; u: Unit }[] = [];
  for (const uid of units) {
    const u = unitById(uid);
    if (!u) continue; // 주제별 단어장에는 문장이 따로 없다
    for (const s of u.sentences) if (sentenceWords(s, u).some((id) => ids.includes(id))) sents.push({ s, u });
  }
  // 틀렸던 문장이 먼저, 모자라면 복습 단어가 나오는 문장으로
  const tail = [...again, ...shuffle(sents.filter((x) => !again.some((y) => y.s.en === x.s.en)), rng)].slice(0, Math.max(2, again.length)).map(({ s, u }) => sentEx(s, u, false, caps, rng));
  return [...shuffle(out, rng), ...tail];
}

// ---------- 실력 ----------
const SK_KEEP = 0.975;
/** 갈래별 최근 정답률 (0~100). 아직 몇 문제 안 풀었으면 null */
export const skillPct = (e: EngData, k: Skill) => { const v = e.sk[k]; return v && v[1] >= 5 ? Math.round((v[0] / v[1]) * 100) : null; };

// ---------- 오늘 코스 ----------
export const slotsFor = (e: EngData): Slot[] => SLOTS.filter((s) => s !== 'review' || Object.keys(e.words).length > 0 || e.miss.length > 0);
export const slotDone = (e: EngData, s: Slot, today: string) => e.course.d === today && e.course.k.includes(s);
export const nextSlot = (e: EngData, today: string): Slot | null => slotsFor(e).find((s) => !slotDone(e, s, today)) || null;
/** 칸을 채운다. 이번에 마지막 칸을 채웠으면 true */
export function tickCourse(e: EngData, s: Slot, today: string): boolean {
  if (e.course.d !== today) e.course = { d: today, k: [] };
  if (e.course.k.includes(s)) return false;
  // 첫날에는 복습할 것이 없어 세 칸이 전부다: 이번 레슨에서 배운 단어 때문에 칸이 늘지 않게
  if (s !== 'review' && !e.course.k.length && !Object.values(e.words).some((w) => w.first < today)) e.course.k.push('review');
  e.course.k.push(s);
  return SLOTS.every((x) => e.course.k.includes(x));
}

export type Pick = { kind: 'pattern' | 'mission' | 'story' | 'ear'; id: string; n: number; title: string };
const LV = ['A1', 'A2', 'B1', 'B2'];
/** 지금 배우는 단원의 난이도에서 시작해, 그 위가 끝나면 아래로 */
const fromLevel = <T extends { level: string }>(e: EngData, xs: T[]): T[] => {
  const at = LV.indexOf(unitById(e.from)?.level || 'A1');
  return [...xs.filter((x) => LV.indexOf(x.level) >= at), ...xs.filter((x) => LV.indexOf(x.level) < at)];
};
/** 말하기 칸: 패턴 두 판마다 상황 미션 하나 */
export function nextSpeak(e: EngData): Pick {
  const rounds = PATTERNS.reduce((s, p) => s + (e.done[lessonId(p.id, 0)] != null ? 1 : 0) + (e.done[lessonId(p.id, 1)] != null ? 1 : 0), 0);
  const ms = fromLevel(e, MISSIONS).find((m) => e.done[lessonId(m.id, 0)] == null);
  const played = MISSIONS.filter((m) => e.done[lessonId(m.id, 0)] != null).length;
  const p = fromLevel(e, PATTERNS).find((x) => patternNext(e, x.id) != null);
  if (ms && (!p || played < Math.floor(rounds / 2))) return { kind: 'mission', id: ms.id, n: 0, title: ms.title };
  if (p) return { kind: 'pattern', id: p.id, n: patternNext(e, p.id)!, title: p.en };
  // 다 했으면 가장 낮은 점수부터 다시
  const low = [...PATTERNS].sort((a, b) => e.done[lessonId(a.id, 1)] - e.done[lessonId(b.id, 1)])[0];
  return { kind: 'pattern', id: low.id, n: 1, title: low.en };
}
/** 듣기 칸: 이야기와 소리 구별을 번갈아 */
export function nextListen(e: EngData): Pick {
  const sn = STORIES.filter((s) => e.done[lessonId(s.id, 0)] != null).length, dn = SOUNDS.filter((s) => e.done[lessonId(s.id, 0)] != null).length;
  const st = STORIES.find((s) => e.done[lessonId(s.id, 0)] == null);
  const sd = SOUNDS.find((s) => e.done[lessonId(s.id, 0)] == null);
  if (st && (sn <= dn || !sd)) return { kind: 'story', id: st.id, n: 0, title: `${STORIES.indexOf(st) + 1}화 ${st.ko}` };
  const s = sd || [...SOUNDS].sort((a, b) => e.done[lessonId(a.id, 0)] - e.done[lessonId(b.id, 0)])[0];
  return { kind: 'ear', id: s.id, n: 0, title: s.title };
}

// ---------- 경험치, 연속 학습 ----------
export function lessonXp(accuracy: number): number {
  return LESSON_XP + (accuracy >= 100 ? PERFECT_XP : 0);
}

/** 연속 학습 일수: 오늘 했으면 오늘부터, 아직이면 어제부터 거꾸로 센다 */
export function streak(e: EngData, today: string): number {
  let d = (e.xp[today] || 0) > 0 ? today : D.add(today, -1);
  let n = 0;
  while ((e.xp[d] || 0) > 0) { n++; d = D.add(d, -1); }
  return n;
}

/** 최근 7일 경험치 (오래된 날부터) */
export function week(e: EngData, today: string): { d: string; xp: number }[] {
  return Array.from({ length: 7 }, (_, i) => { const d = D.add(today, i - 6); return { d, xp: e.xp[d] || 0 }; });
}

export function totalXp(e: EngData): number {
  return Object.values(e.xp).reduce((s, x) => s + x, 0);
}

/** 레슨을 마치면 기록한다. 바뀐 단어 결과는 wordOk(id → 한 번도 안 틀림) */
export function finishLesson(e: EngData, opts: {
  id: string | null; accuracy: number; sec: number; wordOk: Record<string, boolean>; sentOk?: Record<string, boolean>; today: string;
  /** 스스로 떠올려 쓴 단어. 주지 않으면 모두 그렇다고 본다 */ wrote?: string[]; skills?: { k: Skill; ok: boolean }[]; slot?: Slot; react?: number[];
}): number {
  const { id, accuracy, sec, wordOk, today } = opts;
  for (const { k, ok } of opts.skills || []) {
    const [a, n] = e.sk[k] || [0, 0];
    e.sk[k] = [Math.round((a * SK_KEEP + (ok ? 1 : 0)) * 1000) / 1000, Math.round((n * SK_KEEP + 1) * 1000) / 1000];
  }
  if (opts.react?.length) e.react = [...e.react, Math.round((opts.react.reduce((s, x) => s + x, 0) / opts.react.length) * 10)].filter((x) => x > 0).slice(-30);
  if (id) e.done[id] = Math.max(e.done[id] ?? 0, Math.round(accuracy));
  for (const [wid, ok] of Object.entries(wordOk)) {
    if (!wordById(wid)) continue;
    const w = e.words[wid];
    if (!w) { learnWord(e, wid, today, ok); continue; }
    const next = gradeWord(w, ok, today, e.pace, !!opts.wrote && !opts.wrote.includes(wid));
    e.pace = M.tunePace(e.pace, ok, D.diff(w.last, today), w.s);
    e.words[wid] = next;
  }
  for (const [en, ok] of Object.entries(opts.sentOk || {})) {
    e.miss = e.miss.filter((x) => x !== en);
    if (!ok && sentenceOf(en)) e.miss = [...e.miss, en].slice(-MISS_MAX);
  }
  const xp = lessonXp(accuracy) + (opts.slot && tickCourse(e, opts.slot, today) ? COURSE_XP : 0);
  e.xp[today] = (e.xp[today] || 0) + xp;
  e.sec[today] = Math.min(86400, (e.sec[today] || 0) + Math.max(0, Math.round(sec)));
  return xp;
}

/** 배운 단어 수와 외운(세기 4) 단어 수 */
export function wordCounts(e: EngData): { learned: number; mastered: number } {
  const ws = Object.values(e.words);
  return { learned: ws.length, mastered: ws.filter((w) => strength(w) === 4).length };
}
