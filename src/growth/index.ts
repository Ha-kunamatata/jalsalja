// ════════════════════════════════════════════════════════
// growth/index.ts — 잘살자 '성장' 공간 (지덕체의 지: 공부, 자격증, 독서)
//  데이터는 계정별 Firestore 문서(users/{uid}/data/growth)와 실시간 동기화
// ════════════════════════════════════════════════════════
import { applyTwoCol } from '../twoCol';
import './growth.css';
import * as D from '../health/date';
import * as A from './analytics';
import * as V from './view';
import * as S from './scores';
import * as C from './cards';
import * as T from './timer';
import * as CR from './courses';
import * as Q from './quotes';
import * as SY from './syllabus';
import * as DS from './distractions';
import * as PT from './parts';
import * as EN from './english';
import './english/english.css';
import { emptyGrowth, normalizeGrowth, hasContent, focusOf, distractionsOf, uid as newId, CAUSES, CHAPTER_MAX, DISTRACTIONS, PARTS_MAX, ROUNDS_MAX, type Book, type Cause, type Course, type Distraction, type Grade, type GrowthData } from './model';
import { createDocStore } from '../docStore';
import { registerSpace, setSpace } from '../space';
import { getHealth } from '../health/store';
import { state as moneyState } from '../state';
import { confirmDialog, promptDialog, toast as shellToast, escapeHtml as esc } from '../utils';
import { isDemo } from '../demo/mode';

const store = createDocStore<GrowthData>({
  name: 'growth',
  localKey: (uid) => `jalsalja_growth_${uid || 'local'}`,
  empty: emptyGrowth,
  normalize: normalizeGrowth,
  hasContent,
  event: 'growth:sync',
});
const g = () => store.get();
/** 다른 화면(월간 결산 등)에서 읽기만 할 때 */
export const getGrowth = (): GrowthData => store.get();
/** 백업 불러오기용: 성장 기록 전체를 바꾼다 (모양은 normalizeGrowth로 맞춘다) */
export const replaceGrowth = (raw: unknown) => { store.replace(normalizeGrowth(raw)); if (isOpen()) render(); };
/** 첫 실행 안내가 클라우드 첫 동기화를 기다릴 때 */
export const getGrowthSyncState = () => store.syncState();
/** 첫 실행 안내에서: 하루 목표 공부 시간(분)을 정한다 */
export function setDailyStudyGoal(min: number) {
  g().profile.dailyMin = Math.max(5, Math.min(1440, Math.round(min)));
  commit();
}

/** 받침에 맞춰 '이름'을/를 */
function q(w: string, a = '을', b = '를') {
  const c = w.trim().slice(-1).charCodeAt(0);
  const has = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 !== 0 : /[0-9lmnrLMNR]$/.test(w.trim());
  return `'${w}'${has ? a : b}`;
}

const ui: V.UIState = {
  tab: 'today',
  month: D.today().slice(0, 7),
  selDay: null,
  range: 30,
  subject: null,
  goalForm: false,
  editingGoal: null,
  bookForm: false,
  editingBook: null,
  editingSession: null,
  bookFilter: 'reading',
  addSubject: false,
  recordLimit: 14,
  recView: 'study',
  cardQuery: '',
  cardSubject: '',
  cardFormSubject: null,
  scoresOpen: null,
  editingScore: null,
  review: null,
  editingCard: null,
  cardAdd: 'one',
  bulkText: '',
  focus: false,
  cardLimit: 80,
  courseForm: false,
  editingCourse: null,
  askFocus: null,
  causeByLapses: false,
};
const causeOf = (v: string): Cause | null => (CAUSES.includes(v as Cause) ? (v as Cause) : null);
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
/** 타이머 과목을 최근 과목으로 한 번만 맞춘다 (사용자가 고른 뒤에는 건드리지 않는다) */
let subjectInit = false;

let loggedIn = false;
let uidNow: string | null = null;
const $ = (id: string) => document.getElementById(id);
const isOpen = () => document.body.classList.contains('space-growth');

// ---------- 타이머 (기기에 저장: 앱을 꺼도 계속 잰다) ----------
const timerKey = () => `jalsalja_growth_timer_${uidNow || 'local'}`;
function getTimer(): V.Timer | null {
  try { return T.parseTimer(localStorage.getItem(timerKey())); } catch { return null; }
}
function setTimer(t: V.Timer | null) {
  try {
    if (t) localStorage.setItem(timerKey(), JSON.stringify(t));
    else localStorage.removeItem(timerKey());
  } catch { /* 저장 불가 */ }
  paintRunPill();
}
let tick: ReturnType<typeof setInterval> | null = null;
/** 시계 숫자만 바꾼다. 집중 화면이면 하루 목표 진행도 함께 */
function paintClock() {
  const el = $('gr-clock');
  const cur = getTimer();
  if (!el || !cur) return;
  const ms = V.timerMs(cur);
  el.textContent = V.clockText(ms);
  const goalEl = $('gr-focus-goal');
  if (goalEl) {
    const t = D.today();
    const goal = g().profile.dailyMin;
    const p = T.focusProgress(A.minutesOn(g(), t), cur.date === t ? ms : 0, goal);
    const txt = V.focusGoalText(p, goal);
    if (goalEl.textContent !== txt) goalEl.textContent = txt;
    const m = $('gr-focus-meter');
    if (m) m.style.width = `${p.ratio * 100}%`;
  }
}

// ---------- 화면 켜 두기 (집중 화면, 복습 중) ----------
type WakeLock = { release: () => Promise<void> };
let wake: WakeLock | null = null;
let wakeWanted = false;
async function keepAwake(on: boolean) {
  wakeWanted = on;
  const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLock> } };
  if (on && !wake && nav.wakeLock && document.visibilityState === 'visible') {
    try {
      const w = await nav.wakeLock.request('screen');
      if (wakeWanted) wake = w; else void w.release();
    } catch { /* 지원하지 않거나 거절 */ }
  } else if (!on && wake) {
    const w = wake;
    wake = null;
    try { await w.release(); } catch { /* 이미 풀림 */ }
  }
}
// ---------- 공부 중 알약 (다른 화면에서도 타이머가 도는 걸 보이게) ----------
let pillTick: ReturnType<typeof setInterval> | null = null;
export function paintRunPill() {
  const t = loggedIn ? getTimer() : null;
  const here = isOpen() && ui.tab === 'today';
  let el = document.getElementById('gr-run-pill') as HTMLButtonElement | null;
  if (!t || here) {
    el?.remove();
    if (pillTick) { clearInterval(pillTick); pillTick = null; }
    return;
  }
  if (!el) {
    el = document.createElement('button');
    el.type = 'button';
    el.id = 'gr-run-pill';
    el.className = 'gr-run-pill';
    el.addEventListener('click', () => openStudyTimer());
    document.body.appendChild(el);
  }
  const subj = t.subjectId ? g().subjects.find((s) => s.id === t.subjectId)?.name : '';
  const min = Math.floor(V.timerMs(t) / 60000);
  const label = t.startedAt ? '공부 중' : '멈춤';
  el.classList.toggle('paused', !t.startedAt);
  el.innerHTML = `<i aria-hidden="true"></i><b>${label} ${esc(A.fmtMin(min))}</b>${subj ? `<span>${esc(subj)}</span>` : ''}`;
  el.setAttribute('aria-label', `${label} ${A.fmtMin(min)}${subj ? `, ${subj}` : ''}. 눌러서 타이머로 가기`);
  if (!pillTick) pillTick = setInterval(paintRunPill, 30_000);
}

function syncTick() {
  const t = getTimer();
  const need = !!t?.startedAt && isOpen() && ui.tab === 'today' && document.visibilityState === 'visible';
  if (need && !tick) {
    tick = setInterval(paintClock, 1000);
  } else if (!need && tick) {
    clearInterval(tick);
    tick = null;
  }
}

// ---------- toast ----------
/** 앱 공통 알림으로 띄운다. 되돌리기가 있으면 '실행 취소' 버튼을 단다 */
function toast(msg: string, opts: { undo?: () => void; tone?: 'good' } = {}) {
  shellToast(msg, { action: opts.undo ? { label: '실행 취소', run: opts.undo } : undefined, tone: opts.tone });
}

function vibrate(p: number | number[] = 10) {
  try { navigator.vibrate?.(p); } catch { /* 미지원 */ }
}

// ---------- commit ----------
function commit(msg?: string, opts?: { undo?: () => void; tone?: 'good' }) {
  void import('../spaceNotesView').then((m) => m.scheduleSpaceNotes()).catch(() => {});
  if (!store.commit()) toast('기기 저장 공간이 부족해요.');
  else if (msg) toast(msg, opts);
  render();
}

function undoable(mutate: () => void, msg: string) {
  const snap = JSON.stringify(g());
  mutate();
  commit(msg, {
    undo: () => {
      store.replace(normalizeGrowth(JSON.parse(snap)));
      render();
      toast('되돌렸어요');
    },
  });
}

