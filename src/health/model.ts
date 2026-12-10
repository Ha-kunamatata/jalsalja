// 건강 모듈 데이터 모델
export interface Exercise {
  id: string;
  name: string;
  target: number;
  unit: string;
  days: number[]; // 0=일 … 6=토
  /** 요일을 바꾸기 전 일정: until 전날까지는 이 요일로 센다 (오래된 것부터) */
  pastDays?: { until: string; days: number[] }[];
  createdOn: string | null;
  archivedOn: string | null;
}

export interface ExerciseLog {
  done: boolean;
  value?: number;
}

export interface BodyMeasure {
  fat?: number | null; // 체지방률 %
  muscle?: number | null; // 골격근량 kg
  waist?: number | null; // 허리둘레 cm
}

export interface JournalEntry {
  mood?: number | null; // 1~5
  note?: string;
}

/** 근력 운동 한 세트 */
export interface LiftSet {
  id: string;
  move: string; // 종목 이름 (예: 벤치프레스)
  kg: number; // 0이면 맨몸
  reps: number; // 1~100
  rpe?: number; // 체감 강도 5~10 (0.5 단위)
  note?: string;
}

export const LIFT_LIMITS = { kg: 1000, reps: 100, move: 30, note: 100, setsPerDay: 200 };

/** 루틴 속 종목 하나: 목표 세트 수와 세트당 횟수 */
export interface RoutineItem {
  move: string;
  sets: number; // 1~10
  reps: number; // 1~100
}

/** 이름 붙인 운동 루틴 (예: 상체 A) */
export interface Routine {
  id: string;
  name: string;
  items: RoutineItem[];
}

export const ROUTINE_LIMITS = { name: 20, items: 12, sets: 10, routines: 20 };

/** 근육 부위 (주간 세트 수 집계용) */
export const MUSCLE_GROUPS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'glutes', 'calves', 'core'] as const;
export type MuscleGroup = typeof MUSCLE_GROUPS[number];
export const isMuscleGroup = (v: unknown): v is MuscleGroup => typeof v === 'string' && (MUSCLE_GROUPS as readonly string[]).includes(v);

/** 세트 사이 휴식 시간 범위 (초) */
export const REST_LIMITS = { min: 15, max: 600 };

/** 수면 상세: 잠든 시각, 일어난 시각('HH:MM'), 수면 질(1~5). 모두 선택 */
export interface SleepDetail {
  bed?: string;
  wake?: string;
  quality?: number;
}

/** 영양제나 약 하나. 지워도 지난 체크 기록은 남기려고 archivedOn만 찍는다 */
export interface Supplement {
  id: string;
  name: string;
  time?: string; // 먹는 때 (SUPP_TIMES 중 하나, 없으면 아무 때나)
  createdOn: string | null;
  archivedOn: string | null;
}
export const SUPP_TIMES = ['아침', '점심', '저녁', '자기 전'] as const;
export const SUPP_LIMITS = { name: 20, items: 30 };

/** 유산소 운동 종류 */
export const CARDIO_TYPES = ['걷기', '달리기', '자전거', '수영', '등산', '기타'] as const;
export type CardioType = typeof CARDIO_TYPES[number];
export const isCardioType = (v: unknown): v is CardioType => typeof v === 'string' && (CARDIO_TYPES as readonly string[]).includes(v);
export interface CardioEntry {
  id: string;
  type: CardioType;
  min: number; // 1~600분
  km?: number; // 0 초과 300 이하
}
export const CARDIO_LIMITS = { minMin: 1, maxMin: 600, maxKm: 300, perDay: 20 };

/** 컨디션 기록: 음주(잔), 카페인(잔), 불편한 부위 */
export const PAIN_TAGS = ['목', '어깨', '허리', '무릎', '손목', '두통', '기타'] as const;
export type PainTag = typeof PAIN_TAGS[number];
export interface DayCondition {
  alcohol?: number;
  caffeine?: number;
  pain?: PainTag[];
}
export const COND_LIMITS = { alcohol: 30, caffeine: 20 };

/** 식사: 그날 먹은 끼니와 단백질 g */
export const MEALS = ['아침', '점심', '저녁', '간식'] as const;
export type Meal = typeof MEALS[number];
export const isMeal = (v: unknown): v is Meal => typeof v === 'string' && (MEALS as readonly string[]).includes(v);
export interface DayMeals {
  meals?: Meal[];
  protein?: number; // 0~400g
}
/** 단백질 하루 기록 범위, 버튼 한 번 단위, 목표 범위 (g) */
export const MEAL_LIMITS = { protein: 400, step: 5, goalMin: 10, goalMax: 400 };

/** 안정시 심박(bpm)과 혈압(mmHg). 혈압은 수축기와 이완기를 함께 적는다 */
export interface DayVitals {
  hr?: number;
  sys?: number;
  dia?: number;
}
export const VITAL_LIMITS = { hrMin: 30, hrMax: 220, sysMin: 70, sysMax: 250, diaMin: 40, diaMax: 150 };

/** 건강검진 결과 한 번치 (날짜가 키). 모든 값은 선택 */
export const CHECKUP_KEYS = ['glucose', 'tchol', 'ldl', 'hdl', 'tg', 'ast', 'alt', 'hb'] as const;
export type CheckupKey = typeof CHECKUP_KEYS[number];
export type Checkup = Partial<Record<CheckupKey, number>>;
/** 저장할 수 있는 값의 범위와 자릿수 (입력 실수를 거르는 용도, 판정 기준은 checkups.ts) */
export const CHECKUP_LIMITS: Record<CheckupKey, { min: number; max: number; digits: number }> = {
  glucose: { min: 30, max: 600, digits: 0 }, // 공복혈당 mg/dL
  tchol: { min: 50, max: 600, digits: 0 }, // 총콜레스테롤 mg/dL
  ldl: { min: 10, max: 500, digits: 0 }, // LDL 콜레스테롤 mg/dL
  hdl: { min: 5, max: 200, digits: 0 }, // HDL 콜레스테롤 mg/dL
  tg: { min: 10, max: 3000, digits: 0 }, // 중성지방 mg/dL
  ast: { min: 1, max: 3000, digits: 0 }, // AST U/L
  alt: { min: 1, max: 3000, digits: 0 }, // ALT U/L
  hb: { min: 3, max: 25, digits: 1 }, // 헤모글로빈 g/dL
};

/** 병원 진료 기록 */
export const CLINIC_DEPTS = ['내과', '정형외과', '치과', '피부과', '안과', '이비인후과', '한의원', '기타'] as const;
export type ClinicDept = typeof CLINIC_DEPTS[number];
export const isClinicDept = (v: unknown): v is ClinicDept => typeof v === 'string' && (CLINIC_DEPTS as readonly string[]).includes(v);
export interface ClinicVisit {
  id: string;
  date: string;
  name: string; // 병원 이름
  dept: ClinicDept;
  memo?: string; // 증상이나 메모
  cost?: number; // 낸 돈 (원)
  next?: string; // 다음 방문일
}
export const CLINIC_LIMITS = { name: 30, memo: 200, cost: 10_000_000, items: 1000 };

export interface HealthProfile {
  height: number | null;
  startWeight: number | null;
  startDate: string | null;
  goalWeight: number | null;
  goalDate: string | null;
  waterGoal: number; // 하루 목표 잔 수 (1잔=250ml)
  sleepGoal: number; // 하루 목표 수면 시간
  milestoneStep: number; // 중간 목표 간격 kg
  proteinGoal: number | null; // 하루 단백질 목표 g (null이면 체중으로 계산)
}

export interface HealthData {
  version: 2;
  updatedAt: number;
  profile: HealthProfile;
  exercises: Exercise[];
  weights: Record<string, number>;
  logs: Record<string, Record<string, ExerciseLog>>;
  body: Record<string, BodyMeasure>;
  water: Record<string, number>;
  sleep: Record<string, number>; // 잠잔 시간 (시간, 0.5 단위)
  journal: Record<string, JournalEntry>;
  lifts: Record<string, LiftSet[]>; // 날짜별 근력 운동 세트 (기록 순서대로)
  routines: Routine[]; // 운동 루틴 (없던 예전 데이터는 빈 목록)
  moveGroups: Record<string, MuscleGroup>; // 종목 키(moveKey) → 사용자가 고른 부위
  liftRest: Record<string, number>; // 종목 키 → 사용자가 맞춘 휴식 시간(초)
  sleepDetail: Record<string, SleepDetail>; // 날짜별 잠든 시각, 일어난 시각, 수면 질
  supplements: Supplement[]; // 영양제와 약 목록
  suppLog: Record<string, string[]>; // 날짜 → 그날 챙긴 항목 id
  cardio: Record<string, CardioEntry[]>; // 날짜별 유산소 기록
  condition: Record<string, DayCondition>; // 날짜별 음주, 카페인, 불편한 부위
  meals: Record<string, DayMeals>; // 날짜별 끼니와 단백질
  vitals: Record<string, DayVitals>; // 날짜별 안정시 심박과 혈압
  checkups: Record<string, Checkup>; // 검진 날짜별 건강검진 결과
  visits: ClinicVisit[]; // 병원 진료 기록
  prefs: { onboardingDismissed: boolean; seenBadges: string[] };
}