/** 공부를 더했을 때 오늘 목표를 처음 넘으면 축하 */
function addSession(date: string, minutes: number, subjectId: string | null, at: string | null, note?: string, focus?: number | null, distractions: Distraction[] = []): string {
  const data = g();
  const goal = data.profile.dailyMin;
  const before = A.minutesOn(data, date);
  const s = { id: newId(), subjectId, minutes, at, ...(note ? { note } : {}), ...(focus != null ? { focus } : {}), ...(distractions.length ? { distractions } : {}) };
  (data.sessions[date] ||= []).push(s);
  const after = before + minutes;
  const today = date === D.today();
  vibrate(today && before < goal && after >= goal ? [20, 40, 20] : 10);
  commit(today && before < goal && after >= goal ? `오늘 목표 ${A.fmtMin(goal)} 달성!` : `${A.fmtMin(minutes)} 기록했어요`, {
    tone: today && before < goal && after >= goal ? 'good' : undefined,
    undo: () => {
      const list = g().sessions[date] || [];
      g().sessions[date] = list.filter((x) => x.id !== s.id);
      if (!g().sessions[date].length) delete g().sessions[date];
      commit('되돌렸어요');
    },
  });
  return s.id;
}

/** 타이머로 적은 공부: 집중도를 묻는 칸을 띄운다 */
function askFocus(list: { date: string; id: string }[]) {
  ui.askFocus = list;
  render();
}

/**
 * 한 줄 기록: 공부 시간 여러 개를 한 번에 넣는다 (알림은 부르는 쪽이 한 번에 띄운다).
 * 되돌리기 함수를 돌려준다. 로그인 전이면 null
 */
export function addStudySessions(list: { date: string; minutes: number; subjectId: string | null; note?: string }[]): (() => void) | null {
  if (!loggedIn) return null;
  const data = g();
  const added: { date: string; id: string }[] = [];
  for (const it of list) {
    const minutes = Math.round(it.minutes);
    if (!(minutes > 0) || minutes > 1440) continue;
    const subjectId = it.subjectId && data.subjects.some((s) => s.id === it.subjectId) ? it.subjectId : null;
    const note = (it.note || '').trim().slice(0, 60);
    const s = { id: newId(), subjectId, minutes, at: null, ...(note ? { note } : {}) };
    (data.sessions[it.date] ||= []).push(s);
    added.push({ date: it.date, id: s.id });
  }
  if (!added.length) return () => undefined;
  commit();
  return () => {
    const d = g();
    for (const a of added) {
      const left = (d.sessions[a.date] || []).filter((x) => x.id !== a.id);
      if (left.length) d.sessions[a.date] = left; else delete d.sessions[a.date];
    }
    commit();
  };
}

/** 한 줄 기록이 과목을 맞출 때 읽는다 (보관한 과목 제외) */
export function activeSubjects(): { id: string; name: string }[] {
  return g().subjects.filter((s) => !s.archivedOn).map((s) => ({ id: s.id, name: s.name }));
}

// ---------- render ----------
function syncText() {
  if (isDemo()) return '둘러보기 기록이에요. 둘러보기를 끝내면 지워져요.';
  const s = store.syncState();
  const base = '성장 기록은 구글 계정에 저장돼 휴대폰과 PC에서 함께 쓸 수 있어요. 가계 공유 중이어도 나만 볼 수 있어요.';
  if (s === 'syncing') return `동기화 중이에요. ${base}`;
  if (s === 'error') return `동기화하지 못했어요. 인터넷에 연결되면 다시 시도해요. ${base}`;
  if (s === 'synced') return `동기화됐어요. ${base}`;
  return base;
}

/** 영어 레슨이 저장, 다시 그리기를 부탁하는 통로 */
const engCtx: EN.Ctx = {
  data: () => g().english,
  save: (msg) => commit(msg),
  render: () => render(),
  vibrate: (p) => vibrate(p),
  toast: (msg) => toast(msg),
  // 하루 영어 공부는 공부 기록 한 줄로 모은다 ('영어' 과목이 있으면 그 과목으로)
  logStudy: (sec) => {
    const min = Math.round(sec / 60);
    if (min < 1) return;
    const data = g(), day = D.today(), id = `eng-${day}`;
    const list = (data.sessions[day] ||= []);
    const cur = list.find((x) => x.id === id);
    if (cur) cur.minutes = min;
    else list.push({ id, subjectId: data.subjects.find((x) => !x.archivedOn && x.name.includes('영어'))?.id ?? null, minutes: min, at: nowClock(), note: '영어 레슨' });
  },
};

function links(data: GrowthData) {
  try { return A.growthLinks(data, getHealth(), moneyState.ledgerData || {}, D.today()); } catch { return []; }
}