export function emptyHealth(): HealthData {
  return {
    version: 2,
    updatedAt: 0,
    profile: {
      height: null, startWeight: null, startDate: null, goalWeight: null, goalDate: null,
      waterGoal: 8, sleepGoal: 7, milestoneStep: 2, proteinGoal: null,
    },
    exercises: [],
    weights: {},
    logs: {},
    body: {},
    water: {},
    sleep: {},
    journal: {},
    lifts: {},
    routines: [],
    moveGroups: {},
    liftRest: {},
    sleepDetail: {},
    supplements: [],
    suppLog: {},
    cardio: {},
    condition: {},
    meals: {},
    vitals: {},
    checkups: {},
    visits: [],
    prefs: { onboardingDismissed: false, seenBadges: [] },
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 종목 이름 정리: 앞뒤 공백 제거, 연속 공백 하나로, 길이 제한 */
export const cleanMove = (s: unknown): string => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, LIFT_LIMITS.move);

/** 세트 하나를 검증하고 범위를 맞춘다. 쓸 수 없으면 null */
export function normalizeLiftSet(raw: unknown): LiftSet | null {
  if (!isObj(raw)) return null;
  const move = cleanMove(raw.move);
  const kg = Number(raw.kg);
  const reps = Math.round(Number(raw.reps));
  if (!move || !Number.isFinite(kg) || !Number.isFinite(reps)) return null;
  if (kg < 0 || kg > LIFT_LIMITS.kg || reps < 1 || reps > LIFT_LIMITS.reps) return null;
  const set: LiftSet = {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 40) : uid(),
    move,
    kg: Math.round(kg * 100) / 100,
    reps,
  };
  const rpe = Number(raw.rpe);
  if (raw.rpe != null && Number.isFinite(rpe) && rpe >= 5 && rpe <= 10) set.rpe = Math.round(rpe * 2) / 2;
  if (typeof raw.note === 'string' && raw.note.trim()) set.note = raw.note.trim().slice(0, LIFT_LIMITS.note);
  return set;
}

function normalizeLifts(raw: unknown): HealthData['lifts'] {
  const out: HealthData['lifts'] = {};
  if (!isObj(raw)) return out;
  for (const [date, list] of Object.entries(raw)) {
    if (!DATE_RE.test(date) || !Array.isArray(list)) continue;
    const sets = list.slice(0, LIFT_LIMITS.setsPerDay).map(normalizeLiftSet).filter((x): x is LiftSet => !!x);
    if (sets.length) out[date] = sets;
  }
  return out;
}

/** 종목 비교용 키: 공백과 대소문자 차이를 무시 (lifts.moveKey와 같다) */
const keyOf = (s: string): string => s.replace(/\s+/g, '').toLowerCase();

/** 루틴 하나를 검증. 이름이 없거나 쓸 종목이 하나도 없으면 null */
export function normalizeRoutine(raw: unknown): Routine | null {
  if (!isObj(raw)) return null;
  const name = String(raw.name ?? '').replace(/\s+/g, ' ').trim().slice(0, ROUTINE_LIMITS.name);
  if (!name) return null;
  const items: RoutineItem[] = [];
  for (const it of Array.isArray(raw.items) ? raw.items : []) {
    if (!isObj(it)) continue;
    const move = cleanMove(it.move);
    const sets = Math.round(Number(it.sets));
    const reps = Math.round(Number(it.reps));
    if (!move || !Number.isFinite(sets) || !Number.isFinite(reps)) continue;
    items.push({
      move,
      sets: Math.max(1, Math.min(ROUTINE_LIMITS.sets, sets)),
      reps: Math.max(1, Math.min(LIFT_LIMITS.reps, reps)),
    });
    if (items.length >= ROUTINE_LIMITS.items) break;
  }
  if (!items.length) return null;
  return { id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 40) : uid(), name, items };
}

function normalizeRoutines(raw: unknown): Routine[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Routine[] = [];
  for (const r of raw) {
    const n = normalizeRoutine(r);
    if (!n) continue;
    if (seen.has(n.id)) n.id = uid();
    seen.add(n.id);
    out.push(n);
    if (out.length >= ROUTINE_LIMITS.routines) break;
  }
  return out;
}

function normalizeMoveGroups(raw: unknown): Record<string, MuscleGroup> {
  const out: Record<string, MuscleGroup> = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const key = keyOf(k).slice(0, LIFT_LIMITS.move);
    if (key && isMuscleGroup(v)) out[key] = v;
  }
  return out;
}

function normalizeLiftRest(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const key = keyOf(k).slice(0, LIFT_LIMITS.move);
    const n = Math.round(Number(v));
    if (key && Number.isFinite(n) && n >= REST_LIMITS.min && n <= REST_LIMITS.max) out[key] = n;
  }
  return out;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
/** 'H:MM', 'HH:MM'을 'HH:MM'으로. 아니면 null */
export function cleanTime(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const t = `${m[1].padStart(2, '0')}:${m[2]}`;
  return TIME_RE.test(t) ? t : null;
}

/** 수면 상세 하루치. 남길 게 없으면 null */
export function normalizeSleepDetail(raw: unknown): SleepDetail | null {
  if (!isObj(raw)) return null;
  const out: SleepDetail = {};
  const bed = cleanTime(raw.bed), wake = cleanTime(raw.wake);
  if (bed) out.bed = bed;
  if (wake) out.wake = wake;
  const q = Number(raw.quality);
  if (raw.quality != null && Number.isInteger(q) && q >= 1 && q <= 5) out.quality = q;
  return Object.keys(out).length ? out : null;
}

function normalizeByDate<T>(raw: unknown, one: (v: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObj(raw)) return out;
  for (const [date, v] of Object.entries(raw)) {
    if (!DATE_RE.test(date)) continue;
    const n = one(v);
    if (n != null) out[date] = n;
  }
  return out;
}

const cleanName = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const dateOrNull = (v: unknown) => (typeof v === 'string' && DATE_RE.test(v) ? v : null);

function normalizeSupplements(raw: unknown): Supplement[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Supplement[] = [];
  for (const r of raw) {
    if (!isObj(r)) continue;
    const name = cleanName(r.name, SUPP_LIMITS.name);
    if (!name) continue;
    let id = typeof r.id === 'string' && r.id ? r.id.slice(0, 40) : uid();
    if (seen.has(id)) id = uid();
    seen.add(id);
    const s: Supplement = { id, name, createdOn: dateOrNull(r.createdOn), archivedOn: dateOrNull(r.archivedOn) };
    if (typeof r.time === 'string' && (SUPP_TIMES as readonly string[]).includes(r.time)) s.time = r.time;
    out.push(s);
    if (out.length >= 200) break; // 지운 항목까지 넉넉히
  }
  return out;
}

function normalizeSuppLog(raw: unknown): Record<string, string[]> {
  return normalizeByDate(raw, (v) => {
    if (!Array.isArray(v)) return null;
    const ids = [...new Set(v.filter((x): x is string => typeof x === 'string' && !!x).map((x) => x.slice(0, 40)))];
    return ids.length ? ids : null;
  });
}

/** 유산소 기록 하나. 범위를 벗어나면 null */
export function normalizeCardioEntry(raw: unknown): CardioEntry | null {
  if (!isObj(raw) || !isCardioType(raw.type)) return null;
  const min = Math.round(Number(raw.min));
  if (!Number.isFinite(min) || min < CARDIO_LIMITS.minMin || min > CARDIO_LIMITS.maxMin) return null;
  const e: CardioEntry = { id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 40) : uid(), type: raw.type, min };
  const km = Number(raw.km);
  if (raw.km != null && Number.isFinite(km) && km > 0 && km <= CARDIO_LIMITS.maxKm) e.km = Math.round(km * 100) / 100;
  return e;
}