function render() {
  renderHomeWidget();
  paintRunPill();
  const root = $('growth-root');
  if (!root || !isOpen()) { EN.quiet(); void keepAwake(false); syncTick(); return; }
  const data = g();
  // 지운 과목(모두 지우기, 백업 불러오기, 다른 기기 동기화)을 계속 가리키지 않게
  if (ui.subject && !data.subjects.some((s) => s.id === ui.subject && !s.archivedOn)) { ui.subject = null; subjectInit = false; }
  if (!subjectInit && hasContent(data)) {
    subjectInit = true;
    if (!ui.subject) ui.subject = T.lastSubject(data);
  }
  const timer = getTimer();
  if (ui.focus && !timer) ui.focus = false;
  const focused = !!ui.review || ui.focus || EN.active();
  document.body.classList.toggle('gr-focus', focused);
  void keepAwake(ui.focus && !!timer?.startedAt);
  // 다시 그려도 펼쳐 둔 자세히 보기는 그대로
  const open = new Set([...root.querySelectorAll<HTMLDetailsElement>('details[data-k][open]')].map((d) => d.dataset.k));
  const r = ui.review;
  root.classList.remove('two-col', 'enter'); // 집중, 복습 화면은 한 단. 나타나는 움직임은 탭을 옮길 때만 (setTab)
  if (EN.active()) {
    root.innerHTML = EN.lessonHtml();
    EN.afterRender(engCtx);
    syncTick();
    return;
  }
  if (ui.focus && timer && !r) {
    root.innerHTML = V.viewFocus(data, timer, D.today());
    syncTick();
    return;
  }
  if (r) {
    // 다른 기기에서 지운 카드는 건너뛴다
    while (r.i < r.ids.length && !data.cards.some((c) => c.id === r.ids[r.i])) r.i++;
    root.innerHTML = V.viewReview(data, r, D.today());
    syncTick();
    return;
  }
  const views: Record<V.Tab, () => string> = {
    today: () => V.viewToday(data, ui, timer),
    english: () => EN.homeHtml(data.english),
    records: () => V.viewRecords(data, ui),
    stats: () => V.viewStats(data, ui, links(data)),
    goals: () => V.viewGoals(data, ui, syncText()),
    books: () => V.viewBooks(data, ui),
  };
  root.innerHTML = views[ui.tab]();
  applyTwoCol(root, `growth:${ui.tab}`);
  if (open.size) root.querySelectorAll<HTMLDetailsElement>('details[data-k]').forEach((d) => { if (open.has(d.dataset.k)) d.open = true; });
  // 과목 칩 줄은 옆으로 넘기는 한 줄이라, 다시 그린 뒤에도 고른 과목이 보이게 한다
  const row = root.querySelector<HTMLElement>('.gr-subj-chips');
  const onChip = row?.querySelector<HTMLElement>('.gr-chip.on');
  if (row && onChip && onChip.offsetLeft + onChip.offsetWidth > row.clientWidth) row.scrollLeft = onChip.offsetLeft - 48;
  document.querySelectorAll<HTMLElement>('#growth-nav [data-gtab]').forEach((b) => {
    const on = b.dataset.gtab === ui.tab;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  syncTick();
}

/** 잘살자 홈(hubPage.ts)에 성장 기록이 바뀌었다고 알린다 */
function renderHomeWidget() {
  document.dispatchEvent(new Event('dash:refresh'));
}

/** 잘살자 홈에서: 성장 공간의 한 탭으로, 또는 오늘 복습을 바로 시작 */
export function openGrowth(tab: V.Tab | 'review') {
  if (!loggedIn) return;
  setSpace('growth');
  if (tab !== 'review') { setTab(tab); return; }
  setTab('today');
  const ids = C.reviewQueue(g(), D.today()).map((c) => c.id);
  if (!ids.length) return;
  ui.review = { ids, i: 0, shown: false, counts: { again: 0, hard: 0, good: 0 }, graded: [] };
  render();
}

/** 허브의 + 기록: 오늘 탭의 공부 타이머로 (과목을 고르고 시작하거나, 재는 중이면 그 타이머) */
export function openStudyTimer() {
  if (!loggedIn) return;
  openGrowth('today');
  requestAnimationFrame(() => {
    const card = document.querySelector<HTMLElement>('#growth-root .gr-timer');
    if (!card) return;
    card.scrollIntoView({ block: 'center', behavior: 'smooth' });
    card.querySelector<HTMLElement>('[data-gact="timer-start"], [data-gact="timer-stop"]')?.focus({ preventScroll: true });
  });
}

/** keep: 공간에 다시 들어올 때는 하던 복습과 집중 화면을 그대로 둔다 */
function setTab(tab: V.Tab, keep = false) {
  if (keep) {
    render();
    const root = $('growth-root');
    if (root) { root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter'); }
    return;
  }
  EN.stop();
  ui.tab = tab;
  ui.goalForm = false;
  ui.editingGoal = null;
  ui.bookForm = false;
  ui.editingBook = null;
  ui.editingSession = null;
  ui.addSubject = false;
  ui.review = null;
  ui.focus = false;
  ui.editingCard = null;
  ui.courseForm = false;
  ui.editingCourse = null;
  if (tab !== 'today') ui.askFocus = null;
  render();
  const root = $('growth-root');
  if (root) { root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter'); }
  window.scrollTo({ top: 0 });
}

// ---------- 로그인 ----------
export function onGrowthLogin(uid: string) {
  loggedIn = true;
  uidNow = uid;
  store.start(uid, (reason) => {
    render();
    if (reason === 'sync') toast('다른 기기의 성장 기록을 반영했어요');
  });
  render();
}

export function onGrowthLogout() {
  loggedIn = false;
  EN.stop();
  store.stop();
  uidNow = null;
  renderHomeWidget();
  syncTick();
  paintRunPill();
}

// ---------- 동작 ----------
const numOf = (v: unknown) => {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const nowClock = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function newSubject(name: string) {
  const data = g();
  const exist = data.subjects.find((s) => s.name === name && !s.archivedOn);
  if (exist) return exist;
  const used = new Set(data.subjects.filter((s) => !s.archivedOn).map((s) => s.color));
  const color = [0, 1, 2, 3, 4, 5].find((c) => !used.has(c)) ?? data.subjects.length % 6;
  const s = { id: newId(), name, color, archivedOn: null };
  data.subjects.push(s);
  return s;
}

async function stopTimer() {
  const t = getTimer();
  if (!t) return;
  let min = Math.round(V.timerMs(t) / 60000);
  let corrected = false;
  if (min > 360) {
    const typed = await promptDialog({
      title: `${A.fmtMin(min)}을 쟀어요`,
      body: '타이머를 켜 두고 잊었다면 실제로 공부한 시간(분)으로 고쳐 주세요.',
      ok: '기록하기',
      input: { value: String(min), type: 'number', inputMode: 'numeric', label: '공부한 시간(분)', required: true },
    });
    const fixed = numOf(typed);
    if (fixed == null) return;
    // 창이 떠 있는 동안 다른 곳에서 타이머를 멈췄으면 두 번 적지 않는다
    if (!getTimer()) return;
    min = Math.round(fixed);
    corrected = true;
  }
  setTimer(null);
  ui.focus = false;
  if (min < 1) { toast('1분이 안 돼서 기록하지 않았어요', { undo: () => { if (!getTimer()) { setTimer(t); render(); } } }); render(); return; }
  min = Math.min(1440, min);
  // 자정을 넘겨 재면 오늘 몫은 오늘로 나눠 적는다
  const today = D.today();
  if (t.date < today) {
    const { prevMin, todayMin } = T.splitAtMidnight(t, min, Date.now(), corrected);
    if (todayMin >= 1 && prevMin >= 1) { askFocus(addSplitSession(t.date, prevMin, today, todayMin, t.subjectId, t.clock)); return; }
    if (todayMin >= 1) { askFocus([{ date: today, id: addSession(today, todayMin, t.subjectId, '00:00') }]); return; }
  }
  askFocus([{ date: t.date, id: addSession(t.date, min, t.subjectId, t.clock) }]);
}

function addSplitSession(d1: string, m1: number, d2: string, m2: number, subjectId: string | null, at: string | null) {
  const data = g();
  const a = { id: newId(), subjectId, minutes: m1, at };
  const b = { id: newId(), subjectId, minutes: m2, at: '00:00' };
  (data.sessions[d1] ||= []).push(a);
  (data.sessions[d2] ||= []).push(b);
  vibrate(10);
  commit(`${A.fmtMin(m1 + m2)} 기록했어요. 자정 넘은 ${A.fmtMin(m2)}은 오늘로 넣었어요`, {
    undo: () => {
      for (const [d, x] of [[d1, a], [d2, b]] as const) {
        const list = (g().sessions[d] || []).filter((y) => y.id !== x.id);
        if (list.length) g().sessions[d] = list; else delete g().sessions[d];
      }
      commit('되돌렸어요');
    },
  });
  return [{ date: d1, id: a.id }, { date: d2, id: b.id }];
}

function setBookPage(b: Book, page: number) {
  const t = D.today();
  const max = b.totalPages ?? 100000;
  const p = Math.max(0, Math.min(max, Math.round(page)));
  const before = JSON.stringify(g());
  if (b.status !== 'reading') { b.status = 'reading'; b.startedOn ||= t; }
  b.page = p;
  b.pageLog[t] = p;
  const finished = b.totalPages != null && p >= b.totalPages;
  if (finished) { b.status = 'done'; b.finishedOn = t; }
  commit(finished ? `'${b.title}' 완독했어요` : `${p}쪽까지 읽었어요`, {
    tone: finished ? 'good' : undefined,
    undo: () => { store.replace(normalizeGrowth(JSON.parse(before))); render(); },
  });
}

function onClick(e: Event) {
  const target = e.target as HTMLElement;
  const tabBtn = target.closest<HTMLElement>('[data-gtab]');
  if (tabBtn) { setTab(tabBtn.dataset.gtab as V.Tab); return; }
  const en = target.closest<HTMLElement>('[data-eact]');
  if (en) { EN.onClick(en, engCtx); return; }
  const t = target.closest<HTMLElement>('[data-gact]');
  if (!t || t.matches('input, textarea, select')) return;
  const data = g();
  const id = t.dataset.id!;
  switch (t.dataset.gact) {
    case 'open-growth': setSpace('growth'); setTab('today'); break;
    case 'tab': setTab(t.dataset.tab as V.Tab); break;
    case 'english-start': setTab('english'); EN.startNext(engCtx); break;
    case 'goto-timer': { const el = document.querySelector<HTMLElement>('#growth-root .gr-timer'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); break; }
    case 'dismiss-onboarding': data.prefs.onboardingDismissed = true; commit(); break;
    case 'add-subject':
      if (ui.tab !== 'today') setTab('today');
      ui.addSubject = true; render();
      (document.querySelector('[data-gform="subject"] input') as HTMLInputElement | null)?.focus();
      break;
    case 'cancel-subject': ui.addSubject = false; render(); break;
    case 'add-subject-here': {
      void promptDialog({ title: '새 과목', ok: '추가', input: { placeholder: '예: 영어, 정보처리기사', label: '과목 이름', maxLength: 20, required: true } })
        .then((name) => { if (name) { newSubject(name.slice(0, 20)); commit(`'${name}' 과목을 추가했어요`); } });
      break;
    }
    case 'pick-subject': ui.subject = ui.subject === id ? null : id; render(); break;
    case 'timer-start': {
      const now = Date.now();
      setTimer({ subjectId: ui.subject && data.subjects.some((s) => s.id === ui.subject && !s.archivedOn) ? ui.subject : null, startedAt: now, acc: 0, date: D.today(), clock: nowClock() });
      vibrate(8);
      render();
      break;
    }
    case 'timer-pause': {
      const cur = getTimer();
      if (cur?.startedAt) setTimer({ ...cur, acc: V.timerMs(cur), startedAt: null });
      render();
      break;
    }
    case 'timer-resume': {
      const cur = getTimer();
      if (cur && !cur.startedAt) setTimer({ ...cur, startedAt: Date.now() });
      render();
      break;
    }
    case 'timer-stop': void stopTimer(); break;
    case 'focus-open': ui.focus = true; render(); window.scrollTo({ top: 0 }); break;
    case 'focus-close': ui.focus = false; render(); window.scrollTo({ top: 0 }); break;
    case 'more-cards': ui.cardLimit += 80; refreshCardList(); break;
    case 'write-review':
      setTab('stats');
      requestAnimationFrame(() => {
        const ta = $('gr-review-text') as HTMLTextAreaElement | null;
        ta?.scrollIntoView({ block: 'center' });
        ta?.focus({ preventScroll: true });
      });
      break;
    case 'timer-discard': {
      // 바로 버리고 잠깐 되돌릴 수 있게 한다 (타이머는 시작 시각으로 재므로 그대로 이어진다)
      const prev = getTimer();
      const wasFocus = ui.focus;
      setTimer(null); ui.focus = false; render();
      if (prev) toast('타이머 기록을 버렸어요', { undo: () => { if (!getTimer()) { setTimer(prev); ui.focus = wasFocus; render(); } } });
      break;
    }
    case 'quick-min': {
      const input = t.closest('form')?.querySelector<HTMLInputElement>('[name="minutes"]');
      if (input) input.value = t.dataset.v!;
      markQuick(t.closest('form'), input?.value || '');
      break;
    }
    case 'plan-toggle': {
      const day = D.today();
      let p = (data.plans[day] || []).find((x) => x.id === id);
      if (!p && id.startsWith('r:')) {
        // 반복 할 일은 처음 체크할 때 그날 할 일로 저장한다
        const r = data.routines.find((y) => y.id === id.slice(2));
        if (!r) break;
        p = { id: newId(), text: r.text, done: false, subjectId: r.subjectId, rid: r.id };
        (data.plans[day] ||= []).push(p);
      }
      if (!p) break;
      p.done = !p.done;
      const list = A.todayPlans(data, day);
      vibrate(6);
      commit(p.done && list.every((x) => x.done) ? '오늘 할 공부를 다 끝냈어요' : undefined, p.done && list.every((x) => x.done) ? { tone: 'good' } : undefined);
      break;
    }
    case 'plan-del': {
      const day = D.today();
      undoable(() => {
        data.plans[day] = (data.plans[day] || []).filter((x) => x.id !== id);
        if (!data.plans[day].length) delete data.plans[day];
      }, '할 일을 지웠어요');
      break;
    }
    case 'routine-skip': {
      const r = data.routines.find((y) => y.id === id);
      if (!r) break;
      const day = D.today();
      undoable(() => {
        const list = (data.plans[day] ||= []);
        const p = list.find((x) => x.rid === r.id);
        if (p) { p.skip = true; p.done = false; }
        else list.push({ id: newId(), text: r.text, done: false, subjectId: r.subjectId, rid: r.id, skip: true });
      }, `오늘은 ${q(r.text)} 쉬어요. 연속 기록은 그대로예요`);
      break;
    }
    case 'routine-stop': {
      const r = data.routines.find((y) => y.id === id);
      if (!r) break;
      const day = D.today();
      undoable(() => {
        data.routines = data.routines.filter((y) => y.id !== id);
        // 오늘 아직 안 끝낸 것만 치운다. 끝낸 날 기록은 남는다
        if (data.plans[day]) {
          data.plans[day] = data.plans[day].filter((x) => !(x.rid === id && !x.done));
          if (!data.plans[day].length) delete data.plans[day];
        }
      }, `${q(r.text)} 더 반복하지 않아요`);
      break;
    }
    case 'carry': {
      const c = A.carryOver(data, D.today());
      if (!c) break;
      const day = D.today();
      undoable(() => {
        (data.plans[day] ||= []).push(...c.items.map((x) => ({ id: newId(), text: x.text, done: false, subjectId: x.subjectId ?? null })));
      }, `${c.items.length}개를 오늘로 가져왔어요`);
      break;
    }
    case 'session-edit': ui.editingSession = id; render(); (document.querySelector('[data-gform="session-edit"] [name="minutes"]') as HTMLInputElement | null)?.focus(); break;
    case 'session-edit-cancel': ui.editingSession = null; render(); break;
    case 'session-del': {
      const day = t.dataset.date!;
      undoable(() => {
        data.sessions[day] = (data.sessions[day] || []).filter((x) => x.id !== id);
        if (!data.sessions[day].length) delete data.sessions[day];
      }, '공부 기록을 지웠어요');
      break;
    }
    case 'sel-day': {
      ui.selDay = ui.selDay === t.dataset.date ? null : t.dataset.date!;
      ui.month = (ui.selDay || ui.month + '-01').slice(0, 7);
      render();
      if (ui.selDay) requestAnimationFrame(() => document.getElementById('gr-day-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      break;
    }
    case 'month': ui.month = D.shiftMonth(ui.month, Number(t.dataset.n)); ui.selDay = null; render(); break;
    case 'more-records': ui.recordLimit += 30; render(); break;
    case 'range': ui.range = Number(t.dataset.v) as 7 | 30 | 90; render(); break;
    case 'goal-new': ui.goalForm = true; ui.editingGoal = null; render(); $('gr-goal-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
    case 'goal-cancel': ui.goalForm = false; ui.editingGoal = null; render(); break;
    case 'goal-edit': ui.editingGoal = id; ui.goalForm = false; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
    case 'goal-close': {
      const x = data.goals.find((y) => y.id === id);
      if (!x) break;
      const v = t.dataset.v as 'passed' | 'failed' | 'done' | 'dropped';
      undoable(() => { x.status = v; x.closedOn = D.today(); }, { passed: `합격 축하해요! ${q(x.name)} 취득한 자격증에 넣었어요`, failed: '수고했어요. 지난 목표에 남겨 둘게요', done: '목표를 이뤘어요', dropped: '목표를 내려놨어요' }[v]);
      if (v === 'passed' || v === 'done') vibrate([20, 40, 20]);
      break;
    }
    case 'goal-reopen': {
      const x = data.goals.find((y) => y.id === id);
      if (!x) break;
      undoable(() => { x.status = 'active'; x.closedOn = null; }, '목표를 다시 열었어요');
      break;
    }
    case 'step-toggle': {
      const s = data.goals.find((y) => y.id === t.dataset.goal)?.steps.find((y) => y.id === id);
      if (!s) break;
      s.done = !s.done;
      vibrate(6);
      commit();
      break;
    }
    case 'step-del': {
      const x = data.goals.find((y) => y.id === t.dataset.goal);
      if (!x) break;
      undoable(() => { x.steps = x.steps.filter((y) => y.id !== id); }, '단계를 지웠어요');
      break;
    }
    case 'subject-color': {
      const s = data.subjects.find((y) => y.id === id);
      if (!s) break;
      s.color = (s.color + 1) % 6;
      commit();
      break;
    }
    case 'subject-del': {
      const s = data.subjects.find((y) => y.id === id);
      if (!s) break;
      const used = Object.values(data.sessions).some((l) => l.some((x) => x.subjectId === id)) || data.goals.some((x) => x.subjectId === id)
        || data.cards.some((x) => x.subjectId === id) || data.routines.some((x) => x.subjectId === id)
        || Object.values(data.plans).some((l) => l.some((x) => x.subjectId === id));
      undoable(() => {
        if (used) s.archivedOn = D.today();
        else data.subjects = data.subjects.filter((y) => y.id !== id);
        if (ui.subject === id) ui.subject = null;
      }, used ? `${q(s.name)} 목록에서 뺐어요. 지난 기록은 남아요` : `'${s.name}' 과목을 지웠어요`);
      break;
    }
    case 'rate': {
      const b = data.books.find((y) => y.id === id);
      if (!b) break;
      const v = Number(t.dataset.v);
      b.rating = b.rating === v ? null : v;
      commit();
      break;
    }
    case 'book-new': ui.bookForm = true; ui.editingBook = null; render(); (document.querySelector('[data-gform="book"] [name="title"]') as HTMLInputElement | null)?.focus(); break;
    case 'book-cancel': ui.bookForm = false; ui.editingBook = null; render(); break;
    case 'book-edit': {
      ui.bookForm = true; ui.editingBook = id || null; render();
      const f = document.getElementById('gr-book-form');
      f?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      f?.querySelector<HTMLInputElement>('[name="title"]')?.focus({ preventScroll: true });
      break;
    }
    case 'book-filter': ui.bookFilter = t.dataset.v as V.UIState['bookFilter']; render(); break;
    case 'book-start': {
      const b = data.books.find((y) => y.id === id);
      if (!b) break;
      b.status = 'reading'; b.startedOn = D.today(); b.pageLog[D.today()] = b.page;
      ui.bookFilter = 'reading';
      commit(`'${b.title}' 읽기 시작!`);
      break;
    }
    case 'book-finish': {
      const b = data.books.find((y) => y.id === id);
      if (!b) break;
      undoable(() => {
        b.status = 'done'; b.finishedOn = D.today();
        if (b.totalPages) { b.page = b.totalPages; b.pageLog[D.today()] = b.totalPages; }
      }, `'${b.title}' 완독했어요`);
      vibrate([20, 40, 20]);
      break;
    }
    case 'book-drop': {
      const b = data.books.find((y) => y.id === id);
      if (!b) break;
      undoable(() => { b.status = 'dropped'; b.finishedOn = D.today(); }, '그만 읽은 책으로 옮겼어요');
      break;
    }
    case 'book-reread': {
      const b = data.books.find((y) => y.id === id);
      if (!b) break;
      undoable(() => { if (b.status === 'done' && b.finishedOn) (b.reads ||= []).push(b.finishedOn); b.status = 'reading'; b.page = 0; b.startedOn = D.today(); b.finishedOn = null; b.pageLog = { [D.today()]: 0 }; ui.bookFilter = 'reading'; }, '다시 읽기 시작했어요');
      break;
    }
    case 'book-del': {
      const b = data.books.find((y) => y.id === id);
      if (!b) break;
      undoable(() => { data.books = data.books.filter((y) => y.id !== id); }, `${q(b.title)} 지웠어요`);
      break;
    }
    case 'rec-view': ui.recView = t.dataset.v as V.UIState['recView']; ui.editingCard = null; render(); break;
    case 'cards-view': ui.recView = 'cards'; setTab('records'); break;
    case 'scores-open': ui.scoresOpen = ui.scoresOpen === id ? null : id; render(); break;
    case 'score-edit': ui.editingScore = id; render(); break;
    case 'score-cancel': ui.editingScore = null; render(); break;
    case 'score-part-add': {
      const form = t.closest('form');
      const box = form?.querySelector<HTMLElement>('.gr-part-rows');
      const x = data.goals.find((y) => y.id === t.dataset.goal);
      if (!box || !x) break;
      const have = box.querySelectorAll('.gr-part-row').length;
      if (have >= PARTS_MAX) { toast(`과목은 ${PARTS_MAX}개까지 넣을 수 있어요`); break; }
      // 처음 펼칠 때는 지난번에 넣은 과목 이름과 만점을 채워 둔다
      const last = have ? [] : PT.lastPartNames(x);
      box.insertAdjacentHTML('beforeend', last.length ? last.map((p) => V.partRow(p)).join('') : V.partRow());
      const rows = box.querySelectorAll<HTMLElement>('.gr-part-row');
      const first = last.length ? rows[0] : rows[rows.length - 1];
      first?.querySelector<HTMLInputElement>(last.length ? '[name="pscore"]' : '[name="pname"]')?.focus();
      break;
    }
    case 'score-part-del': t.closest('.gr-part-row')?.remove(); break;
    case 'score-del': {
      const x = data.goals.find((y) => y.id === t.dataset.goal);
      if (!x?.scores) break;
      if (ui.editingScore === id) ui.editingScore = null;
      undoable(() => {
        x.scores = (x.scores || []).filter((s) => s.id !== id);
        if (!x.scores.length) delete x.scores;
      }, '점수를 지웠어요');
      break;
    }
    case 'card-del': {
      if (ui.editingCard === id) ui.editingCard = null;
      undoable(() => { data.cards = data.cards.filter((c) => c.id !== id); }, '카드를 지웠어요');
      break;
    }
    case 'card-edit':
      ui.editingCard = id;
      render();
      requestAnimationFrame(() => (document.querySelector(`#gr-card-${id} [name="front"]`) as HTMLTextAreaElement | null)?.focus());
      break;
    case 'card-cancel': ui.editingCard = null; render(); break;
    case 'card-jump':
      ui.recView = 'cards';
      ui.cardQuery = '';
      ui.cardSubject = '';
      setTab('records');
      ui.editingCard = id;
      render();
      requestAnimationFrame(() => document.getElementById(`gr-card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      break;
    case 'card-suspend': {
      const c = data.cards.find((y) => y.id === id);
      if (!c) break;
      const was = !!c.suspended;
      undoable(() => {
        if (was) delete c.suspended; else c.suspended = true;
        ui.editingCard = null;
      }, was ? '다시 복습에 나와요' : '복습을 멈췄어요. 목록에 남아 있어요');
      break;
    }
    case 'card-add-mode': ui.cardAdd = t.dataset.v as V.UIState['cardAdd']; render(); break;
    case 'weekly-suggest': {
      const x = data.goals.find((y) => y.id === id);
      const v = Number(t.dataset.v);
      if (!x || !(v > 0)) break;
      undoable(() => { x.weeklyHours = v; }, `한 주 ${V.pts(v)}시간을 목표로 잡았어요`);
      break;
    }
    case 'review-start': {
      const sub = t.dataset.subject;
      const ids = C.reviewQueue(data, D.today())
        .filter((c) => sub == null || (sub === '-' ? c.subjectId == null : c.subjectId === sub))
        .map((c) => c.id);
      if (!ids.length) { toast('오늘 복습할 카드가 없어요'); break; }
      ui.review = { ids, i: 0, shown: false, counts: { again: 0, hard: 0, good: 0 }, graded: [] };
      render();
      window.scrollTo({ top: 0 });
      break;
    }
    case 'review-flip': if (ui.review && !ui.review.shown) { ui.review.shown = true; render(); } break;
    case 'review-grade': gradeCurrent(t.dataset.v as Grade); break;
    case 'review-end': ui.review = null; gradeUndo = null; render(); window.scrollTo({ top: 0 }); break;
    case 'review-undo': {
      const u = gradeUndo;
      if (!u || !ui.review) break;
      gradeUndo = null;
      const data = g();
      const k = data.cards.findIndex((c) => c.id === u.card.id);
      if (k >= 0) data.cards[k] = u.card;
      data.reviewLog = u.log;
      ui.review = { ...u.r, shown: true };
      commit();
      break;
    }
    case 'focus-rate': {
      const v = focusOf(t.dataset.v);
      const ask = ui.askFocus;
      ui.askFocus = null;
      if (!ask || v == null) { render(); break; }
      let n = 0;
      for (const a of ask) {
        const s = (data.sessions[a.date] || []).find((x) => x.id === a.id);
        if (s) { s.focus = v; n++; }
      }
      vibrate(6);
      commit(n ? '집중도를 남겼어요' : undefined);
      break;
    }
    case 'focus-skip': ui.askFocus = null; render(); break;
    case 'distr-toggle': {
      const d = t.dataset.v as Distraction;
      const ask = ui.askFocus;
      if (!ask || !DISTRACTIONS.includes(d)) break;
      const list = ask.map((a) => (data.sessions[a.date] || []).find((x) => x.id === a.id)).filter((x) => x != null);
      if (!list.length) break;
      const next = DS.toggleDistraction(list[0].distractions, d);
      for (const s of list) { if (next.length) s.distractions = next; else delete s.distractions; }
      vibrate(6);
      commit();
      break;
    }
    case 'ch-plus':
      // 길게 눌러 하나 뺀 뒤 따라오는 클릭은 무시한다
      if (pressFired) { pressFired = false; break; }
      chapterStep(t.dataset.goal!, id, 1);
      break;
    case 'ch-minus': chapterStep(t.dataset.goal!, id, -1); break;
    case 'ch-hard': {
      const c = data.goals.find((x) => x.id === t.dataset.goal)?.chapters?.find((y) => y.id === id);
      if (!c) break;
      if (c.hard) delete c.hard; else c.hard = true;
      vibrate(6);
      commit(c.hard ? `${q(c.name)} 어려운 단원으로 표시했어요` : undefined);
      break;
    }
    case 'ch-del': {
      const x = data.goals.find((y) => y.id === t.dataset.goal);
      const c = x?.chapters?.find((y) => y.id === id);
      if (!x || !c) break;
      undoable(() => {
        x.chapters = (x.chapters || []).filter((y) => y.id !== id);
        if (!x.chapters.length) delete x.chapters;
      }, `${q(c.name)} 지웠어요`);
      break;
    }
    case 'course-new':
      ui.courseForm = true; ui.editingCourse = null; render();
      (document.querySelector('[data-gform="course"] [name="name"]') as HTMLInputElement | null)?.focus();
      break;
    case 'course-cancel': ui.courseForm = false; ui.editingCourse = null; render(); break;
    case 'course-edit': {
      ui.editingCourse = id; ui.courseForm = false; render();
      const f = $('gr-course-form');
      f?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      f?.querySelector<HTMLInputElement>('[name="name"]')?.focus({ preventScroll: true });
      break;
    }
    case 'course-del': {
      const c = data.courses.find((y) => y.id === id);
      if (!c) break;
      if (ui.editingCourse === id) ui.editingCourse = null;
      undoable(() => { data.courses = data.courses.filter((y) => y.id !== id); }, `${q(c.name)} 지웠어요`);
      break;
    }
    case 'course-plus': {
      const k = data.courses.findIndex((y) => y.id === id);
      if (k < 0) break;
      const c = data.courses[k];
      if (c.done >= c.total) break;
      const before = JSON.stringify(g());
      const next = CR.setDone(c, c.done + 1, D.today());
      data.courses[k] = next;
      const finished = next.done >= next.total;
      vibrate(finished ? [20, 40, 20] : 6);
      commit(finished ? `'${next.name}' 다 들었어요` : `${next.done} / ${next.total}강 들었어요`, {
        tone: finished ? 'good' : undefined,
        undo: () => { store.replace(normalizeGrowth(JSON.parse(before))); render(); },
      });
      break;
    }
    case 'quote-del': {
      const b = data.books.find((y) => y.id === t.dataset.book);
      if (!b?.quotes) break;
      undoable(() => {
        b.quotes = (b.quotes || []).filter((x) => x.id !== id);
        if (!b.quotes.length) delete b.quotes;
      }, '밑줄을 지웠어요');
      break;
    }
    case 'cause-weight': ui.causeByLapses = t.dataset.v === '1'; render(); break;
    case 'export': exportData(); break;
    case 'reset':
      void confirmDialog({
        title: '성장 기록을 모두 지울까요?',
        body: '공부, 할 일, 목표, 점수, 복습 카드, 강의, 책, 회고가 지워져요. 자금, 건강 데이터는 그대로예요.',
        ok: '모두 지우기', danger: true,
      }).then((ok) => { if (ok) undoable(() => { store.replace(emptyGrowth()); }, '성장 기록을 모두 지웠어요'); });
      break;
  }
}

/** 방금 채점 하나를 되돌리기 위한 사진 */
let gradeUndo: { card: GrowthData['cards'][number]; log: GrowthData['reviewLog']; r: V.Review } | null = null;

function gradeCurrent(v: Grade) {
  const r = ui.review;
  if (!r || !r.shown || r.i >= r.ids.length) return;
  const data = g();
  const k = data.cards.findIndex((c) => c.id === r.ids[r.i]);
  if (k < 0) return;
  const id = r.ids[r.i];
  gradeUndo = { card: { ...data.cards[k] }, log: data.reviewLog, r: { ...r, ids: [...r.ids], counts: { ...r.counts }, graded: [...(r.graded || [])], canUndo: false } };
  r.canUndo = true;
  const graded = (r.graded ||= []);
  // 처음 채점할 때만 일정을 바꾼다. 다시 누른 카드는 이번 복습 끝에 한 번 더 보여 준다.
  if (!graded.includes(id)) {
    const fresh = C.isNew(data.cards[k]);
    data.reviewLog = C.appendLog(data.reviewLog, { d: D.today(), g: v[0] as 'a' | 'h' | 'g', ...(fresh ? { n: 1 as const } : {}) });
    data.cards[k] = C.grade(data.cards[k], v, D.today());
    r.counts[v]++;
    graded.push(id);
  }
  if (v === 'again') r.ids.push(id);
  r.i++;
  r.shown = false;
  vibrate(r.i >= r.ids.length ? [20, 40, 20] : 6);
  commit();
}

/** 빠른 시간 칩: 입력한 분과 같은 칩만 눌린 상태로 */
function markQuick(form: Element | null, v: string) {
  form?.querySelectorAll<HTMLElement>('[data-gact="quick-min"]').forEach((c) => {
    const on = c.dataset.v === v.trim();
    c.classList.toggle('on', on);
    c.setAttribute('aria-pressed', String(on));
  });
}

/** 주간 회고: 쓰는 대로 저장한다 (화면을 다시 그리지 않아 입력이 끊기지 않는다) */
let reviewTimer: ReturnType<typeof setTimeout> | null = null;
function saveReview(el: HTMLTextAreaElement, final: boolean) {
  if (reviewTimer) { clearTimeout(reviewTimer); reviewTimer = null; }
  const data = g();
  const wk = el.dataset.week!;
  const v = el.value.trim();
  if ((data.reviews[wk] || '') === v) return;
  if (v) data.reviews[wk] = v; else delete data.reviews[wk];
  const ok = store.commit();
  renderHomeWidget();
  const st = $('gr-review-st');
  if (st) st.textContent = !ok ? '기기 저장 공간이 부족해 저장하지 못했어요.' : v ? `저장했어요 ${nowClock()}` : '비웠어요';
  if (final && !ok) toast('기기 저장 공간이 부족해요.');
}

function refreshCardList() {
  const el = $('gr-card-list');
  if (el) el.innerHTML = V.cardList(g(), ui, D.today());
}

/** 붙여 넣기 미리 보기: 폼에서 고른 과목 기준으로 겹치는 카드를 센다 */
function refreshBulkPreview(form: HTMLFormElement | null) {
  const el = $('gr-bulk-preview');
  if (!el || !form) return;
  const sel = form.elements.namedItem('subject') as HTMLSelectElement | null;
  el.innerHTML = V.bulkPreview(g(), ui.bulkText, sel?.value || null, D.today());
}

function onInput(e: Event) {
  const t = e.target as HTMLInputElement;
  EN.onInput(t);
  if (t.dataset.gact === 'review') {
    if (reviewTimer) clearTimeout(reviewTimer);
    const el = t as unknown as HTMLTextAreaElement;
    reviewTimer = setTimeout(() => saveReview(el, false), 700);
    const st = $('gr-review-st');
    if (st) st.textContent = '쓰는 중…';
  }
  if (t.name === 'minutes' && t.closest('[data-gform="session"]')) markQuick(t.closest('form'), t.value);
  if (t.dataset.gact === 'card-search') { ui.cardQuery = t.value; refreshCardList(); }
  if (t.dataset.gact === 'bulk-text') {
    ui.bulkText = t.value;
    refreshBulkPreview(t.closest('form'));
  }
}

function onKey(e: KeyboardEvent) {
  if (isOpen() && EN.active() && !document.querySelector('.sheet-overlay.show')) {
    if (e.isComposing) return;
    if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); EN.onEnter(engCtx); }
    return;
  }
  if (e.key === 'Escape' && isOpen() && (ui.review || ui.focus) && !(e.target as HTMLElement).closest('input, textarea, select')) {
    ui.review = null;
    ui.focus = false;
    render();
    return;
  }
  const r = ui.review;
  if (!r || !isOpen() || r.i >= r.ids.length || e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.target as HTMLElement).closest('input, textarea, select')) return;
  if (!r.shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); r.shown = true; render(); return; }
  const v = ({ 1: 'again', 2: 'hard', 3: 'good' } as Record<string, Grade>)[e.key];
  if (r.shown && v) { e.preventDefault(); gradeCurrent(v); }
}

function onChange(e: Event) {
  const t = e.target as HTMLInputElement;
  const data = g();
  if (t.name === 'subject' && t.closest('[data-gform="card-bulk"]')) {
    ui.cardFormSubject = t.value || null;
    refreshBulkPreview(t.closest('form'));
    return;
  }
  switch (t.dataset.gact) {
    case 'timer-subject': {
      const cur = getTimer();
      if (!cur) break;
      setTimer({ ...cur, subjectId: t.value || null });
      if (t.value) ui.subject = t.value;
      render();
      break;
    }
    case 'card-subject': ui.cardSubject = t.value; refreshCardList(); break;
    case 'subject-rename': {
      const s = data.subjects.find((y) => y.id === t.dataset.id);
      const name = t.value.trim().slice(0, 20);
      if (!s || !name || name === s.name) { if (s) t.value = s.name; return; }
      s.name = name;
      commit('과목 이름을 바꿨어요');
      break;
    }
    case 'review': saveReview(t as unknown as HTMLTextAreaElement, true); break;
    case 'book-note': {
      const b = data.books.find((y) => y.id === t.dataset.id);
      if (!b) return;
      const v = t.value.trim();
      if (v) b.note = v; else delete b.note;
      commit('메모를 저장했어요');
      break;
    }
    case 'import': void importData(t.files?.[0]); t.value = ''; break;
  }
}

function onSubmit(e: Event) {
  const form = (e.target as HTMLElement).closest<HTMLFormElement>('[data-gform]');
  if (!form) return;
  e.preventDefault();
  const fd = new FormData(form);
  const data = g();
  const text = (k: string) => String(fd.get(k) || '').trim();
  switch (form.dataset.gform) {
    case 'subject': {
      const name = text('name').slice(0, 20);
      if (!name) return toast('과목 이름을 입력해 주세요');
      const s = newSubject(name);
      ui.subject = s.id;
      ui.addSubject = false;
      commit(`'${name}' 과목을 추가했어요`);
      break;
    }
    case 'session-edit': {
      const day = form.dataset.date!;
      const s = (data.sessions[day] || []).find((x) => x.id === form.dataset.id);
      if (!s) { ui.editingSession = null; render(); break; }
      const min = numOf(fd.get('minutes'));
      if (!min || min < 1 || min > 1440) return toast('1~1440분 사이로 입력해 주세요');
      const other = A.minutesOn(data, day) - s.minutes;
      if (other + min > 1440) return toast(`이 날 다른 기록과 합쳐 24시간을 넘어요 (최대 ${1440 - other}분)`);
      ui.editingSession = null;
      undoable(() => {
        s.minutes = Math.round(min);
        s.subjectId = text('subject') || null;
        const note = text('note').slice(0, 60);
        if (note) s.note = note; else delete s.note;
        const f = focusOf(text('focus'));
        if (f != null) s.focus = f; else delete s.focus;
        const ds = distractionsOf(fd.getAll('distr'));
        if (ds.length) s.distractions = ds; else delete s.distractions;
      }, '공부 기록을 고쳤어요');
      break;
    }
    case 'session': {
      const min = numOf(fd.get('minutes'));
      if (!min || min < 1 || min > 1440) return toast('1~1440분 사이로 입력해 주세요');
      const date = text('date') || D.today();
      if (date > D.today()) return toast('오늘 이후 날짜는 기록할 수 없어요');
      const at = /^\d{2}:\d{2}$/.test(text('at')) ? text('at') : null;
      (document.activeElement as HTMLElement | null)?.blur();
      addSession(date, Math.round(min), text('subject') || null, at, text('note').slice(0, 60) || undefined, focusOf(text('focus')), distractionsOf(fd.getAll('distr')));
      break;
    }
    case 'plan': {
      const v = text('text').slice(0, 60);
      if (!v) return;
      const days = V.DAY_SETS[text('repeat')];
      if (days) {
        if (data.routines.some((r) => r.text === v)) return toast('같은 반복 할 일이 이미 있어요');
        data.routines.push({ id: newId(), text: v, subjectId: text('subject') || null, days, createdOn: D.today() });
        commit(days.includes(D.dow(D.today())) ? '반복 할 일을 만들었어요. 오늘부터 나와요' : '반복 할 일을 만들었어요');
      } else {
        (data.plans[D.today()] ||= []).push({ id: newId(), text: v, done: false, subjectId: text('subject') || null });
        commit();
      }
      requestAnimationFrame(() => (document.querySelector('[data-gform="plan"] input') as HTMLInputElement | null)?.focus());
      break;
    }
    case 'page': {
      const b = data.books.find((y) => y.id === form.dataset.id);
      const p = numOf(fd.get('page'));
      if (!b || p == null) return toast('쪽수를 입력해 주세요');
      (document.activeElement as HTMLElement | null)?.blur();
      setBookPage(b, p);
      break;
    }
    case 'step': {
      const x = data.goals.find((y) => y.id === form.dataset.goal);
      const v = text('text').slice(0, 40);
      if (!x || !v) return;
      x.steps.push({ id: newId(), text: v, done: false });
      commit();
      break;
    }
    case 'goal': {
      const name = text('name').slice(0, 40);
      if (!name) return toast('목표 이름을 입력해 주세요');
      const hours = numOf(fd.get('hours'));
      const date = text('date') || null;
      let subjectId: string | null = text('subject') || null;
      if (subjectId === '__new') subjectId = newSubject(name.slice(0, 20)).id;
      const kind = (text('kind') || 'custom') as 'exam' | 'hours' | 'custom';
      if (kind === 'hours' && !hours) return toast('목표 공부 시간을 입력해 주세요');
      const pass = numOf(fd.get('pass'));
      const maxIn = numOf(fd.get('max'));
      const max = maxIn && maxIn > 0 ? maxIn : 100;
      if (pass != null && (pass < 0 || pass > max)) return toast(`합격선은 0~${V.pts(max)}점 사이로 입력해 주세요`);
      const cut = numOf(fd.get('cut'));
      if (cut != null && !(cut > 0 && cut < 100)) return toast('과락 기준은 1~99% 사이로 입력해 주세요');
      const editing = data.goals.find((y) => y.id === ui.editingGoal);
      const patch = { kind, name, date, targetHours: hours && hours > 0 ? hours : null, subjectId };
      const target = editing || { id: newId(), ...patch, createdOn: D.today(), status: 'active' as const, closedOn: null, steps: [] };
      if (editing) {
        // 만점을 바꾸면 예전 점수는 예전 만점 기준으로 남긴다 (새 만점으로 다시 읽히지 않게)
        const oldMax = S.goalMax(editing);
        if (oldMax !== max) for (const sc of editing.scores || []) if (sc.max == null) sc.max = oldMax;
        Object.assign(editing, patch);
      }
      else data.goals.push(target);
      if (pass != null) target.passScore = pass; else delete target.passScore;
      if (max !== 100) target.maxScore = max; else delete target.maxScore;
      if (cut != null && kind === 'exam') target.cutPct = cut; else delete target.cutPct;
      ui.goalForm = false;
      ui.editingGoal = null;
      commit(editing ? '목표를 고쳤어요' : `'${name}' 목표를 추가했어요`);
      break;
    }
    case 'score': {
      const x = data.goals.find((y) => y.id === form.dataset.goal);
      if (!x) return;
      const nums = (k: string) => fd.getAll(k).map((v) => numOf(v));
      const pscores = nums('pscore'), pmaxes = nums('pmax');
      const rows = fd.getAll('pname').map((n, i) => ({ name: String(n), score: pscores[i] ?? null, max: pmaxes[i] ?? null }));
      const M = S.goalMax(x);
      const r = PT.buildScore(numOf(fd.get('score')), numOf(fd.get('max')), rows, M);
      if ('error' in r) return toast(r.error);
      const date = text('date') || D.today();
      if (date > D.today()) return toast('오늘 이후 날짜는 넣을 수 없어요');
      const note = text('note').slice(0, 60);
      const old = form.dataset.id ? (x.scores || []).find((y) => y.id === form.dataset.id) : null;
      if (form.dataset.id && !old) { ui.editingScore = null; render(); return; }
      (document.activeElement as HTMLElement | null)?.blur();
      const entry = {
        id: old?.id || newId(), date, score: r.score,
        ...(r.max != null && r.max !== M ? { max: r.max } : {}),
        ...(note ? { note } : {}),
        ...(r.parts.length ? { parts: r.parts } : {}),
      };
      undoable(() => {
        x.scores = [...(x.scores || []).filter((y) => y.id !== entry.id), entry];
        x.scores.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
        ui.editingScore = null;
      }, old ? '점수를 고쳤어요' : `${V.pts(r.score)}점을 넣었어요`);
      break;
    }
    case 'card': {
      const front = text('front').slice(0, 500);
      if (!front) return toast('문제나 개념을 입력해 주세요');
      const subjectId = text('subject') || null;
      const card = C.newCard(newId(), front, text('back').slice(0, 1000), subjectId, D.today());
      const cause = causeOf(text('cause'));
      if (cause) card.cause = cause;
      data.cards.push(card);
      ui.cardFormSubject = subjectId;
      commit(C.reviewQueue(data, D.today()).some((c) => c.id === card.id) ? '카드를 만들었어요. 오늘 복습에 들어가요' : '카드를 만들었어요. 새 카드 한도가 차서 차례가 되면 나와요');
      requestAnimationFrame(() => (document.querySelector('[data-gform="card"] [name="front"]') as HTMLTextAreaElement | null)?.focus());
      break;
    }
    case 'card-bulk': {
      const subjectId = text('subject') || null;
      const r = C.parseBulk(String(fd.get('lines') || ''), data.cards, subjectId);
      if (!r.items.length) return toast(r.dup ? '모두 이미 있는 카드예요' : '넣을 카드가 없어요');
      const day = D.today();
      const cause = causeOf(text('cause'));
      undoable(() => {
        for (const it of r.items) data.cards.push({ ...C.newCard(newId(), it.front, it.back, subjectId, day), ...(cause ? { cause } : {}) });
        ui.bulkText = '';
        ui.cardFormSubject = subjectId;
      }, `${r.items.length}장을 넣었어요${r.dup + r.over ? `. ${r.dup + r.over}장은 뺐어요` : ''}`);
      break;
    }
    case 'card-edit': {
      const c = data.cards.find((y) => y.id === form.dataset.id);
      if (!c) return;
      const front = text('front').slice(0, 500);
      if (!front) return toast('문제나 개념을 입력해 주세요');
      const back = text('back').slice(0, 1000);
      c.front = front;
      if (back) c.back = back; else delete c.back;
      if (fd.has('subject')) c.subjectId = text('subject') || null;
      const cause = causeOf(text('cause'));
      if (cause) c.cause = cause; else delete c.cause;
      ui.editingCard = null;
      commit('카드를 고쳤어요');
      break;
    }
    case 'quote': {
      const b = data.books.find((y) => y.id === form.dataset.id);
      if (!b) return;
      const v = text('text').slice(0, 500);
      if (!v) return toast('남길 글을 입력해 주세요');
      const page = text('page') ? numOf(text('page')) : null;
      const err = Q.quotePageError(page, b.totalPages);
      if (err) return toast(err);
      (b.quotes ||= []).push({ id: newId(), text: v, ...(page != null ? { page } : {}), addedOn: D.today() });
      commit(`밑줄을 남겼어요. 모두 ${b.quotes.length}개예요`);
      requestAnimationFrame(() => (document.querySelector(`[data-gform="quote"][data-id="${b.id}"] [name="text"]`) as HTMLTextAreaElement | null)?.focus());
      break;
    }
    case 'chapters': {
      const x = data.goals.find((y) => y.id === form.dataset.goal);
      if (!x) break;
      const have = x.chapters || [];
      const r = SY.parseChapterLines(String(fd.get('names') || ''), have.map((c) => c.name), CHAPTER_MAX - have.length);
      if (!r.names.length) {
        if (r.over) return toast(`단원은 ${CHAPTER_MAX}개까지 넣을 수 있어요`);
        if (r.dup) return toast('이미 있는 단원이에요');
        return toast('단원 이름을 한 줄에 하나씩 입력해 주세요');
      }
      x.chapters = [...have, ...r.names.map((name) => ({ id: newId(), name, rounds: 0 }))];
      const extra = r.over ? ` ${CHAPTER_MAX}개를 넘는 ${r.over}개는 뺐어요.` : r.dup ? ` 겹친 ${r.dup}개는 뺐어요.` : '';
      commit(`단원 ${r.names.length}개를 넣었어요.${extra}`);
      break;
    }
    case 'course': {
      const name = text('name').slice(0, 60);
      if (!name) return toast('강의 이름을 입력해 주세요');
      const total = numOf(fd.get('total'));
      if (total == null || total < 1 || total > 10000) return toast('전체 강의 수를 1~10000 사이로 입력해 주세요');
      const doneIn = numOf(fd.get('done')) ?? 0;
      if (doneIn < 0) return toast('들은 강의 수는 0 이상이에요');
      const today = D.today();
      const start = isDay(text('start')) ? text('start') : today;
      if (start > today) return toast('시작한 날은 오늘 이후일 수 없어요');
      const deadline = isDay(text('deadline')) ? text('deadline') : null;
      if (deadline && deadline < start) return toast('마감일이 시작한 날보다 빨라요');
      const editing = ui.editingCourse ? data.courses.find((y) => y.id === ui.editingCourse) || null : null;
      const subjectId = fd.has('subject') ? text('subject') || null : editing?.subjectId ?? null;
      const base: Course = editing
        ? { ...editing, name, subjectId, total: Math.round(total), startedOn: start, deadline }
        : { id: newId(), name, subjectId, total: Math.round(total), done: 0, deadline, startedOn: start, finishedOn: null };
      const next = CR.setDone(base, doneIn, today);
      if (editing) data.courses[data.courses.indexOf(editing)] = next; else data.courses.push(next);
      ui.courseForm = false;
      ui.editingCourse = null;
      const finished = next.done >= next.total;
      commit(finished ? `${q(name)} 다 들은 강의로 옮겼어요` : editing ? '강의를 고쳤어요' : `${q(name)} 추가했어요`);
      break;
    }
    case 'new-per-day': {
      const n = numOf(fd.get('n'));
      if (n == null || n < 0 || n > 500) return toast('0~500장 사이로 입력해 주세요');
      const v = Math.round(n);
      if (v === 20) delete data.profile.newPerDay; else data.profile.newPerDay = v;
      (document.activeElement as HTMLElement | null)?.blur();
      commit(`새 카드는 하루 ${v}장까지 나와요`);
      break;
    }
    case 'weekly': {
      const x = data.goals.find((y) => y.id === form.dataset.goal);
      if (!x) return;
      const h = numOf(fd.get('hours'));
      if (h != null && (h < 0 || h > 168)) return toast('0~168시간 사이로 입력해 주세요');
      (document.activeElement as HTMLElement | null)?.blur();
      if (!h) { delete x.weeklyHours; commit('한 주 목표를 지웠어요'); break; }
      x.weeklyHours = Math.max(0.5, Math.round(h * 2) / 2);
      commit(`한 주 ${V.pts(x.weeklyHours)}시간을 목표로 잡았어요`);
      break;
    }
    case 'profile': {
      const dm = numOf(fd.get('dailyMin')), yb = numOf(fd.get('yearBooks'));
      data.profile.dailyMin = dm && dm >= 5 ? Math.min(1440, Math.round(dm)) : 60;
      data.profile.yearBooks = yb != null && yb >= 0 ? Math.min(500, Math.round(yb)) : 12;
      commit('설정을 저장했어요');
      break;
    }
    case 'book': {
      const title = text('title').slice(0, 80);
      if (!title) return toast('책 제목을 입력해 주세요');
      const pages = numOf(fd.get('pages'));
      const status = (text('status') || 'reading') as Book['status'];
      const t = D.today();
      const total = pages && pages > 0 ? Math.round(pages) : null;
      const eb = ui.editingBook ? data.books.find((b) => b.id === ui.editingBook) : null;
      if (eb) {
        eb.title = title;
        if (text('author')) eb.author = text('author').slice(0, 40); else delete eb.author;
        eb.totalPages = total;
        if (total != null && eb.page > total) eb.page = total;
        ui.bookForm = false; ui.editingBook = null;
        commit('책 정보를 고쳤어요');
        break;
      }
      data.books.push({
        id: newId(), title, ...(text('author') ? { author: text('author').slice(0, 40) } : {}),
        totalPages: total, page: status === 'done' && total ? total : 0, status, addedOn: t,
        startedOn: status === 'want' ? null : t, finishedOn: status === 'done' ? t : null, rating: null,
        pageLog: status === 'reading' ? { [t]: 0 } : {},
      });
      ui.bookForm = false;
      ui.bookFilter = status === 'dropped' ? 'done' : (status as V.UIState['bookFilter']);
      commit(`${q(title)} 추가했어요`);
      break;
    }
  }
}

function exportData() {
  const blob = new Blob([JSON.stringify(g(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jalsalja-growth-${D.today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('백업 파일을 저장했어요');
}

async function importData(file?: File) {
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (!raw || typeof raw !== 'object' || !('sessions' in raw || 'books' in raw || 'goals' in raw)) throw new Error('성장 백업 파일이 아니에요.');
    const next = normalizeGrowth(raw);
    if (!(await confirmDialog({ title: '백업으로 바꿀까요?', body: '지금 성장 기록이 백업 파일 내용으로 바뀌어요. 바꾼 뒤 잠깐은 되돌릴 수 있어요.', ok: '바꾸기' }))) return;
    undoable(() => { store.replace(next); }, '백업을 불러왔어요');
  } catch (err) {
    toast((err as Error).message || '불러오기에 실패했어요');
  }
}

// ---------- 단원 회독 ----------
/** 회독을 하나 더하거나 뺀다 */
function chapterStep(goalId: string, id: string, delta: number) {
  const c = g().goals.find((x) => x.id === goalId)?.chapters?.find((y) => y.id === id);
  if (!c) return;
  const next = SY.clampRounds(c.rounds + delta);
  if (next === c.rounds) {
    if (delta > 0) toast(`${ROUNDS_MAX}회독까지 셀 수 있어요`);
    return;
  }
  const before = c.rounds;
  c.rounds = next;
  vibrate(delta > 0 ? 6 : [6, 30, 6]);
  commit(`'${c.name}' ${next}회독`, {
    undo: () => {
      const y = g().goals.find((x) => x.id === goalId)?.chapters?.find((z) => z.id === id);
      if (y) { y.rounds = before; commit(); }
    },
  });
}

/** 단원을 길게 누르면 1회독 뺀다 */
let pressTimer = 0;
let pressFired = false;
function onPointerDown(e: PointerEvent) {
  pressFired = false;
  clearTimeout(pressTimer);
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-gact="ch-plus"]');
  if (!b || e.button > 0) return;
  const goalId = b.dataset.goal!, id = b.dataset.id!;
  pressTimer = window.setTimeout(() => { pressFired = true; chapterStep(goalId, id, -1); }, 550);
}
const cancelPress = () => clearTimeout(pressTimer);

// ---------- init ----------
export function initGrowth() {
  registerSpace('growth', { page: 'page-growth', nav: 'growth-nav', enter: () => setTab(ui.tab, true) });
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('#page-growth, #growth-nav')) onClick(e);
  });
  const page = $('page-growth');
  page?.addEventListener('change', onChange);
  page?.addEventListener('submit', onSubmit);
  page?.addEventListener('input', onInput);
  page?.addEventListener('pointerdown', onPointerDown);
  for (const ev of ['pointerup', 'pointercancel', 'scroll']) page?.addEventListener(ev, cancelPress, true);
  page?.addEventListener('contextmenu', (e) => { if ((e.target as HTMLElement).closest('[data-gact="ch-plus"]')) e.preventDefault(); });
  document.addEventListener('keydown', onKey);
  // 동기화 상태 문구만 바꾼다 (화면 전체를 다시 그리면 입력 중인 폼이 지워진다)
  document.addEventListener('growth:sync', () => { const el = $('gr-sync'); if (el) el.textContent = syncText(); });
  // 공간을 오갈 때 타이머 갱신을 켜고 끈다
  new MutationObserver(() => { syncTick(); paintRunPill(); if (!isOpen() && wakeWanted) void keepAwake(false); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  let lastToday = D.today();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (D.today() !== lastToday) { lastToday = D.today(); render(); }
      else if (isOpen() && ui.tab === 'today') paintClock();
      // 다른 앱에 다녀오면 화면 켜 두기가 풀린다
      wake = null;
      if (ui.focus) void keepAwake(!!getTimer()?.startedAt);
    } else if (reviewTimer) {
      // 앱을 내리기 전에 쓰던 회고를 저장한다
      const ta = $('gr-review-text') as HTMLTextAreaElement | null;
      if (ta) saveReview(ta, false);
    }
    syncTick();
  });
}