function normalizeCondition(raw: unknown): DayCondition | null {
  if (!isObj(raw)) return null;
  const out: DayCondition = {};
  for (const k of ['alcohol', 'caffeine'] as const) {
    const n = Number(raw[k]);
    if (raw[k] != null && Number.isFinite(n) && n >= 0) out[k] = Math.min(COND_LIMITS[k], Math.round(n));
  }
  if (Array.isArray(raw.pain)) {
    const pain = PAIN_TAGS.filter((t) => (raw.pain as unknown[]).includes(t));
    if (pain.length) out.pain = pain;
  }
  return Object.keys(out).length ? out : null;
}

/** 끼니와 단백질 하루치. 남길 게 없으면 null */
export function normalizeMeals(raw: unknown): DayMeals | null {
  if (!isObj(raw)) return null;
  const out: DayMeals = {};
  if (Array.isArray(raw.meals)) {
    const meals = MEALS.filter((m) => (raw.meals as unknown[]).includes(m));
    if (meals.length) out.meals = meals;
  }
  const p = Number(raw.protein);
  if (raw.protein != null && Number.isFinite(p) && p >= 0) out.protein = Math.min(MEAL_LIMITS.protein, Math.round(p));
  return Object.keys(out).length ? out : null;
}

const inRange = (v: unknown, min: number, max: number): number | null => {
  const n = Math.round(Number(v));
  return v != null && v !== '' && Number.isFinite(n) && n >= min && n <= max ? n : null;
};

/** 심박과 혈압 하루치. 혈압은 수축기가 이완기보다 높은 짝일 때만 남긴다. 남길 게 없으면 null */
export function normalizeVitals(raw: unknown): DayVitals | null {
  if (!isObj(raw)) return null;
  const L = VITAL_LIMITS;
  const out: DayVitals = {};
  const hr = inRange(raw.hr, L.hrMin, L.hrMax);
  if (hr != null) out.hr = hr;
  const sys = inRange(raw.sys, L.sysMin, L.sysMax), dia = inRange(raw.dia, L.diaMin, L.diaMax);
  if (sys != null && dia != null && sys > dia) { out.sys = sys; out.dia = dia; }
  return Object.keys(out).length ? out : null;
}

/** 건강검진 한 번치. 범위를 벗어난 값은 버리고, 남길 게 없으면 null */
export function normalizeCheckup(raw: unknown): Checkup | null {
  if (!isObj(raw)) return null;
  const out: Checkup = {};
  for (const k of CHECKUP_KEYS) {
    const v = raw[k];
    if (v == null || v === '') continue;
    const L = CHECKUP_LIMITS[k];
    const f = 10 ** L.digits;
    const n = Math.round(Number(v) * f) / f;
    if (Number.isFinite(n) && n >= L.min && n <= L.max) out[k] = n;
  }
  return Object.keys(out).length ? out : null;
}

/** 진료 기록 하나. 날짜, 병원 이름, 진료과가 없으면 null */
export function normalizeVisit(raw: unknown): ClinicVisit | null {
  if (!isObj(raw)) return null;
  const date = dateOrNull(raw.date);
  const name = cleanName(raw.name, CLINIC_LIMITS.name);
  if (!date || !name || !isClinicDept(raw.dept)) return null;
  const v: ClinicVisit = { id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 40) : uid(), date, name, dept: raw.dept };
  if (typeof raw.memo === 'string' && raw.memo.trim()) v.memo = raw.memo.trim().slice(0, CLINIC_LIMITS.memo);
  const cost = Math.round(Number(raw.cost));
  if (raw.cost != null && raw.cost !== '' && Number.isFinite(cost) && cost >= 0 && cost <= CLINIC_LIMITS.cost) v.cost = cost;
  const next = dateOrNull(raw.next);
  if (next && next > date) v.next = next;
  return v;
}

function normalizeVisits(raw: unknown): ClinicVisit[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ClinicVisit[] = [];
  for (const r of raw) {
    const v = normalizeVisit(r);
    if (!v) continue;
    if (seen.has(v.id)) v.id = uid();
    seen.add(v.id);
    out.push(v);
    if (out.length >= CLINIC_LIMITS.items) break;
  }
  return out;
}

/** 단백질 목표: 비었거나 범위를 벗어나면 null (체중으로 계산) */
function cleanProteinGoal(v: unknown): number | null {
  return inRange(v, MEAL_LIMITS.goalMin, MEAL_LIMITS.goalMax);
}

/** 저장/클라우드/백업 데이터를 현재 형식으로 맞춤 (체중 관리 v1 백업도 허용) */
export function normalizeHealth(raw: unknown): HealthData {
  const base = emptyHealth();
  if (!isObj(raw)) return base;
  const r = raw as Partial<HealthData> & Record<string, unknown>;
  const weights: Record<string, number> = {};
  if (isObj(r.weights)) {
    for (const [k, v] of Object.entries(r.weights)) {
      const n = Number(v);
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(n)) weights[k] = n;
    }
  }
  const exercises = Array.isArray(r.exercises)
    ? r.exercises.filter((e) => isObj(e) && typeof e.id === 'string' && typeof e.name === 'string').map((e) => ({
      id: e.id,
      name: e.name,
      target: Number(e.target) || 1,
      unit: typeof e.unit === 'string' ? e.unit : '회',
      days: Array.isArray(e.days) ? e.days.map(Number).filter((d) => d >= 0 && d <= 6) : [0, 1, 2, 3, 4, 5, 6],
      ...((() => {
        const pd = Array.isArray(e.pastDays) ? (e.pastDays as unknown[]).filter((x): x is { until: string; days: unknown[] } => isObj(x) && typeof x.until === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.until) && Array.isArray(x.days))
          .map((x) => ({ until: x.until, days: x.days.map(Number).filter((d) => d >= 0 && d <= 6) })).sort((a, b) => (a.until < b.until ? -1 : 1)).slice(-20) : [];
        return pd.length ? { pastDays: pd } : {};
      })()),
      createdOn: e.createdOn ?? null,
      archivedOn: e.archivedOn ?? null,
    }))
    : [];
  return {
    ...base,
    updatedAt: Number(r.updatedAt) || 0,
    profile: (() => {
      const p = { ...base.profile, ...(isObj(r.profile) ? r.profile : {}) };
      p.proteinGoal = cleanProteinGoal(p.proteinGoal);
      return p;
    })(),
    exercises,
    weights,
    logs: isObj(r.logs) ? (r.logs as HealthData['logs']) : {},
    body: isObj(r.body) ? (r.body as HealthData['body']) : {},
    water: isObj(r.water) ? (r.water as HealthData['water']) : {},
    sleep: isObj(r.sleep)
      ? Object.fromEntries(Object.entries(r.sleep).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 24).map(([k, v]) => [k, Number(v)]))
      : {},
    journal: isObj(r.journal) ? (r.journal as HealthData['journal']) : {},
    lifts: normalizeLifts(r.lifts),
    routines: normalizeRoutines(r.routines),
    moveGroups: normalizeMoveGroups(r.moveGroups),
    liftRest: normalizeLiftRest(r.liftRest),
    sleepDetail: normalizeByDate(r.sleepDetail, normalizeSleepDetail),
    supplements: normalizeSupplements(r.supplements),
    suppLog: normalizeSuppLog(r.suppLog),
    cardio: normalizeByDate(r.cardio, (v) => {
      if (!Array.isArray(v)) return null;
      const list = v.slice(0, CARDIO_LIMITS.perDay).map(normalizeCardioEntry).filter((x): x is CardioEntry => !!x);
      return list.length ? list : null;
    }),
    condition: normalizeByDate(r.condition, normalizeCondition),
    meals: normalizeByDate(r.meals, normalizeMeals),
    vitals: normalizeByDate(r.vitals, normalizeVitals),
    checkups: normalizeByDate(r.checkups, normalizeCheckup),
    visits: normalizeVisits(r.visits),
    prefs: {
      ...base.prefs,
      ...(isObj(r.prefs) ? r.prefs : {}),
      seenBadges: isObj(r.prefs) && Array.isArray(r.prefs.seenBadges) ? (r.prefs.seenBadges as string[]) : [],
    },
  };
}

export function hasContent(d: HealthData): boolean {
  return Object.keys(d.weights).length > 0 || d.exercises.length > 0 || Object.keys(d.water).length > 0 || Object.keys(d.sleep || {}).length > 0
    || Object.keys(d.journal).length > 0 || Object.keys(d.lifts || {}).length > 0 || (d.routines || []).length > 0 || d.profile.goalWeight != null
    || Object.keys(d.sleepDetail || {}).length > 0 || (d.supplements || []).length > 0 || Object.keys(d.cardio || {}).length > 0
    || Object.keys(d.condition || {}).length > 0 || Object.keys(d.meals || {}).length > 0 || Object.keys(d.vitals || {}).length > 0
    || Object.keys(d.checkups || {}).length > 0 || (d.visits || []).length > 0;
}

export const uid = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
