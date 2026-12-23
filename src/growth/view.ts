// 성장 화면 렌더링 (HTML 문자열)
import * as D from '../health/date';
import { esc, icon as hIcon, ring } from '../health/view';
import * as A from './analytics';
import * as S from './scores';
import * as C from './cards';
import * as P from './pace';
import * as CR from './courses';
import * as F from './focus';
import * as Q from './quotes';
import * as CA from './causes';
import * as SY from './syllabus';
import * as DS from './distractions';
import * as PT from './parts';
import { CAUSES, CAUSE_LABEL, CHAPTER_MAX, DISTRACTIONS, DISTRACTION_LABEL, ROUNDS_MAX, type Chapter, type Distraction, type Book, type Card, type Cause, type Course, type Goal, type GrowthData, type PlanItem, type ScoreEntry, type Subject } from './model';
import { timerMs, clockText, focusProgress, type Timer } from './timer';
import { emptyState } from '../emptyState';
import { todayCard as englishTodayCard } from './english/view';

export type Tab = 'today' | 'english' | 'records' | 'stats' | 'goals' | 'books';

export type { Timer } from './timer';
export { timerMs, clockText } from './timer';

export interface UIState {
  tab: Tab;
  month: string;
  selDay: string | null;
  range: 7 | 30 | 90;
  subject: string | null;
  goalForm: boolean;
  editingGoal: string | null;
  bookForm: boolean;
  editingBook: string | null;
  /** 고치고 있는 공부 기록 id */
  editingSession: string | null;
  bookFilter: 'reading' | 'want' | 'done';
  addSubject: boolean;
  recordLimit: number;
  /** 기록 탭: 공부 기록, 복습 카드 */
  recView: 'study' | 'cards';
  cardQuery: string;
  /** 카드 목록 과목 필터 ('' 모두, '-' 과목 없음) */
  cardSubject: string;
  /** 카드 추가 폼에서 마지막으로 고른 과목 */
  cardFormSubject: string | null;
  /** 점수 기록을 모두 펼친 목표 */
  scoresOpen: string | null;
  /** 고치는 중인 모의고사 점수 */
  editingScore: string | null;
  review: Review | null;
  /** 고치는 중인 카드 */
  editingCard: string | null;
  /** 카드 만들기: 한 장씩, 한꺼번에 넣기 */
  cardAdd: 'one' | 'bulk';
  /** 여러 장 붙여 넣기 입력 (다시 그려도 남게) */
  bulkText: string;
  /** 타이머 집중 화면 */
  focus: boolean;
  /** 카드 목록에 보여 줄 장수 */
  cardLimit: number;
  /** 강의 추가 폼 */
  courseForm: boolean;
  /** 고치는 중인 강의 */
  editingCourse: string | null;
  /** 타이머로 막 적은 공부: 집중도를 물어본다 */
  askFocus: { date: string; id: string }[] | null;
  /** 틀린 까닭: 잊은 횟수까지 무겁게 셀까 */
  causeByLapses: boolean;
}

export interface Review {
  ids: string[];
  i: number;
  shown: boolean;
  counts: { again: number; hard: number; good: number };
  /** 이번에 한 번 이상 채점한 카드. 다시 누른 카드는 맨 뒤에 한 번 더 나오고, 그때는 일정을 바꾸지 않는다 */
  graded?: string[];
  /** 방금 채점을 되돌릴 수 있으면 true */
  canUndo?: boolean;
}

const G: Record<string, string> = {
  book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5zM4 19.5A2.5 2.5 0 006.5 22H20v-5"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6M12 2v3"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  cards: '<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M7 3h12a2 2 0 012 2v12"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 01-3 3H3"/>',
  brain: '<path d="M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 1V5a2 2 0 00-3-1zM15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 1"/>',
  pausec: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
};
export const icon = (name: string, cls = '') => (G[name] ? `<svg class="hl-i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${G[name]}</svg>` : hIcon(name, cls));

const fm = A.fmtMin;
const pct = (r: number) => `${Math.round(r * 100)}%`;
const dday = (date: string, today: string) => {
  const n = D.diff(today, date);
  return n > 0 ? `D-${n}` : n === 0 ? 'D-DAY' : `D+${-n}`;
};
export const subjOf = (g: GrowthData, id: string | null | undefined): Subject | null => (id ? g.subjects.find((s) => s.id === id) || null : null);
const subjName = (g: GrowthData, id: string | null | undefined) => subjOf(g, id)?.name || '기타';
const dot = (g: GrowthData, id: string | null | undefined) => `<span class="gr-dot c${subjOf(g, id)?.color ?? 'x'}"></span>`;
const activeSubjects = (g: GrowthData) => g.subjects.filter((s) => !s.archivedOn);

function subjectSelect(g: GrowthData, name: string, sel: string | null, withNone = true) {
  return `<select name="${name}">${withNone ? `<option value="">과목 없음</option>` : ''}${activeSubjects(g).map((s) => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
}

// ═════════ 오늘 ═════════

function onboarding(g: GrowthData) {
  if (g.prefs.onboardingDismissed) return '';
  const steps = [
    { done: g.subjects.length > 0, label: '공부할 과목 추가하기', act: 'add-subject' },
    { done: g.goals.length > 0, label: '시험이나 자격증 목표 정하기', act: 'tab', tab: 'goals' },
    { done: Object.keys(g.sessions).length > 0, label: '타이머로 오늘 공부 재기', act: 'goto-timer' },
  ];
  if (steps.every((s) => s.done)) return '';
  return `
    <section class="hl-card hl-onboarding">
      <div class="hl-head">
        <h2>${icon('sparkle')}성장 기록 시작하기</h2>
        <button class="hl-icon-btn ghost sm" data-gact="dismiss-onboarding" aria-label="안내 닫기">${icon('close')}</button>
      </div>
      <ol class="hl-steps">
        ${steps.map((s, i) => `
          <li class="${s.done ? 'done' : ''}">
            <span class="step-no">${s.done ? icon('check') : i + 1}</span>
            ${s.act && !s.done ? `<button class="hl-link" data-gact="${s.act}" ${s.tab ? `data-tab="${s.tab}"` : ''}>${s.label}</button>` : `<span>${s.label}</span>`}
          </li>`).join('')}
      </ol>
    </section>`;
}

function subjectChips(g: GrowthData, ui: UIState) {
  const subs = activeSubjects(g);
  const chips = subs.map((s) => `<button type="button" class="gr-chip ${ui.subject === s.id ? 'on' : ''}" data-gact="pick-subject" data-id="${s.id}" aria-pressed="${ui.subject === s.id}"><span class="gr-dot c${s.color}"></span>${esc(s.name)}</button>`).join('');
  const add = ui.addSubject
    ? `<form class="gr-subject-form" data-gform="subject"><input name="name" maxlength="20" placeholder="예: 영어, 정보처리기사" aria-label="새 과목 이름" autocomplete="off"><button class="hl-btn sm primary">추가</button><button type="button" class="hl-btn sm" data-gact="cancel-subject">취소</button></form>`
    : `<button type="button" class="gr-chip add" data-gact="add-subject" aria-label="과목 추가">${icon('plus')}<span class="t">과목</span></button>`;
  // 한 줄로 두고 옆으로 넘긴다 (과목이 셋이면 '+ 과목'만 아랫줄로 떨어졌다)
  return `<div class="gr-chips gr-subj-chips">${chips}${add}</div>`;
}

function timerCard(g: GrowthData, ui: UIState, t: Timer | null) {
  const ms = timerMs(t);
  const running = !!t?.startedAt;
  const subj = t ? t.subjectId : ui.subject;
  return `
    <section class="hl-card gr-timer ${running ? 'running' : t ? 'paused' : ''}">
      <div class="hl-head"><h2>${icon('timer')}공부 타이머</h2>${t ? `<span class="hl-badge">${running ? '재는 중' : '멈춤'}</span>` : ''}</div>
      ${t ? `<label class="gr-timer-subj">${dot(g, subj)}<select data-gact="timer-subject" aria-label="재는 과목 바꾸기"><option value="">과목 없음</option>${activeSubjects(g).map((s) => `<option value="${s.id}" ${s.id === subj ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : subjectChips(g, ui)}
      <div class="gr-clock" id="gr-clock" role="timer" aria-live="off">${clockText(ms)}</div>
      <div class="hl-btn-row">
        ${!t ? `<button class="hl-btn primary grow" data-gact="timer-start">${icon('play')}${subj ? `${esc(subjName(g, subj))} 시작` : '시작'}</button>` : ''}
        ${running ? `<button class="hl-btn grow" data-gact="timer-pause">${icon('pause')}잠깐 멈춤</button>` : ''}
        ${t && !running ? `<button class="hl-btn grow" data-gact="timer-resume">${icon('play')}이어서</button>` : ''}
        ${t ? `<button class="hl-btn primary grow" data-gact="timer-stop">${icon('check')}끝내고 기록</button>` : ''}
      </div>
      ${t ? `<div class="gr-timer-foot"><button class="hl-link" data-gact="focus-open">${icon('expand')}집중 화면으로</button><button class="hl-link danger" data-gact="timer-discard">버리기</button></div>` : `
      <details class="gr-manual" data-k="manual">
        <summary>직접 입력하기</summary>
        <form class="hl-form" data-gform="session">
          <div class="two">
            <label>과목${subjectSelect(g, 'subject', ui.subject)}</label>
            <label>시간 (분)<input name="minutes" type="number" inputmode="numeric" enterkeyhint="done" min="1" max="1440" placeholder="30"></label>
          </div>
          <div class="hl-chips" role="group" aria-label="빠른 시간">${[15, 30, 60, 90].map((m) => `<button type="button" class="hl-chip" data-gact="quick-min" data-v="${m}" aria-pressed="false">${fm(m)}</button>`).join('')}</div>
          <div class="two">
            <label>날짜<input name="date" type="date" value="${D.today()}" max="${D.today()}"></label>
            <label>메모<input name="note" maxlength="60" enterkeyhint="done" placeholder="예: 기출 2회"></label>
          </div>
          <div class="two">
            <label>시작 시각 (선택)<input name="at" type="time"></label>
            <label>집중도 (선택)${focusSelect(null)}</label>
          </div>
          ${distrChips()}
          <button class="hl-btn primary block">기록하기</button>
        </form>
      </details>`}
    </section>`;
}

/** 타이머 집중 화면: 시계와 멈춤, 끝내기만 */
export function viewFocus(g: GrowthData, t: Timer, today: string) {
  const ms = timerMs(t);
  const running = !!t.startedAt;
  const goal = g.profile.dailyMin;
  const p = focusProgress(A.minutesOn(g, today), t.date === today ? ms : 0, goal);
  return `
    <section class="gr-focus-view ${running ? 'running' : 'paused'}" aria-label="공부 집중 화면">
      <div class="gr-focus-top">
        <span class="gr-focus-subj">${dot(g, t.subjectId)}${esc(t.subjectId ? subjName(g, t.subjectId) : '과목 없음')}</span>
        <button class="hl-link" data-gact="focus-close">작게 보기</button>
      </div>
      <div class="gr-focus-mid">
        <span class="hl-badge">${running ? '재는 중' : '멈춤'}</span>
        <div class="gr-clock gr-focus-clock" id="gr-clock" role="timer" aria-live="off">${clockText(ms)}</div>
        <p class="gr-focus-goal" id="gr-focus-goal">${focusGoalText(p, goal)}</p>
        <div class="hl-meter gr-focus-meter"><span id="gr-focus-meter" style="width:${p.ratio * 100}%"></span></div>
      </div>
      <div class="gr-focus-acts">
        ${running ? `<button class="hl-btn grow" data-gact="timer-pause">${icon('pause')}잠깐 멈춤</button>` : `<button class="hl-btn grow" data-gact="timer-resume">${icon('play')}이어서</button>`}
        <button class="hl-btn primary grow" data-gact="timer-stop">${icon('check')}끝내고 기록</button>
      </div>
    </section>`;
}

export function focusGoalText(p: { total: number; left: number }, goal: number) {
  return p.left > 0 ? `오늘 ${fm(p.total)}, 하루 목표까지 ${fm(p.left)} 남았어요` : `오늘 ${fm(p.total)}, 하루 목표 ${fm(goal)}을 채웠어요`;
}

const FOCUS_LABEL = ['', '거의 못 함', '자꾸 흐트러짐', '보통', '잘 됨', '아주 잘 됨'];
function focusSelect(sel: number | null | undefined, aria = '') {
  return `<select name="focus"${aria ? ` aria-label="${aria}"` : ''}><option value="">고르지 않음</option>${[5, 4, 3, 2, 1].map((v) => `<option value="${v}" ${sel === v ? 'selected' : ''}>${v} ${FOCUS_LABEL[v]}</option>`).join('')}</select>`;
}

/** 방해 요소 고르기 (폼 안에서 여러 개) */
function distrChips(sel?: Distraction[]) {
  return `<fieldset class="gr-distr"><legend>방해한 것 (선택)</legend><div class="gr-chips">${DISTRACTIONS.map((d) => `<label class="gr-chip gr-distr-chip"><input type="checkbox" name="distr" value="${d}" ${sel?.includes(d) ? 'checked' : ''}>${DISTRACTION_LABEL[d]}</label>`).join('')}</div></fieldset>`;
}

/** 타이머로 막 적은 공부의 집중도를 묻는다 */
function focusAskCard(g: GrowthData, ui: UIState) {
  const ask = ui.askFocus;
  if (!ask?.length) return '';
  const list = ask.map((a) => (g.sessions[a.date] || []).find((x) => x.id === a.id)).filter((x) => x != null);
  if (!list.length) return '';
  const min = list.reduce((a, x) => a + x.minutes, 0);
  const sel = list[0].distractions || [];
  return `
    <section class="hl-card gr-focus-ask">
      <div class="hl-head"><h2>${icon('brain')}방금 ${fm(min)}, 집중은 어땠나요?</h2><button class="hl-link" data-gact="focus-skip">건너뛰기</button></div>
      <div class="gr-distr-ask"><span class="lbl">방해한 게 있었다면 먼저 골라 주세요 (선택)</span>
        <div class="gr-chips" role="group" aria-label="방해한 것">${DISTRACTIONS.map((d) => `<button type="button" class="gr-chip ${sel.includes(d) ? 'on' : ''}" data-gact="distr-toggle" data-v="${d}" aria-pressed="${sel.includes(d)}">${DISTRACTION_LABEL[d]}</button>`).join('')}</div>
      </div>
      <div class="gr-focus-pick" role="group" aria-label="집중도 1~5">${[1, 2, 3, 4, 5].map((v) => `<button class="gr-chip" data-gact="focus-rate" data-v="${v}" aria-label="${v}점, ${FOCUS_LABEL[v]}"><b>${v}</b></button>`).join('')}</div>
      <p class="hl-hint top0">1 거의 못 함, 5 아주 잘 됨. 쌓이면 언제 집중이 잘 되는지 알려 드려요.</p>
    </section>`;
}

function todaySummary(g: GrowthData, today: string) {
  const min = A.minutesOn(g, today);
  const goal = g.profile.dailyMin;
  const st = A.streak(g, today);
  const ws = D.weekStart(today);
  const week = A.minutesBetween(g, ws, today);
  const lastWeek = A.minutesBetween(g, D.add(ws, -7), D.add(today, -7));
  const diff = week - lastWeek;
  return `
    <section class="hl-card gr-summary">
      ${ring(Math.min(1, min / goal), 92, 9, { label: `<b>${fm(min)}</b><small>/ ${fm(goal)}</small>`, cls: 'gr-ring' })}
      <dl class="gr-sum-facts">
        <div><dt>${icon('flame')}연속</dt><dd>${st.current}일</dd>${st.current && !st.alive ? '<span class="gr-sum-note">오늘 하면 이어져요</span>' : ''}</div>
        <div><dt>${icon('calendar')}이번 주</dt><dd>${fm(week)}</dd>${lastWeek || week ? `<span class="gr-sum-note">지난주 대비 ${diff >= 0 ? '+' : '−'}${fm(Math.abs(diff))}</span>` : ''}</div>
        <div><dt>${icon('medal')}최고 기록</dt><dd>${st.best ? `${st.best}일 연속` : '아직 없어요'}</dd></div>
      </dl>
    </section>`;
}

function ddayCard(g: GrowthData, today: string) {
  const list = g.goals.filter((x) => x.status === 'active' && x.date && x.date >= today).sort((a, b) => (a.date! < b.date! ? -1 : 1)).slice(0, 3);
  if (!list.length) return '';
  const title = list.every((x) => x.kind === 'exam') ? '다가오는 시험' : '다가오는 목표';
  return `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('flag')}${title}</h2><button class="hl-link" data-gact="tab" data-tab="goals">전체</button></div>
      <ul class="gr-ddays">
        ${list.map((x) => {
          const f = A.goalForecast(g, x, today, 400);
          const todayMin = A.minutesOn(g, today, x.subjectId);
          const need = f.needPerDay;
          const pc = x.weeklyHours ? P.examPace(g, x, today) : null;
          if (pc?.weekTargetMin) {
            return `
          <li>
            <span class="gr-dday ${D.diff(today, x.date!) <= 7 ? 'hot' : ''}">${dday(x.date!, today)}</span>
            <span class="tx"><b>${esc(x.name)}</b>
              <small>이번 주 ${fm(pc.weekMin)} / ${fm(pc.weekTargetMin)}${pc.status === 'done' ? ' (채웠어요)' : pc.status === 'behind' ? ' (밀렸어요)' : ''}</small></span>
          </li>`;
          }
          return `
          <li>
            <span class="gr-dday ${D.diff(today, x.date!) <= 7 ? 'hot' : ''}">${dday(x.date!, today)}</span>
            <span class="tx"><b>${esc(x.name)}</b>
              <small>${need != null ? `하루 ${fm(need)} 필요, 오늘 ${fm(todayMin)}${todayMin >= need ? ' (충분해요)' : ''}` : f.status === 'done' ? '목표 시간을 다 채웠어요' : `${D.full(x.date!)}`}</small></span>
          </li>`;
        }).join('')}
      </ul>
    </section>`;
}

export const DAY_SETS: Record<string, number[]> = { daily: [0, 1, 2, 3, 4, 5, 6], weekdays: [1, 2, 3, 4, 5], weekend: [0, 6] };
function daysLabel(days: number[]) {
  const k = days.join('');
  if (k === '0123456') return '매일';
  if (k === '12345') return '평일';
  if (k === '06') return '주말';
  return days.map((d) => D.DOW[d]).join(', ');
}

function planRow(g: GrowthData, x: PlanItem, today: string) {
  const r = x.rid ? g.routines.find((y) => y.id === x.rid) : null;
  const run = r ? A.routineStreak(g, r, today) : 0;
  return `
        <li class="${x.done ? 'done' : ''}">
          <button class="gr-check" data-gact="plan-toggle" data-id="${x.id}" aria-pressed="${x.done}" aria-label="${esc(x.text)} ${x.done ? '완료 취소' : '완료'}">${x.done ? icon('check') : ''}</button>
          <span class="tx">${x.subjectId ? dot(g, x.subjectId) : ''}${esc(x.text)}${r ? `<span class="gr-rep" title="반복">${icon('repeat')}${daysLabel(r.days)}${run >= 2 ? `, ${run}번 연속` : ''}</span>` : ''}</span>
          ${r && !x.done ? `<button class="hl-icon-btn ghost sm" data-gact="routine-skip" data-id="${r.id}" aria-label="오늘만 빼기" title="오늘만 빼기">${icon('pause')}</button>` : ''}
          ${r ? `<button class="hl-icon-btn ghost sm" data-gact="routine-stop" data-id="${r.id}" aria-label="반복 그만하기">${icon('close')}</button>`
            : x.rid ? '' : `<button class="hl-icon-btn ghost sm danger" data-gact="plan-del" data-id="${x.id}" aria-label="삭제">${icon('close')}</button>`}
        </li>`;
}

function plansCard(g: GrowthData, today: string) {
  const items = A.todayPlans(g, today);
  const carry = A.carryOver(g, today);
  const done = items.filter((x) => x.done).length;
  const subs = activeSubjects(g).length;
  return `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('list')}오늘 할 공부</h2>${items.length ? `<span class="hl-muted">${done}/${items.length}</span>` : ''}</div>
      ${items.length ? `<ul class="gr-plans">${items.map((x) => planRow(g, x, today)).join('')}</ul>` : ''}
      <form class="gr-plan-form wrap" data-gform="plan">
        <input name="text" maxlength="60" placeholder="할 일 추가 (예: 기출 1회)" aria-label="할 일" autocomplete="off" enterkeyhint="done">
        <button class="hl-btn primary sm" aria-label="추가">${icon('plus')}</button>
        <div class="gr-plan-opts">
          ${subs ? subjectSelect(g, 'subject', null) : ''}
          <select name="repeat" aria-label="반복"><option value="">오늘만</option><option value="daily">매일 반복</option><option value="weekdays">평일마다</option><option value="weekend">주말마다</option></select>
        </div>
      </form>
      ${carry ? `<button class="hl-link" data-gact="carry">${D.short(carry.from)}에 못 끝낸 ${carry.items.length}개 가져오기</button>` : ''}
    </section>`;
}

function sessionsList(g: GrowthData, date: string, title = '오늘 기록', editing: string | null = null) {
  const list = g.sessions[date] || [];
  if (!list.length) return '';
  return `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('check')}${title}</h2><span class="hl-muted">${fm(A.minutesOn(g, date))}</span></div>
      <ul class="gr-sessions">${list.map((s) => s.id === editing ? `
        <li class="editing"><form class="gr-sess-form" data-gform="session-edit" data-date="${date}" data-id="${s.id}">
          ${subjectSelect(g, 'subject', s.subjectId).replace('<select name="subject">', '<select name="subject" aria-label="과목">')}
          <label class="gr-sess-min"><input name="minutes" type="number" inputmode="numeric" min="1" max="1440" step="1" required value="${s.minutes}" aria-label="공부한 분">분</label>
          <input name="note" maxlength="60" value="${esc(s.note || '')}" placeholder="메모 (선택)" aria-label="메모" autocomplete="off">
          <label class="gr-sess-lbl">집중도${focusSelect(s.focus)}</label>
          ${distrChips(s.distractions)}
          <div class="gr-sess-btns"><button class="hl-btn sm primary">저장</button><button type="button" class="hl-btn sm" data-gact="session-edit-cancel">취소</button></div>
        </form></li>` : `
        <li>${dot(g, s.subjectId)}<span class="tx"><b>${esc(subjName(g, s.subjectId))}</b>${s.note ? ` <small>${esc(s.note)}</small>` : ''}${s.distractions?.length ? ` <small class="gr-distr-tx">방해: ${DS.distrText(s.distractions)}</small>` : ''}</span>
          ${s.focus ? `<span class="gr-fc" title="집중도 ${s.focus}, ${FOCUS_LABEL[s.focus]}">집중 ${s.focus}</span>` : ''}<span class="when">${s.at || ''}</span><span class="min">${fm(s.minutes)}</span>
          <button class="hl-icon-btn ghost sm" data-gact="session-edit" data-id="${s.id}" aria-label="기록 고치기">${icon('edit')}</button>
          <button class="hl-icon-btn ghost sm danger" data-gact="session-del" data-date="${date}" data-id="${s.id}" aria-label="기록 삭제">${icon('trash')}</button></li>`).join('')}</ul>
    </section>`;
}

function readingNow(g: GrowthData, today: string) {
  const list = g.books.filter((b) => b.status === 'reading');
  if (!list.length) return '';
  return `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('book')}읽고 있는 책</h2><button class="hl-link" data-gact="tab" data-tab="books">서재</button></div>
      ${list.map((b) => pageForm(b, today)).join('')}
    </section>`;
}

function pageForm(b: Book, today: string, main = false) {
  const r = b.totalPages ? b.page / b.totalPages : null;
  const eta = A.bookEta(b, today);
  return `
    <div class="gr-reading">
      <div class="gr-book-title"><b>${esc(b.title)}</b>${b.author ? ` <span class="hl-muted">${esc(b.author)}</span>` : ''}</div>
      ${r != null ? `<div class="hl-meter"><span style="width:${Math.min(100, r * 100)}%"></span></div>` : ''}
      <div class="gr-book-meta">${b.page}${b.totalPages ? ` / ${b.totalPages}쪽 (${pct(r!)})` : '쪽'}${eta ? `, 지금 속도면 ${D.short(eta)}에 다 읽어요` : ''}</div>
      <form class="gr-page-form" data-gform="page" data-id="${b.id}">
        <input name="page" type="number" inputmode="numeric" enterkeyhint="done" min="0" ${b.totalPages ? `max="${b.totalPages}"` : ''} placeholder="${b.page}" aria-label="${esc(b.title)} 어디까지 읽었나요 (쪽)">
        <button class="hl-btn sm ${main ? 'primary' : 'tonal'}">쪽수 기록</button>
      </form>
    </div>`;
}

export function viewToday(g: GrowthData, ui: UIState, timer: Timer | null) {
  const t = D.today();
  // 매일 하는 일(재기, 할 일, 복습)을 위에, 보는 정보는 아래에
  return [onboarding(g), timerCard(g, ui, timer), focusAskCard(g, ui), todaySummary(g, t), plansCard(g, t), reviewTodayCard(g, t), englishTodayCard(g.english, t), coursesToday(g, t), weeklyNudge(g, t), ddayCard(g, t), sessionsList(g, t, '오늘 기록', ui.editingSession), readingNow(g, t)].join('');
}

/** 금, 토, 일요일에 이번 주 회고가 비어 있으면 한 줄로 권한다 */
export function wantsWeeklyNudge(g: GrowthData, today: string) {
  const dow = D.dow(today);
  if (dow !== 5 && dow !== 6 && dow !== 0) return false;
  const ws = D.weekStart(today);
  return !g.reviews[ws] && A.minutesBetween(g, ws, today) > 0;
}

function weeklyNudge(g: GrowthData, today: string) {
  if (!wantsWeeklyNudge(g, today)) return '';
  return `
    <section class="hl-card gr-nudge">
      <span class="tx">${icon('pen')}<span>이번 주 공부를 한 줄로 돌아볼까요?</span></span>
      <button class="hl-btn sm" data-gact="write-review">쓰기</button>
    </section>`;
}

// ═════════ 기록 ═════════

export function viewRecords(g: GrowthData, ui: UIState) {
  const t = D.today();
  const due = C.reviewQueue(g, t).length;
  const seg = `<div class="hl-seg" role="group" aria-label="기록 종류">${([['study', '공부 기록', ''], ['cards', '복습 카드', due ? `<span class="gr-seg-n">${due}</span>` : '']] as const)
    .map(([k, l, n]) => `<button class="hl-seg-btn ${ui.recView === k ? 'on' : ''}" data-gact="rec-view" data-v="${k}" aria-pressed="${ui.recView === k}">${l}${n}</button>`).join('')}</div>`;
  if (ui.recView === 'cards') return seg + viewCards(g, ui, t);
  return seg + viewStudy(g, ui, t);
}

function viewStudy(g: GrowthData, ui: UIState, t: string) {
  const { first, last } = D.monthBounds(ui.month);
  const lead = (D.dow(first) + 6) % 7;
  const cells: string[] = [];
  for (let i = 0; i < lead; i++) cells.push('<span class="cal-cell out"></span>');
  for (const d of D.range(first, last)) {
    const m = A.minutesOn(g, d);
    const future = d > t;
    cells.push(`<button class="cal-cell l${future ? 0 : A.heatLevel(m, g.profile.dailyMin)} ${d === t ? 'is-today' : ''} ${d === ui.selDay ? 'sel' : ''}" data-gact="sel-day" data-date="${d}" ${future ? 'disabled' : ''} aria-label="${D.label(d)} ${m ? fm(m) : '기록 없음'}">
      <span class="cal-num">${D.parse(d).getDate()}</span><span class="cal-w">${m ? `${Math.round(m)}분` : ''}</span></button>`);
  }
  const monthMin = A.minutesBetween(g, first, last);
  const studied = D.range(first, last < t ? last : t).filter((d) => A.minutesOn(g, d) > 0).length;
  const sel = ui.selDay;
  const recent = Object.keys(g.sessions).sort().reverse().slice(0, ui.recordLimit);
  return `
    <section class="hl-card">
      <div class="hl-strip-head">
        <button class="hl-icon-btn" data-gact="month" data-n="-1" aria-label="이전 달">${icon('left')}</button>
        <div class="hl-strip-title"><strong>${ui.month.slice(0, 4)}년 ${+ui.month.slice(5)}월</strong></div>
        <button class="hl-icon-btn" data-gact="month" data-n="1" aria-label="다음 달" ${ui.month >= t.slice(0, 7) ? 'disabled' : ''}>${icon('right')}</button>
      </div>
      <p class="hl-hint top0 gr-month-sum">공부한 날 ${studied}일, 모두 ${fm(monthMin)}</p>
      <div class="hl-cal">${['월', '화', '수', '목', '금', '토', '일'].map((x, i) => `<span class="cal-dow ${i === 6 ? 'sun' : i === 5 ? 'sat' : ''}">${x}</span>`).join('')}${cells.join('')}</div>
      <div class="hl-cal-legend"><span>적게</span>${[0, 1, 2, 3, 4].map((l) => `<i class="sw l${l}"></i>`).join('')}<span>목표 이상</span></div>
    </section>
    <div id="gr-day-detail">${sel ? sessionsList(g, sel, `${D.label(sel)} 기록`, ui.editingSession) || `<section class="hl-card">${emptyState({ compact: true, icon: icon('timer'), title: `${D.label(sel)}에는 기록이 없어요` })}</section>` : ''}</div>
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('list')}최근 기록</h2></div>
      ${recent.length ? `<ul class="hl-rec-list">${recent.map((d) => `
        <li><button class="hl-rec gr-rec${d === sel ? ' sel' : ''}" data-gact="sel-day" data-date="${d}" aria-pressed="${d === sel}">
          <span class="d">${D.full(d)}</span>
          <span class="subs">${[...new Set(g.sessions[d].map((s) => s.subjectId))].map((id) => `<span class="sj">${dot(g, id)}${esc(subjName(g, id))}</span>`).join(' ')}</span>
          <span class="w">${fm(A.minutesOn(g, d))}</span></button></li>`).join('')}</ul>
        ${Object.keys(g.sessions).length > recent.length ? `<button class="hl-btn block" data-gact="more-records">더 보기</button>` : ''}`
        : emptyState({ compact: true, icon: icon('list'), title: '아직 기록이 없어요', body: '오늘 탭의 타이머로 시작해 보세요.' })}
    </section>`;
}

// ═════════ 통계 ═════════

export function viewStats(g: GrowthData, ui: UIState, links: A.GrowthLink[]) {
  const t = D.today();
  const start = D.add(t, -(ui.range - 1));
  const total = A.minutesBetween(g, start, t);
  const days = D.range(start, t);
  const mins = days.map((d) => A.minutesOn(g, d));
  const studied = mins.filter((m) => m > 0).length;
  const hit = mins.filter((m) => m >= g.profile.dailyMin).length;
  const st = A.streak(g, t);
  const prevTotal = A.minutesBetween(g, D.add(start, -ui.range), D.add(start, -1));
  const subs = A.subjectBreakdown(g, start, t);
  const wk = A.weekdayAvg(g, start, t);
  const wkMax = Math.max(1, ...wk);
  const best = A.bestHours(g, start, t);
  const ws = D.weekStart(t);
  // 기간 안에 기록이 하나도 없으면 0으로 가득한 숫자판 대신 안내 한 장
  const ever = Object.values(g.sessions).some((l) => l.length);
  const emptyStats = `
    <section class="hl-card"><div class="hl-empty-state">${icon('chart', 'big')}
      <p>${ever ? `<b>최근 ${ui.range}일엔 공부 기록이 없어요</b><br>기간을 늘려 보거나 오늘 타이머를 켜 보세요.` : '<b>아직 공부 기록이 없어요</b><br>오늘 탭에서 타이머를 켜면 여기에 쌓여요.'}</p>
      <button type="button" class="hl-btn primary" data-gact="tab" data-tab="today">${icon('timer')}타이머 켜러 가기</button>
    </div></section>`;
  const seg = ([7, 30, 90] as const).map((r) => `<button class="hl-seg-btn ${ui.range === r ? 'on' : ''}" data-gact="range" data-v="${r}" aria-pressed="${ui.range === r}">${r}일</button>`).join('');
  return `
    <div class="hl-seg" role="group" aria-label="기간">${seg}</div>
    ${total ? `
    <div class="hl-tiles">
      <div class="hl-tile"><span class="t-label">${icon('timer')}모두</span><span class="t-value">${fm(total)}</span><span class="t-sub">${prevTotal ? `앞 ${ui.range}일보다 ${total >= prevTotal ? '+' : '−'}${fm(Math.abs(total - prevTotal))}` : '비교할 기록이 없어요'}</span></div>
      <div class="hl-tile"><span class="t-label">${icon('chart')}하루 평균</span><span class="t-value">${fm(total / ui.range)}</span><span class="t-sub">공부한 날만 ${studied ? fm(total / studied) : '—'}</span></div>
      <div class="hl-tile"><span class="t-label">${icon('target')}목표 달성</span><span class="t-value">${hit}<small>일</small></span><span class="t-sub">공부한 날 ${studied}일</span></div>
      <div class="hl-tile hot"><span class="t-label">${icon('flame', 'flame')}연속</span><span class="t-value">${st.current}<small>일</small></span><span class="t-sub">최고 ${st.best}일</span></div>
    </div>
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('chart')}하루 공부 시간</h2></div>
      ${barChart(days, mins, g.profile.dailyMin)}
      <div class="hl-legend"><span><i class="hl-key gr-key"></i>공부 시간</span><span><i class="hl-key goal"></i>하루 목표 ${fm(g.profile.dailyMin)}</span></div>
    </section>
` : emptyStats}
    ${memoryCard(g, t)}
    ${subs.length ? `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('cap')}과목별</h2></div>
      <ul class="hl-meters">${subs.map((s) => `
        <li><div class="m-head"><span class="m-name">${dot(g, s.subjectId)}${esc(subjName(g, s.subjectId))}</span><span>${fm(s.minutes)} <span class="hl-muted">${pct(s.minutes / Math.max(1, total))}</span></span></div>
        <div class="hl-meter"><span class="gr-bar c${subjOf(g, s.subjectId)?.color ?? 'x'}" style="width:${(s.minutes / subs[0].minutes) * 100}%"></span></div></li>`).join('')}</ul>
    </section>` : ''}
    ${total ? `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('calendar')}요일별 평균</h2></div>
      <div class="gr-wk" role="img" aria-label="요일별 하루 평균 공부 시간: ${wk.map((m, i) => `${'월화수목금토일'[i]} ${fm(Math.round(m))}`).join(', ')}">${wk.map((m, i) => `<div class="col"><span class="v">${m >= 1 ? `${Math.round(m)}분` : ''}</span><span class="b" style="height:${(m / wkMax) * 100}%"></span><span class="l">${'월화수목금토일'[i]}</span></div>`).join('')}</div>
      <p class="hl-hint">${weekdayNote(wk)}${best ? ` 타이머 기록으로 보면 <b>${best.hour}시~${(best.hour + 2) % 24}시</b>에 가장 많이 했어요 (${pct(best.share)}).` : ''}</p>
    </section>` : ''}
    ${focusCard(g, start, t)}
    ${distractionCard(g, t)}
    ${links.length ? `
    <section class="hl-card hl-insights hl-moneylink">
      <div class="hl-head"><h2>${icon('link')}잠, 돈과 함께 보기</h2></div>
      <ul>${links.map((l) => `<li class="${l.tone || ''}"><span><b>${esc(l.title)}</b>${esc(l.text)}</span></li>`).join('')}</ul>
    </section>` : ''}
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('pen')}이번 주 돌아보기</h2><span class="hl-muted">${D.short(ws)} ~ ${D.short(D.add(ws, 6))}</span></div>
      <textarea class="hl-note" id="gr-review-text" data-gact="review" data-week="${ws}" maxlength="1000" aria-label="이번 주 회고" aria-describedby="gr-review-st" placeholder="잘한 것, 아쉬운 것, 다음 주에 바꿀 것 한 가지">${esc(g.reviews[ws] || '')}</textarea>
      <p class="hl-hint top0 gr-review-st" id="gr-review-st" aria-live="polite">${g.reviews[ws] ? '저장돼 있어요. 고치면 바로 저장돼요.' : '쓰는 대로 저장돼요.'}</p>
      ${pastReviews(g, ws)}
    </section>`;
}

function focusCard(g: GrowthData, start: string, end: string) {
  const f = F.focusInsight(g, start, end);
  if (!f.rated) return '';
  const hint = f.best && f.worst
    ? `<b>${f.best.label}</b>에 집중이 가장 잘 돼요 (${F.focusText(f.best.avg)}). ${f.worst.label}보다 ${F.focusText(f.best.avg - f.worst.avg)}점 높아요. 어려운 공부는 ${f.best.label}에 해 보세요.`
    : f.buckets.length >= 2 ? '시간대마다 집중도가 비슷해요.'
      : `한 시간대에 ${F.FOCUS_MIN_N}번 이상 쌓이면 시간대별로 견줘 드려요.`;
  return `
    <section class="hl-card gr-focus-stat">
      <div class="hl-head"><h2>${icon('brain')}집중도</h2><span class="hl-muted">기록 ${f.rated}번</span></div>
      <div class="gr-goal-nums"><b>${F.focusText(f.avg!)}</b> / 5 <span class="hl-muted">평균</span></div>
      ${f.buckets.length ? `<ul class="hl-meters">${f.buckets.map((b) => `
        <li><div class="m-head"><span class="m-name">${b.label}</span><span>평균 ${F.focusText(b.avg)}점 <span class="hl-muted">${b.n}번</span></span></div>
        <div class="hl-meter"><span class="${f.best?.key === b.key ? 'good' : ''}" style="width:${(b.avg / 5) * 100}%"></span></div></li>`).join('')}</ul>` : ''}
      <p class="hl-hint">${hint} 시작 시각이 있는 기록만 시간대로 나눠요.</p>
    </section>`;
}

/** 방해 요소: 최근 30일 */
function distractionCard(g: GrowthData, today: string) {
  const d = DS.distractionInsight(g, D.add(today, -29), today);
  if (!d.tagged) return '';
  const max = Math.max(1, ...d.top.map((x) => x.n));
  let phone = `<p class="hl-hint">휴대폰을 고른 공부와 고르지 않은 공부에 집중도가 각각 ${DS.DISTR_MIN_N}번 이상 쌓이면 집중도를 견줘 드려요.</p>`;
  if (d.phone) {
    const gap = d.phone.without.avg - d.phone.with.avg;
    const note = gap >= DS.DISTR_GAP - 1e-9
      ? `휴대폰이 방해한 공부는 집중도가 <b>${F.focusText(gap)}점</b> 낮아요. 공부할 땐 휴대폰을 멀리 두어 보세요.`
      : gap <= -(DS.DISTR_GAP - 1e-9) ? '휴대폰을 골랐을 때도 집중도가 낮지 않았어요.' : '휴대폰이 있을 때와 없을 때 집중도가 비슷해요.';
    phone = `
      <div class="lbl gr-distr-lbl">휴대폰과 집중도</div>
      <ul class="hl-meters">
        <li><div class="m-head"><span class="m-name">휴대폰 있을 때</span><span>평균 ${F.focusText(d.phone.with.avg)}점 <span class="hl-muted">${d.phone.with.n}번</span></span></div>
        <div class="hl-meter"><span class="warn" style="width:${(d.phone.with.avg / 5) * 100}%"></span></div></li>
        <li><div class="m-head"><span class="m-name">휴대폰 없을 때</span><span>평균 ${F.focusText(d.phone.without.avg)}점 <span class="hl-muted">${d.phone.without.n}번</span></span></div>
        <div class="hl-meter"><span class="good" style="width:${(d.phone.without.avg / 5) * 100}%"></span></div></li>
      </ul>
      <p class="hl-hint">${note}</p>`;
  }
  return `
    <section class="hl-card gr-distr-stat">
      <div class="hl-head"><h2>${icon('pausec')}공부 방해 요소</h2><span class="hl-muted">최근 30일, 기록 ${d.tagged}번</span></div>
      <ul class="hl-meters">${d.top.slice(0, 4).map((x, i) => `
        <li><div class="m-head"><span class="m-name">${x.label}</span><span>${x.n}번</span></div>
        <div class="hl-meter"><span style="width:${(x.n / max) * 100}%"></span></div></li>`).join('')}</ul>
      ${phone}
    </section>`;
}

/** 좁은 자리용 짧은 시간: 1.5시간, 40분 */
export function shortMin(m: number) {
  const r = Math.round(m);
  return r >= 60 ? `${(r / 60).toFixed(1).replace(/\.0$/, '')}시간` : `${r}분`;
}

function weekdayNote(wk: number[]) {
  const order = wk.map((m, i) => [m, i] as const).sort((a, b) => b[0] - a[0]);
  if (order[0][0] <= 0) return '';
  const names = '월화수목금토일';
  const top = names[order[0][1]];
  const low = order[6][0] < order[0][0] * 0.35 ? names[order[6][1]] : null;
  return `${top}요일에 가장 많이 해요.${low ? ` ${low}요일은 적은 편이에요.` : ''}`;
}

function pastReviews(g: GrowthData, ws: string) {
  const past = Object.keys(g.reviews).filter((k) => k < ws).sort().reverse().slice(0, 4);
  if (!past.length) return '';
  return `<details class="gr-past"><summary>지난 회고 ${past.length}개</summary>${past.map((k) => `<div class="gr-past-item"><b>${D.short(k)} 주</b><p>${esc(g.reviews[k])}</p></div>`).join('')}</details>`;
}

function barChart(days: string[], mins: number[], goal: number) {
  const W = 320, H = 120, pad = 18;
  const n = days.length;
  const max = Math.max(goal * 1.15, ...mins, 1);
  const bw = (W - 4) / n;
  const y = (v: number) => H - pad - (v / max) * (H - pad - 6);
  const bars = mins.map((m, i) => (m > 0 ? `<rect class="gr-b ${m >= goal ? 'hit' : ''}" x="${(2 + i * bw + bw * 0.15).toFixed(1)}" y="${y(m).toFixed(1)}" width="${Math.max(1, bw * 0.7).toFixed(1)}" height="${(H - pad - y(m)).toFixed(1)}" rx="${Math.min(3, bw * 0.3).toFixed(1)}"><title>${D.label(days[i])} ${fm(m)}</title></rect>` : '')).join('');
  const step = n <= 7 ? 1 : n <= 30 ? 7 : 30;
  const labels = days.map((d, i) => ((n - 1 - i) % step === 0 ? `<text class="axis" x="${(2 + i * bw + bw / 2).toFixed(1)}" y="${H - 3}" text-anchor="middle">${n <= 7 ? '월화수목금토일'[(D.dow(d) + 6) % 7] : D.short(d)}</text>` : '')).join('');
  return `<div class="hl-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="하루 공부 시간 막대 그래프">
    <line class="grid" x1="0" x2="${W}" y1="${H - pad}" y2="${H - pad}"/>
    ${bars}<line class="goal-line" x1="0" x2="${W}" y1="${y(goal).toFixed(1)}" y2="${y(goal).toFixed(1)}"/>${labels}</svg></div>`;
}

// ═════════ 목표 ═════════

const KIND_LABEL = { exam: '시험, 자격증', hours: '공부 시간', custom: '기타 목표' } as const;
const KIND_TAG = { exam: '시험 준비', hours: '공부 시간 목표', custom: '목표' } as const;
/** 확률: 0%, 100%로 단정하지 않는다 */
const prob = (p: number) => (p < 0.01 ? '1% 미만' : p > 0.99 ? '99% 이상' : pct(p));
const STATUS_LABEL = { passed: '합격', failed: '불합격', done: '완료', dropped: '그만둠', active: '진행 중' } as const;

function goalCard(g: GrowthData, x: Goal, today: string, ui: UIState) {
  const f = A.goalForecast(g, x, today);
  const tone = { done: 'good', good: 'good', tight: 'warn', behind: 'bad', over: 'warn', none: '' }[f.status];
  const verdict = {
    done: '목표 시간을 다 채웠어요.',
    good: '공부 시간은 지금처럼만 하면 넉넉해요.',
    tight: '공부 시간이 지금 속도로는 빠듯해요. 하루 조금씩 더 해 보세요.',
    behind: '공부 시간이 지금 속도로는 목표에 모자라요. 목표 시간이나 하루 계획을 다시 잡아 볼까요?',
    over: '시험일이 됐어요. 결과를 남겨 주세요.',
    none: '',
  }[f.status];
  const stepsDone = x.steps.filter((s) => s.done).length;
  const facts = [
    x.date ? `<div><dt>${x.kind === 'exam' ? '시험일' : '마감'}</dt><dd>${D.full(x.date)}</dd></div>` : '',
    f.needPerDay != null ? `<div><dt>하루에 필요한 시간</dt><dd>${fm(f.needPerDay)}</dd></div>` : '',
    f.pace != null ? `<div><dt>최근 4주 하루 평균</dt><dd>${fm(f.pace)}</dd></div>` : '',
    f.p != null ? `<div><dt>목표 시간을 채울 확률</dt><dd class="gr-p ${tone}">${prob(f.p)}</dd></div>` : '',
    f.eta && f.status !== 'done' ? `<div><dt>지금 속도로 다 채우는 날</dt><dd>${D.full(f.eta)}${x.date && f.eta >= x.date ? ' <span class="hl-muted">시험 뒤</span>' : ''}</dd></div>` : '',
  ].join('');
  return `
    <section class="hl-card gr-goal">
      <div class="hl-head">
        <div><span class="gr-kind">${KIND_TAG[x.kind]}${x.subjectId ? `, ${esc(subjName(g, x.subjectId))} 과목` : ''}</span><h2 class="gr-goal-name">${esc(x.name)}</h2></div>
        ${x.date ? `<span class="gr-dday ${D.diff(today, x.date) <= 7 ? 'hot' : ''}">${dday(x.date, today)}</span>` : ''}
      </div>
      ${f.targetMin ? `
        <div class="hl-meter"><span class="${tone}" style="width:${Math.min(100, (f.studiedMin / f.targetMin) * 100)}%"></span></div>
        <div class="gr-goal-nums"><b>${fm(f.studiedMin)}</b> / ${fm(f.targetMin)}${f.band ? `<span class="hl-muted">시험 전날까지 ${fm(f.band[0])}~${fm(f.band[1])} 예상</span>` : ''}</div>` : `<div class="gr-goal-nums">지금까지 <b>${fm(f.studiedMin)}</b> 공부했어요</div>`}
      ${verdict ? `<p class="gr-verdict ${tone}">${verdict}</p>` : ''}
      ${facts ? `<details class="gr-more" data-k="more-${x.id}"><summary>공부 시간 자세히</summary><dl class="hl-facts">${facts}</dl>
      ${f.targetMin && f.pace == null ? `<p class="hl-hint">1주일쯤 기록이 쌓이면 달성 확률을 계산해 드려요.</p>` : ''}
      </details>` : ''}
      ${x.kind !== 'custom' ? paceSection(g, x, today) : ''}
      ${x.kind === 'exam' ? scoreSection(g, x, today, ui.scoresOpen === x.id, ui.editingScore) : ''}
      ${x.kind === 'exam' ? syllabusSection(x, today) : ''}
      <div class="gr-steps">
        <div class="lbl">단계${x.steps.length ? ` ${stepsDone}/${x.steps.length}` : ''}</div>
        <ul>${x.steps.map((s) => `<li class="${s.done ? 'done' : ''}"><button class="gr-check" data-gact="step-toggle" data-goal="${x.id}" data-id="${s.id}" aria-pressed="${s.done}" aria-label="${esc(s.text)}">${s.done ? icon('check') : ''}</button><span class="tx">${esc(s.text)}</span><button class="hl-icon-btn ghost sm danger" data-gact="step-del" data-goal="${x.id}" data-id="${s.id}" aria-label="단계 삭제">${icon('close')}</button></li>`).join('')}</ul>
        <form class="gr-plan-form" data-gform="step" data-goal="${x.id}"><input name="text" maxlength="40" enterkeyhint="done" placeholder="${x.kind === 'exam' ? '예: 필기 접수, 기출 5회독, 실기' : '예: 1단원 끝내기'}" aria-label="단계 추가" autocomplete="off"><button class="hl-btn sm" aria-label="단계 추가">${icon('plus')}</button></form>
      </div>
      ${goalActions(x, today)}
    </section>`;
}

// ═════════ 단원별 회독 ═════════

function roundPlanText(x: Goal, list: Chapter[], cv: SY.Coverage, today: string) {
  const p = x.date ? SY.roundPlan(list, x.date, today) : null;
  if (!p) return '';
  if (p.kind === 'plan') {
    const tail = p.level === 1 ? '모든 단원을 한 번은 볼 수 있어요' : '한 번 더 돌릴 수 있어요';
    return `<p class="gr-verdict">시험까지 ${p.days}일, 하루 <b>${p.perDay}단원</b>씩 보면 ${tail}. <span class="hl-muted">${p.level}회독까지 ${p.left}단원 남았어요.</span></p>`;
  }
  if (p.kind === 'today') return `<p class="gr-verdict">오늘이 시험날이에요. ${cv.hard ? '어려운 단원만 가볍게 훑어보세요.' : '다음에 볼 단원부터 가볍게 훑어보세요.'}</p>`;
  if (p.kind === 'max') return `<p class="gr-verdict good">모든 단원을 ${ROUNDS_MAX}회독 했어요. 정말 많이 봤어요!</p>`;
  return '';
}

function chapterRow(x: Goal, c: Chapter) {
  return `
          <li class="${c.hard ? 'hard' : ''}">
            <button type="button" class="gr-ch" data-gact="ch-plus" data-goal="${x.id}" data-id="${c.id}" aria-label="${esc(c.name)}, ${c.rounds}회독. 누르면 1회독 더해요"><span class="n">${esc(c.name)}</span><span class="gr-ch-r r${Math.min(3, c.rounds)}">${c.rounds}회독</span></button>
            <button type="button" class="hl-icon-btn ghost sm gr-ch-minus" data-gact="ch-minus" data-goal="${x.id}" data-id="${c.id}" aria-label="${esc(c.name)} 1회독 빼기" ${c.rounds ? '' : 'disabled'}>−</button>
            <button type="button" class="hl-icon-btn ghost sm gr-ch-hard ${c.hard ? 'on' : ''}" data-gact="ch-hard" data-goal="${x.id}" data-id="${c.id}" aria-pressed="${!!c.hard}" aria-label="${esc(c.name)} 어려운 단원">${icon('star')}</button>
            <button type="button" class="hl-icon-btn ghost sm danger" data-gact="ch-del" data-goal="${x.id}" data-id="${c.id}" aria-label="${esc(c.name)} 단원 삭제">${icon('close')}</button>
          </li>`;
}

function chapterForm(x: Goal, n: number) {
  if (n >= CHAPTER_MAX) return `<p class="hl-hint">단원은 ${CHAPTER_MAX}개까지 넣을 수 있어요.</p>`;
  return `
        <form class="gr-ch-form" data-gform="chapters" data-goal="${x.id}">
          <textarea name="names" rows="3" maxlength="12000" placeholder="한 줄에 한 단원씩 적거나 목차를 붙여 넣어 주세요&#10;예: 1장 요구사항 확인&#10;2장 데이터 입출력 구현" aria-label="단원 이름, 한 줄에 하나"></textarea>
          <button class="hl-btn sm">${icon('plus')}단원 추가</button>
        </form>`;
}

function syllabusSection(x: Goal, today: string) {
  const list = x.chapters || [];
  if (!list.length) {
    return `
      <div class="gr-syl">
        <div class="lbl">단원 회독</div>
        <p class="hl-hint top0">시험 범위 단원을 넣으면 몇 번 봤는지 세고, 다음에 볼 단원을 알려 드려요.</p>
        ${chapterForm(x, 0)}
      </div>`;
  }
  const cv = SY.coverage(list);
  const next = SY.nextChapter(list);
  return `
      <div class="gr-syl">
        <div class="lbl">단원 회독 ${cv.covered}/${cv.total}</div>
        <div class="hl-meter"><span class="${cv.ratio >= 1 ? 'good' : ''}" style="width:${cv.ratio * 100}%"></span></div>
        <div class="gr-goal-nums"><b>${pct(cv.ratio)}</b> 한 번 이상 봤어요<span class="hl-muted">평균 ${SY.roundsText(cv.avg)}회독</span></div>
        ${next ? `<p class="gr-syl-next">다음에 볼 단원 <b>${esc(next.name)}</b>${next.hard ? '<span class="gr-hard-tag">어려움</span>' : ''}<span class="hl-muted">${next.rounds}회독</span></p>` : ''}
        ${roundPlanText(x, list, cv, today)}
        <details class="gr-more" data-k="syl-${x.id}"><summary>단원 ${cv.total}개 보기${cv.hard ? `, 어려움 ${cv.hard}개` : ''}</summary>
          <p class="hl-hint top0">단원을 누르면 1회독 더해요. 길게 누르거나 −를 누르면 하나 빼요.</p>
          <ul class="gr-ch-list">${list.map((c) => chapterRow(x, c)).join('')}</ul>
          ${chapterForm(x, list.length)}
        </details>
      </div>`;
}

/** 시험 전에는 합격, 불합격 버튼을 접어 둔다 (잘못 눌러 목표가 닫히지 않게) */
function goalActions(x: Goal, today: string) {
  const ends = x.kind === 'exam'
    ? `<button class="hl-btn sm grow primary" data-gact="goal-close" data-id="${x.id}" data-v="passed">합격</button><button class="hl-btn sm grow" data-gact="goal-close" data-id="${x.id}" data-v="failed">불합격</button>`
    : `<button class="hl-btn sm grow" data-gact="goal-close" data-id="${x.id}" data-v="done">${icon('check')}다 이뤘어요</button>`;
  const edit = `<button class="hl-btn sm" data-gact="goal-edit" data-id="${x.id}">${icon('edit')}수정</button>`;
  const drop = `<button class="hl-btn sm" data-gact="goal-close" data-id="${x.id}" data-v="dropped">그만두기</button>`;
  const early = x.kind === 'exam' && x.date != null && x.date > today;
  if (!early) return `<div class="hl-btn-row gr-goal-acts">${ends}${edit}${drop}</div>`;
  return `
      <div class="hl-btn-row gr-goal-acts">${edit}
        <details class="gr-end" data-k="end-${x.id}"><summary class="hl-btn sm">결과 남기기</summary><div class="hl-btn-row">${ends}${drop}</div></details>
      </div>`;
}

function goalForm(g: GrowthData, x: Goal | null) {
  const kind = x?.kind || 'exam';
  return `
    <section class="hl-card" id="gr-goal-form">
      <div class="hl-head"><h2>${icon('flag')}${x ? '목표 수정' : '새 목표'}</h2></div>
      <form class="hl-form" data-gform="goal">
        <label>종류<select name="kind">${(['exam', 'hours', 'custom'] as const).map((k) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${KIND_LABEL[k]}</option>`).join('')}</select></label>
        <label>이름<input name="name" maxlength="40" required value="${esc(x?.name || '')}" placeholder="예: 정보처리기사 필기, 토익 850"></label>
        <div class="two">
          <label>날짜 (시험일, 마감)<input name="date" type="date" value="${x?.date || ''}"></label>
          <label>목표 공부 시간<input name="hours" type="number" inputmode="decimal" min="0.5" step="any" value="${x?.targetHours ?? ''}" placeholder="예: 100"></label>
        </div>
        <div class="two exam-only">
          <label>합격선<input name="pass" type="number" inputmode="decimal" min="0" step="any" value="${x?.passScore ?? ''}" placeholder="예: 60"></label>
          <label>만점<input name="max" type="number" inputmode="decimal" min="1" step="any" value="${x?.maxScore ?? ''}" placeholder="예: 100"></label>
        </div>
        <label class="exam-only">과락 기준 % (안 적어도 돼요)<input name="cut" type="number" inputmode="decimal" min="1" max="99" step="any" value="${x?.cutPct ?? ''}" placeholder="예: 40"></label>
        <label>어떤 공부를 셀까요${subjectSelect(g, 'subject', x?.subjectId ?? null, false).replace('<select name="subject">', `<select name="subject"><option value="">모든 공부</option><option value="__new">이름과 같은 새 과목 만들기</option>`)}</label>
        <p class="hl-hint exam-only">합격선을 넣고 모의고사 점수를 쌓으면 합격 확률을 알려 드려요. 과락 기준을 넣으면 과목 점수가 그 % 아래일 때 알려 드려요.</p>
        <p class="hl-hint">목표를 만든 날부터 공부 시간을 모아 목표 시간과 비교해요. 보통 기사 필기는 60~100시간, 토익 900은 150~300시간쯤 잡아요.</p>
        <div class="hl-btn-row"><button class="hl-btn primary grow">${x ? '저장' : '목표 추가'}</button><button type="button" class="hl-btn" data-gact="goal-cancel">취소</button></div>
      </form>
    </section>`;
}

function settingsCard(g: GrowthData, sync: string) {
  return `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('gear')}성장 설정</h2></div>
      <form class="hl-form" data-gform="profile">
        <div class="two">
          <label>하루 목표 공부 (분)<input name="dailyMin" type="number" inputmode="numeric" min="5" max="1440" step="1" required value="${g.profile.dailyMin}"></label>
          <label>올해 읽을 책 (권)<input name="yearBooks" type="number" inputmode="numeric" min="0" max="500" value="${g.profile.yearBooks}"></label>
        </div>
        <button class="hl-btn primary">저장</button>
      </form>
      <div class="gr-subjects">
        <div class="lbl">과목</div>
        ${g.subjects.length ? `<ul>${g.subjects.filter((s) => !s.archivedOn).map((s) => `<li><span class="gr-dot c${s.color}"></span><input value="${esc(s.name)}" maxlength="20" data-gact="subject-rename" data-id="${s.id}" aria-label="과목 이름"><button class="hl-icon-btn ghost sm" data-gact="subject-color" data-id="${s.id}" aria-label="색 바꾸기"><span class="gr-dot c${s.color} big"></span></button><button class="hl-icon-btn ghost sm danger" data-gact="subject-del" data-id="${s.id}" aria-label="과목 삭제">${icon('trash')}</button></li>`).join('')}</ul>` : '<p class="hl-muted">아직 과목이 없어요.</p>'}
        <button class="hl-link" data-gact="add-subject-here">+ 과목 추가</button>
      </div>
      <p class="hl-hint" id="gr-sync">${esc(sync)}</p>
      <div class="hl-btn-row">
        <button class="hl-btn sm" data-gact="export">${icon('download')}백업 저장</button>
        <label class="hl-btn sm">${icon('upload')}백업 불러오기<input type="file" accept="application/json,.json" data-gact="import" hidden></label>
      </div>
      <button class="hl-link danger" data-gact="reset">성장 기록 모두 지우기</button>
    </section>`;
}

export function viewGoals(g: GrowthData, ui: UIState, sync: string) {
  const t = D.today();
  const active = g.goals.filter((x) => x.status === 'active').sort((a, b) => (a.date || '9999') < (b.date || '9999') ? -1 : 1);
  const closed = g.goals.filter((x) => x.status !== 'active').sort((a, b) => ((a.closedOn || '') < (b.closedOn || '') ? 1 : -1));
  const editing = ui.editingGoal ? g.goals.find((x) => x.id === ui.editingGoal) || null : null;
  const certs = closed.filter((x) => x.status === 'passed');
  return `
    ${ui.goalForm || editing ? goalForm(g, editing) : `<button class="btn-add-entry gr-add" data-gact="goal-new">${icon('plus')}시험, 자격증, 공부 목표 추가</button>`}
    ${active.map((x) => (x.id === ui.editingGoal ? '' : goalCard(g, x, t, ui))).join('')}
    ${!active.length && !ui.goalForm ? `<section class="hl-card">${emptyState({ icon: icon('cap'), title: '아직 목표가 없어요', body: '시험이나 자격증을 넣으면 D-day, 하루에 필요한 공부 시간, 합격선까지 채울 확률을 알려 드려요.' })}</section>` : ''}
    ${certs.length ? `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('medal')}취득한 자격증</h2><span class="hl-muted">${certs.length}개</span></div>
      <ul class="gr-certs">${certs.map((x) => `<li><b>${esc(x.name)}</b><span class="hl-muted">${x.closedOn ? D.full(x.closedOn) : ''}</span></li>`).join('')}</ul>
    </section>` : ''}
    ${closed.length > certs.length ? `
    <details class="hl-card gr-past">
      <summary>지난 목표 ${closed.length - certs.length}개</summary>
      <ul class="gr-certs">${closed.filter((x) => x.status !== 'passed').map((x) => `<li><b>${esc(x.name)}</b><span class="gr-st ${x.status}">${STATUS_LABEL[x.status]}</span><button class="hl-link" data-gact="goal-reopen" data-id="${x.id}">다시 열기</button></li>`).join('')}</ul>
    </details>` : ''}
    ${coursesSection(g, ui, t)}
    ${settingsCard(g, sync)}`;
}

// ═════════ 강의 진도 ═════════

function coursePaceText(c: Course, today: string) {
  const p = CR.coursePace(c, today);
  if (p.left === 0) return { text: '다 들었어요.', tone: 'good' };
  if (p.overdue) return { text: `마감이 지났어요. ${p.left}강 남았어요.`, tone: 'bad' };
  const pace = p.pacePerDay != null && p.pacePerDay > 0 ? `하루 ${CR.perDay(p.pacePerDay)}강` : null;
  if (p.needPerDay != null) {
    const head = `마감까지 오늘 포함 ${p.daysLeft}일, 하루 ${p.needPerDay}강씩 들으면 돼요.`;
    if (!pace) return { text: `${head} 아직 들은 강의가 없어요.`, tone: 'warn' };
    return p.enough
      ? { text: `${head} 지금 속도(${pace})면 마감 전에 다 들어요.`, tone: 'good' }
      : { text: `${head} 지금 속도(${pace})로는 ${p.left - (p.projected ?? 0)}강 모자라요.`, tone: 'warn' };
  }
  return { text: pace ? `시작한 뒤로 ${pace}씩 들었어요.` : '마감일을 넣으면 하루에 몇 강 들을지 알려 드려요.', tone: '' };
}

function courseRow(g: GrowthData, c: Course, today: string) {
  const p = coursePaceText(c, today);
  const r = c.done / c.total;
  return `
      <li class="gr-course">
        <div class="gr-course-top"><span class="tx">${c.subjectId ? dot(g, c.subjectId) : ''}<b>${esc(c.name)}</b></span>${c.deadline ? `<span class="gr-dday ${D.diff(today, c.deadline) <= 7 ? 'hot' : ''}">${dday(c.deadline, today)}</span>` : ''}</div>
        <div class="hl-meter"><span class="${p.tone}" style="width:${Math.min(100, r * 100)}%"></span></div>
        <div class="gr-book-meta">${c.done} / ${c.total}강 (${pct(r)})</div>
        <p class="gr-verdict ${p.tone}">${p.text}</p>
        <div class="gr-book-acts">
          <button class="hl-btn sm tonal" data-gact="course-plus" data-id="${c.id}" aria-label="${esc(c.name)} 한 강 더 들음">${icon('plus')}1강</button>
          <button class="hl-icon-btn ghost sm" data-gact="course-edit" data-id="${c.id}" aria-label="강의 고치기">${icon('edit')}</button>
          <button class="hl-icon-btn ghost sm danger" data-gact="course-del" data-id="${c.id}" aria-label="강의 삭제">${icon('trash')}</button>
        </div>
      </li>`;
}

function courseForm(g: GrowthData, c: Course | null, today: string) {
  return `
      <form class="hl-form gr-course-form" id="gr-course-form" data-gform="course">
        <label>강의 이름<input name="name" maxlength="60" required value="${esc(c?.name || '')}" placeholder="예: 정보처리기사 실기 인강"></label>
        ${activeSubjects(g).length ? `<label>과목${subjectSelect(g, 'subject', c?.subjectId ?? null)}</label>` : ''}
        <div class="two">
          <label>전체 강의 수<input name="total" type="number" inputmode="numeric" min="1" max="10000" step="1" required value="${c?.total ?? ''}" placeholder="예: 60"></label>
          <label>들은 강의 수<input name="done" type="number" inputmode="numeric" min="0" step="1" value="${c?.done ?? 0}"></label>
        </div>
        <div class="two">
          <label>시작한 날<input name="start" type="date" value="${c?.startedOn || today}" max="${today}"></label>
          <label>마감일 (선택)<input name="deadline" type="date" value="${c?.deadline || ''}"></label>
        </div>
        <p class="hl-hint top0">시작한 날부터 들은 속도로 마감을 맞출 수 있는지 봐요.</p>
        <div class="hl-btn-row"><button class="hl-btn primary grow">${c ? '저장' : '추가'}</button><button type="button" class="hl-btn" data-gact="course-cancel">취소</button></div>
      </form>`;
}

function coursesSection(g: GrowthData, ui: UIState, today: string) {
  const { active, finished } = CR.splitCourses(g.courses);
  const editing = ui.editingCourse ? g.courses.find((c) => c.id === ui.editingCourse) || null : null;
  return `
    <section class="hl-card gr-courses" id="gr-courses">
      <div class="hl-head"><h2>${icon('play')}강의 진도</h2>${active.length ? `<span class="hl-muted">${active.length}개 듣는 중</span>` : ''}</div>
      ${active.length ? `<ul class="gr-course-list">${active.filter((c) => c.id !== ui.editingCourse).map((c) => courseRow(g, c, today)).join('')}</ul>`
        : !ui.courseForm && !editing ? '<p class="hl-hint top0">듣는 인강을 넣으면 마감까지 하루에 몇 강 들어야 하는지 알려 드려요.</p>' : ''}
      ${ui.courseForm || editing ? courseForm(g, editing, today) : `<button class="hl-btn block" data-gact="course-new">${icon('plus')}강의 추가</button>`}
      ${finished.length ? `
      <details class="gr-more" data-k="courses-done"><summary>다 들은 강의 ${finished.length}개</summary>
        <ul class="gr-certs">${finished.map((c) => `<li><b>${esc(c.name)}</b><span class="hl-muted">${c.total}강${c.finishedOn ? `, ${D.full(c.finishedOn)}` : ''}</span>
          <button class="hl-icon-btn ghost sm" data-gact="course-edit" data-id="${c.id}" aria-label="강의 고치기">${icon('edit')}</button>
          <button class="hl-icon-btn ghost sm danger" data-gact="course-del" data-id="${c.id}" aria-label="강의 삭제">${icon('trash')}</button></li>`).join('')}</ul>
      </details>` : ''}
    </section>`;
}

/** 오늘 탭: 듣는 강의에 한 강씩 바로 더한다 */
function coursesToday(g: GrowthData, today: string) {
  const { active } = CR.splitCourses(g.courses);
  if (!active.length) return '';
  return `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('play')}듣는 강의</h2><button class="hl-link" data-gact="tab" data-tab="goals">관리</button></div>
      <ul class="gr-due-subs gr-course-today">${active.map((c) => {
        const p = CR.coursePace(c, today);
        return `<li>${c.subjectId ? dot(g, c.subjectId) : ''}<span class="n">${esc(c.name)}${p.needPerDay ? `<small>하루 ${p.needPerDay}강 필요</small>` : p.overdue ? '<small>마감 지남</small>' : ''}</span><span class="c"><b>${c.done}</b> / ${c.total}강</span><button class="hl-btn sm" data-gact="course-plus" data-id="${c.id}" aria-label="${esc(c.name)} 한 강 더 들음">+1강</button></li>`;
      }).join('')}</ul>
    </section>`;
}

// ═════════ 독서 ═════════

function stars(b: Book) {
  return `<span class="gr-stars" role="group" aria-label="별점">${[1, 2, 3, 4, 5].map((v) => `<button class="${(b.rating || 0) >= v ? 'on' : ''}" data-gact="rate" data-id="${b.id}" data-v="${v}" aria-label="${v}점">${icon('star')}</button>`).join('')}</span>`;
}

function quotesBlock(b: Book) {
  const n = Q.quoteCount(b);
  const list = Q.sortedQuotes(b);
  return `
    <details class="gr-more gr-quotes" data-k="q-${b.id}"><summary>밑줄, 메모${n ? ` <span class="gr-q-n">${n}</span>` : ''}</summary>
      ${list.length ? `<ul class="gr-quote-list">${list.map((q) => `
        <li><span class="pg">${q.page != null ? `${q.page}쪽` : ''}</span><span class="tx">${esc(q.text)}<small>${D.short(q.addedOn)}</small></span>
          <button class="hl-icon-btn ghost sm danger" data-gact="quote-del" data-book="${b.id}" data-id="${q.id}" aria-label="밑줄 삭제">${icon('trash')}</button></li>`).join('')}</ul>` : ''}
      <form class="gr-quote-form" data-gform="quote" data-id="${b.id}">
        <textarea class="hl-note" name="text" maxlength="500" rows="2" required placeholder="밑줄 친 문장이나 떠오른 생각" aria-label="밑줄, 메모"></textarea>
        <div class="row">
          <input name="page" type="number" inputmode="numeric" min="1" ${b.totalPages ? `max="${b.totalPages}"` : ''} step="1" placeholder="쪽 (선택)" aria-label="쪽">
          <button class="hl-btn sm primary">${icon('plus')}남기기</button>
        </div>
      </form>
    </details>`;
}

function bookRow(b: Book, today: string) {
  if (b.status === 'reading') {
    return `<li class="gr-book">${pageForm(b, today, true)}${quotesBlock(b)}
      <div class="gr-book-acts"><button class="hl-btn sm" data-gact="book-finish" data-id="${b.id}">${icon('check')}다 읽음</button><button class="hl-btn sm" data-gact="book-drop" data-id="${b.id}">그만 읽기</button><span class="gr-book-ic"><button class="hl-icon-btn ghost sm" data-gact="book-edit" data-id="${b.id}" aria-label="책 정보 고치기">${icon('edit')}</button><button class="hl-icon-btn ghost sm danger" data-gact="book-del" data-id="${b.id}" aria-label="삭제">${icon('trash')}</button></span></div></li>`;
  }
  if (b.status === 'want') {
    return `<li class="gr-book"><div class="gr-book-title"><b>${esc(b.title)}</b>${b.author ? ` <span class="hl-muted">${esc(b.author)}</span>` : ''}</div>
      <div class="gr-book-acts"><button class="hl-btn sm primary" data-gact="book-start" data-id="${b.id}">${icon('play')}읽기 시작</button><span class="gr-book-ic"><button class="hl-icon-btn ghost sm" data-gact="book-edit" data-id="${b.id}" aria-label="책 정보 고치기">${icon('edit')}</button><button class="hl-icon-btn ghost sm danger" data-gact="book-del" data-id="${b.id}" aria-label="삭제">${icon('trash')}</button></span></div></li>`;
  }
  const took = b.startedOn && b.finishedOn && !(b.startedOn === b.addedOn && b.finishedOn === b.addedOn && !Object.keys(b.pageLog).length) ? D.diff(b.startedOn, b.finishedOn) + 1 : null;
  return `<li class="gr-book done"><div class="gr-book-title"><b>${esc(b.title)}</b>${b.author ? ` <span class="hl-muted">${esc(b.author)}</span>` : ''}</div>
    <div class="gr-book-meta">${b.status === 'dropped' ? '그만 읽음' : `${b.finishedOn ? D.full(b.finishedOn) : ''} 완독${took ? `, ${took}일 걸림` : ''}`}</div>
    ${b.status === 'done' ? stars(b) : ''}
    <textarea class="hl-note" data-gact="book-note" data-id="${b.id}" maxlength="500" placeholder="기억하고 싶은 한 줄">${esc(b.note || '')}</textarea>
    ${quotesBlock(b)}
    <div class="gr-book-acts"><button class="hl-link" data-gact="book-reread" data-id="${b.id}">다시 읽기</button><span class="gr-book-ic"><button class="hl-icon-btn ghost sm" data-gact="book-edit" data-id="${b.id}" aria-label="책 정보 고치기">${icon('edit')}</button><button class="hl-icon-btn ghost sm danger" data-gact="book-del" data-id="${b.id}" aria-label="삭제">${icon('trash')}</button></span></div></li>`;
}

export function viewBooks(g: GrowthData, ui: UIState) {
  const t = D.today();
  const y = A.yearBooks(g, t);
  const lists = {
    reading: g.books.filter((b) => b.status === 'reading'),
    want: g.books.filter((b) => b.status === 'want'),
    done: g.books.filter((b) => b.status === 'done' || b.status === 'dropped').sort((a, b) => ((a.finishedOn || '') < (b.finishedOn || '') ? 1 : -1)),
  };
  const cur = lists[ui.bookFilter];
  const seg = ([['reading', '읽는 중'], ['want', '읽을 책'], ['done', '다 읽음']] as const)
    .map(([k, l]) => `<button class="hl-seg-btn ${ui.bookFilter === k ? 'on' : ''}" data-gact="book-filter" data-v="${k}" aria-pressed="${ui.bookFilter === k}">${l} ${lists[k].length || ''}</button>`).join('');
  const yr = t.slice(0, 4);
  return `
    <section class="hl-card gr-year">
      <div class="hl-head"><h2>${icon('book')}${yr}년 독서</h2><span class="hl-muted">목표 ${y.target}권</span></div>
      <div class="gr-goal-nums"><b>${y.done}권</b> 읽었어요${y.expected != null ? `<span class="hl-muted">연말까지 약 ${y.expected.toFixed(1)}권 예상</span>` : ''}</div>
      ${y.target ? `<div class="hl-meter"><span class="${y.done >= y.target ? 'good' : ''}" style="width:${Math.min(100, (y.done / y.target) * 100)}%"></span></div>` : ''}
      <p class="hl-hint">${y.done >= y.target && y.target ? '올해 목표를 채웠어요.' : y.everyDays ? `남은 기간에 <b>${y.everyDays < 7 ? `한 주에 ${Math.ceil(7 / y.everyDays)}권` : `${Math.floor(y.everyDays)}일에 한 권`}</b>씩 읽으면 목표를 채워요.` : ''}${y.p != null && y.done < y.target ? ` 지금 속도로 목표를 채울 확률은 <b>${prob(y.p)}</b>${/[만상]$/.test(prob(y.p)) ? '이에요' : '예요'}.` : ''}</p>
    </section>
    ${ui.bookForm ? (() => {
      const eb = ui.editingBook ? g.books.find((b) => b.id === ui.editingBook) || null : null;
      return `
    <section class="hl-card" id="gr-book-form">
      <div class="hl-head"><h2>${icon(eb ? 'edit' : 'plus')}${eb ? '책 정보 고치기' : '책 추가'}</h2></div>
      <form class="hl-form" data-gform="book">
        <label>제목<input name="title" maxlength="80" required placeholder="예: 총, 균, 쇠" value="${esc(eb?.title || '')}"></label>
        <div class="two"><label>지은이<input name="author" maxlength="40" value="${esc(eb?.author || '')}"></label><label>전체 쪽수<input name="pages" type="number" inputmode="numeric" min="1" placeholder="예: 480" value="${eb?.totalPages ?? ''}"></label></div>
        ${eb ? '' : '<label>상태<select name="status"><option value="reading">지금 읽는 중</option><option value="want">읽을 책</option><option value="done">다 읽음</option></select></label>'}
        <div class="hl-btn-row"><button class="hl-btn primary grow">${eb ? '저장' : '추가'}</button><button type="button" class="hl-btn" data-gact="book-cancel">취소</button></div>
      </form>
    </section>`;
    })() : `<button class="btn-add-entry gr-add" data-gact="book-new">${icon('plus')}책 추가</button>`}
    <div class="hl-seg" role="group" aria-label="책 목록">${seg}</div>
    <section class="hl-card">
      ${cur.length ? `<ul class="gr-books">${cur.map((b) => bookRow(b, t)).join('')}</ul>` : emptyState({ compact: true, icon: icon('book'), ...{ reading: { title: '지금 읽는 책이 없어요', body: '읽기 시작한 책을 넣어 보세요.' }, want: { title: '읽고 싶은 책이 없어요', body: '읽고 싶은 책을 모아 두세요.' }, done: { title: '아직 다 읽은 책이 없어요', body: '다 읽은 책이 여기에 쌓여요.' } }[ui.bookFilter] })}
    </section>`;
}

// ═════════ 모의고사 점수 ═════════

/** 점수 표시: 소수 한 자리까지, .0은 뺀다 */
export const pts = (v: number) => `${(Math.round(v * 10) / 10).toLocaleString('ko-KR')}`;
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${pts(Math.abs(v))}`;
/** 1, 2, 2.5, 5 × 10^n 중 가까운 눈금 */
const niceStep = (raw: number) => {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw))));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= raw * 0.75) || raw;
};
/** 예상 점수는 소수점까지 믿을 만하지 않아 정수로 */
const est = (v: number, M: number) => (M >= 20 ? Math.round(v).toLocaleString('ko-KR') : pts(v));
const ptone = (p: number) => (p >= 0.7 ? 'good' : p >= 0.3 ? 'warn' : 'bad');

function scoreChart(x: Goal, sum: S.ScoreSummary) {
  const list = (x.scores || []).slice().sort((p, q) => (p.date < q.date ? -1 : 1));
  if (!list.length) return '';
  const M = S.goalMax(x);
  const t = sum.trend;
  const W = 320, H = 150, L = 30, R = 12, T = 12, B = 22;
  const d0 = list[0].date;
  const lastD = list[list.length - 1].date;
  const dEnd = t && t.at > lastD ? t.at : lastD;
  const span = Math.max(1, D.diff(d0, dEnd));
  const vals = list.map((s) => S.scaled(x, s));
  if (x.passScore != null) vals.push(x.passScore);
  if (t) vals.push(t.band[0], t.band[1], t.a);
  const step = niceStep(M / 10);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - step / 2) / step) * step);
  const hi = Math.min(M, Math.ceil((Math.max(...vals) + step / 2) / step) * step);
  const X = (d: string) => L + (D.diff(d0, d) / span) * (W - L - R);
  const Y = (v: number) => T + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / Math.max(1e-9, hi - lo)) * (H - T - B);
  const f = (n: number) => n.toFixed(1);
  const grid = [lo, (lo + hi) / 2, hi].map((v, i) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}"/>${i === 1 ? '' : `<text class="axis" x="${L - 5}" y="${f(Y(v) + 4)}" text-anchor="end">${pts(v)}</text>`}`).join('');
  const pass = x.passScore != null ? `<line class="goal-line" x1="${L}" x2="${W - R}" y1="${f(Y(x.passScore))}" y2="${f(Y(x.passScore))}"/><text class="axis gr-pass-l" x="${L + 4}" y="${f(Y(x.passScore) - 4)}" text-anchor="start">합격선 ${pts(x.passScore)}</text>` : '';
  let proj = '';
  if (t) {
    const at = (d: string) => S.trendAt(t, d);
    const px = X(t.at);
    const knee = t.last < t.at ? `${f(X(t.last))},${f(Y(at(t.last)))} ` : '';
    proj = `<polyline class="gr-trend" fill="none" points="${f(X(d0))},${f(Y(at(d0)))} ${knee}${f(px)},${f(Y(at(t.at)))}"/>`
      + (sum.atExam ? `<line class="gr-band" x1="${f(px)}" x2="${f(px)}" y1="${f(Y(t.band[0]))}" y2="${f(Y(t.band[1]))}"/><circle class="gr-proj" cx="${f(px)}" cy="${f(Y(t.projected))}" r="5"><title>${D.label(t.at)} 예상 ${pts(t.projected)}점 (${pts(t.band[0])}~${pts(t.band[1])})</title></circle>` : '');
  }
  const line = list.length > 1 ? `<polyline class="line s1" points="${list.map((s) => `${f(X(s.date))},${f(Y(S.scaled(x, s)))}`).join(' ')}"/>` : '';
  const dots = list.map((s) => `<circle class="dot s1 ring" cx="${f(X(s.date))}" cy="${f(Y(S.scaled(x, s)))}" r="4"><title>${D.label(s.date)} ${pts(S.scaled(x, s))}점</title></circle>`).join('');
  const xl = [`<text class="axis" x="${L}" y="${H - 5}" text-anchor="start">${D.short(d0)}</text>`];
  if (t && sum.atExam) xl.push(`<text class="axis gr-exam-l" x="${W - R}" y="${H - 5}" text-anchor="end">시험일 ${D.short(t.at)}</text>`);
  else if (lastD !== d0) xl.push(`<text class="axis" x="${W - R}" y="${H - 5}" text-anchor="end">${D.short(lastD)}</text>`);
  return `<div class="hl-chart gr-score-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="모의고사 점수 그래프${t && sum.atExam ? `, 시험일 예상 ${pts(t.projected)}점` : ''}">${grid}${pass}${proj}${line}${dots}${xl.join('')}</svg></div>`;
}

/** 점수 폼의 과목 한 줄 */
export function partRow(p?: { name: string; score?: number; max?: number }) {
  return `<div class="row gr-part-row">
          <input name="pname" class="pn" maxlength="20" placeholder="과목" aria-label="과목 이름" autocomplete="off" value="${esc(p?.name || '')}">
          <input name="pscore" class="sc" type="number" inputmode="decimal" min="0" step="any" placeholder="점수" aria-label="과목 점수" value="${p?.score ?? ''}">
          <input name="pmax" class="mx" type="number" inputmode="decimal" min="0" step="any" placeholder="/${PT.PART_DEFAULT_MAX}" aria-label="과목 만점 (비우면 ${PT.PART_DEFAULT_MAX})" value="${p?.max != null && p.max !== PT.PART_DEFAULT_MAX ? p.max : ''}">
          <button type="button" class="hl-icon-btn ghost sm" data-gact="score-part-del" aria-label="과목 줄 지우기">${icon('close')}</button>
        </div>`;
}

/** 점수 넣기 폼. s를 주면 그 점수를 고친다 */
function scoreForm(x: Goal, today: string, s?: ScoreEntry) {
  const M = S.goalMax(x);
  const parts = s?.parts || [];
  // 총점이 과목 합과 같으면 비워 둔다: 과목을 고치면 총점도 따라 바뀐다
  const auto = !!s && parts.length > 0 && Math.abs(parts.reduce((a, p) => a + p.score, 0) - s.score) < 1e-6 && Math.abs(parts.reduce((a, p) => a + p.max, 0) - (s.max ?? M)) < 1e-6;
  return `
      <form class="gr-score-form" data-gform="score" data-goal="${x.id}"${s ? ` data-id="${s.id}"` : ''}>
        <div class="row">
          <input name="score" class="sc" type="number" inputmode="decimal" enterkeyhint="done" min="0" step="any" placeholder="${parts.length ? '총점 (비우면 과목 합)' : '점수'}" aria-label="총점" value="${s && !auto ? s.score : ''}">
          <input name="max" class="mx" type="number" inputmode="decimal" min="1" step="any" placeholder="/${pts(M)}" aria-label="만점 (비우면 ${pts(M)})" value="${s && !auto && s.max != null ? s.max : ''}">
          <button class="hl-btn sm primary">${s ? '저장' : `${icon('plus')}점수 넣기`}</button>
        </div>
        <div class="row">
          <input name="date" class="dt" type="date" value="${s?.date || today}" max="${today}" aria-label="본 날">
          <input name="note" class="nt" maxlength="60" placeholder="메모 (예: 기출 1회)" aria-label="메모" autocomplete="off" value="${esc(s?.note || '')}">
        </div>
        <div class="gr-part-rows">${parts.map((p) => partRow(p)).join('')}</div>
        <p class="hl-hint top0 gr-part-hint">총점을 비우면 과목 점수를 더해 총점으로 넣어요.</p>
        <div class="gr-part-acts"><button type="button" class="hl-link" data-gact="score-part-add" data-goal="${x.id}">+ 과목별 점수</button>${s ? '<button type="button" class="hl-link" data-gact="score-cancel">취소</button>' : ''}</div>
      </form>`;
}

/** 과목별 점수: 최근 시험의 과목별 %, 지난번과 비교, 약한 과목, 과락 위험 */
function partsView(x: Goal) {
  const pi = PT.partsInsight(x);
  if (!pi) return '';
  const cut = x.cutPct;
  const risky = pi.rows.filter((r) => r.risk).length;
  const change = (r: PT.PartRow) => (r.change == null ? '' : Math.abs(r.change) < 0.05 ? '지난번과 같아요' : `지난번보다 ${signed(r.change)}${r.changeUnit === 'pt' ? '점' : '%p'}`);
  return `
      <div class="gr-parts">
        <div class="gr-scores-head"><span class="lbl">과목별 점수 <span class="hl-muted">${D.short(pi.entry.date)}${cut != null ? `, 과락 ${pts(cut)}%` : ''}</span></span>${risky ? `<span class="gr-pchip bad">과락 위험 ${risky}과목</span>` : ''}</div>
        <ul class="gr-part-bars">${pi.rows.map((r) => `
          <li class="${r.risk ? 'risk' : ''}">
            <div class="top"><span class="n">${esc(r.name)}</span>${r.risk ? '<em class="gr-cut-tag">과락 위험</em>' : ''}<span class="v"><b>${Math.round(r.pct)}%</b> <small>${pts(r.score)}/${pts(r.max)}</small></span></div>
            <div class="hl-meter gr-part-meter" role="img" aria-label="${esc(r.name)} ${Math.round(r.pct)}%"><span class="${r.risk ? 'bad' : ''}" style="width:${Math.min(100, r.pct)}%"></span>${cut != null ? `<i style="left:${cut}%"></i>` : ''}</div>
            ${change(r) ? `<small class="ch">${change(r)}</small>` : ''}
          </li>`).join('')}</ul>
        ${pi.weak ? `<p class="hl-hint">약한 과목은 <b>${esc(pi.weak.name)}</b>, ${pi.weak.n > 1 ? `${pi.weak.n}번 평균 ` : ''}${Math.round(pi.weak.avg)}%예요.</p>` : ''}
      </div>`;
}

function scoreSection(g: GrowthData, x: Goal, today: string, open: boolean, editing: string | null) {
  const sum = S.scoreSummary(x, today);
  const M = S.goalMax(x);
  const link = sum.n >= 7 ? S.studyScoreLink(g, x) : null;
  const list = (x.scores || []).slice().sort((p, q) => (p.date < q.date ? 1 : -1));
  const shown = open ? list : list.slice(0, 3);
  const t = sum.trend;
  const facts: string[] = [];
  if (sum.lastScaled != null) facts.push(`<div><dt>최근 점수</dt><dd>${pts(sum.lastScaled)}점${sum.change != null ? ` <span class="hl-muted">직전보다 ${signed(sum.change)}</span>` : ''}</dd></div>`);
  if (sum.best != null && sum.n > 1) facts.push(`<div><dt>최고 점수</dt><dd>${pts(sum.best)}점</dd></div>`);
  if (sum.toPass != null) facts.push(`<div><dt>합격선까지</dt><dd>${sum.toPass > 0 ? `${pts(sum.toPass)}점 남았어요` : `<span class="gr-p good">${sum.toPass < 0 ? `${pts(-sum.toPass)}점 넘었어요` : '딱 합격선이에요'}</span>`}</dd></div>`);
  if (t) facts.push(`<div><dt>점수 추세</dt><dd>2주에 ${signed(t.perDay * 14)}점</dd></div>`);
  if (t && sum.atExam) facts.push(`<div><dt>시험일 예상 점수</dt><dd>${est(t.projected, M)}점 <span class="hl-muted">${est(t.band[0], M)}~${est(t.band[1], M)}</span></dd></div>`);
  return `
    <div class="gr-scores">
      <div class="gr-scores-head">
        <span class="lbl">모의고사 점수${x.passScore != null ? ` <span class="hl-muted">합격선 ${pts(x.passScore)} / ${pts(M)}</span>` : ''}</span>
        ${sum.p != null ? `<span class="gr-pchip ${ptone(sum.p)}">합격 확률 ${prob(sum.p)}</span>` : ''}
      </div>
      ${scoreChart(x, sum)}
      ${facts.length ? `<dl class="hl-facts gr-score-facts">${facts.join('')}</dl>` : ''}
      ${partsView(x)}
      ${sum.n && !t ? `<p class="hl-hint">점수를 3번 이상 넣으면 추세를 예측해요.</p>` : ''}
      ${!sum.n ? `<p class="hl-hint">모의고사나 기출 점수를 넣으면 추세와 시험일 ${x.passScore != null ? '예상 점수, 합격 확률을' : '예상 점수를'} 알려 드려요.</p>` : ''}
      ${t && sum.atExam && x.passScore == null ? `<p class="hl-hint">목표를 수정해서 합격선을 넣으면 합격 확률도 알려 드려요.</p>` : ''}
      ${(t && sum.atExam) || link ? `<details class="gr-more" data-k="pred-${x.id}"><summary>예측은 이렇게 했어요</summary>` : ''}
      ${t && sum.atExam ? `<p class="hl-hint">최근 점수에 무게를 더 둔 추세선으로 본 값이에요. 실력은 갈수록 천천히 오르니 마지막 점수 뒤로는 추세를 조금 줄여 이었어요. 범위는 10번 중 8번쯤 들어갈 구간이에요.</p>` : ''}
      ${link ? `<p class="hl-hint">${link.r > 0 ? '점수 사이에 공부를 많이 한 구간일수록 점수가 더 올랐어요' : '공부 시간과 점수 변화가 거꾸로 움직였어요'} (상관 ${link.r.toFixed(2)}, ${link.pairs}번 비교). 함께 움직였다는 뜻이지 원인이라고 단정할 순 없어요.</p>` : ''}
      ${(t && sum.atExam) || link ? '</details>' : ''}
      ${scoreForm(x, today)}
      ${list.length ? `<ul class="gr-score-list">${shown.map((s) => s.id === editing ? `<li class="gr-score-editing">${scoreForm(x, today, s)}</li>` : `
        <li><span class="d">${D.short(s.date)}</span><span class="tx">${[s.note ? esc(s.note) : '', s.parts?.length ? esc(s.parts.map((p) => `${p.name} ${pts(p.score)}`).join(', ')) : ''].filter(Boolean).join(', ')}</span>
          <b>${pts(s.score)}${s.max && s.max !== M ? `<small>/${pts(s.max)}</small>` : ''}</b>
          <button class="hl-icon-btn ghost sm" data-gact="score-edit" data-goal="${x.id}" data-id="${s.id}" aria-label="${D.label(s.date)} 점수 고치기">${icon('edit')}</button>
          <button class="hl-icon-btn ghost sm danger" data-gact="score-del" data-goal="${x.id}" data-id="${s.id}" aria-label="${D.label(s.date)} 점수 삭제">${icon('trash')}</button></li>`).join('')}</ul>
        ${list.length > 3 ? `<button class="hl-link" data-gact="scores-open" data-id="${x.id}">${open ? '접기' : `점수 기록 모두 보기 (${list.length})`}</button>` : ''}` : ''}
    </div>`;
}

// ═════════ 복습 카드 ═════════

const cardSubj = (g: GrowthData, id: string | null) => (id ? subjName(g, id) : '과목 없음');
function causeSelect(sel: Cause | undefined) {
  return `<select name="cause"><option value="">고르지 않음</option>${CAUSES.map((k) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${CAUSE_LABEL[k]}</option>`).join('')}</select>`;
}

function reviewTodayCard(g: GrowthData, today: string) {
  if (!g.cards.length) return '';
  if (!g.cards.some((c) => !c.suspended)) return '';
  const due = C.reviewQueue(g, today).length;
  const by = C.dueBySubject(g, today).filter((x) => x.due > 0);
  const next = C.nextDay(g, today);
  return `
    <section class="hl-card gr-rv-today">
      <div class="hl-head"><h2>${icon('cards')}복습 카드</h2><button class="hl-link" data-gact="cards-view">카드 관리</button></div>
      ${due ? `
        <div class="gr-goal-nums"><b>오늘 복습 ${due}장</b></div>
        ${by.length > 1 ? `<div class="gr-chips gr-rv-subs">${by.map((x) => `<button class="gr-chip" data-gact="review-start" data-subject="${x.subjectId ?? '-'}">${dot(g, x.subjectId)}${esc(cardSubj(g, x.subjectId))} ${x.due}</button>`).join('')}</div>` : ''}
        <button class="hl-btn tonal block" data-gact="review-start">${icon('play')}${due}장 복습 시작</button>`
      : `<p class="gr-rv-clear">${icon('check')}<span>오늘 복습을 다 했어요.${next ? ` 다음은 ${D.short(next.date)}에 ${next.count}장이에요.` : ''}</span></p>`}
    </section>`;
}

export function viewReview(g: GrowthData, r: Review, today: string) {
  const total = r.ids.length;
  if (r.i >= total) {
    const next = C.nextDay(g, today);
    const c = r.counts;
    return `
      <section class="hl-card gr-review done">
        <div class="hl-empty-state">${icon('check', 'big')}<p><b>복습 끝!</b><br>${(r.graded || r.ids).length}장을 넘겼어요.</p></div>
        <div class="gr-rv-counts"><span class="good"><b>${c.good}</b>알아</span><span class="warn"><b>${c.hard}</b>애매</span><span class="bad"><b>${c.again}</b>다시</span></div>
        <p class="hl-hint">${c.again ? `다시 누른 ${c.again}장은 방금 한 번 더 봤고, 내일 또 나와요. ` : ''}${next ? `다음 복습은 ${D.short(next.date)}, ${next.count}장이에요.` : ''}</p>
        <button class="hl-btn primary block" data-gact="review-end">돌아가기</button>
      </section>`;
  }
  const card = g.cards.find((c) => c.id === r.ids[r.i]);
  if (!card) return '';
  // 이번에 다시 누른 카드가 한 번 더 나온 경우: 일정은 이미 내일로 잡혀 있으니 확인만 한다
  const retry = !!r.graded?.includes(card.id);
  const opts = retry
    ? `<button class="gr-grade again" data-gact="review-grade" data-v="again"><b>다시</b><small>한 번 더</small></button><button class="gr-grade good" data-gact="review-grade" data-v="good"><b>이제 알아</b><small>내일 확인</small></button>`
    : (['again', 'hard', 'good'] as const).map((k) => {
      const n = C.nextInterval(card, k);
      return `<button class="gr-grade ${k}" data-gact="review-grade" data-v="${k}"><b>${{ again: '다시', hard: '애매', good: '알아' }[k]}</b><small>${k === 'again' ? '잠시 뒤 또' : n === 1 ? '내일' : `${n}일 뒤`}</small></button>`;
    }).join('');
  return `
    <section class="hl-card gr-review">
      <div class="gr-rv-top">
        <span class="gr-rv-n">${r.i + 1} / ${total}${retry ? ' <span class="hl-muted">다시 보기</span>' : ''}</span>
        <span class="gr-rv-s">${dot(g, card.subjectId)}${esc(cardSubj(g, card.subjectId))}</span>
        <span class="gr-rv-links">${r.canUndo ? `<button class="hl-link" data-gact="review-undo">되돌리기</button>` : ''}<button class="hl-link" data-gact="review-end">그만하기</button></span>
      </div>
      <div class="hl-meter"><span style="width:${(r.i / total) * 100}%"></span></div>
      <button class="gr-rv-card ${r.shown ? 'shown' : ''}" data-gact="review-flip" aria-label="${r.shown ? '문제와 답' : '눌러서 답 보기'}">
        <span class="front">${esc(card.front)}</span>
        ${r.shown ? `<span class="back">${card.back ? esc(card.back) : '<span class="hl-muted">적어 둔 답이 없어요</span>'}</span>` : `<span class="tap">눌러서 답 보기</span>`}
      </button>
      <div class="gr-rv-acts">${r.shown ? `<div class="gr-grades${retry ? ' two' : ''}" role="group" aria-label="얼마나 기억했나요">${opts}</div>` : `<button class="hl-btn primary block gr-flip-btn" data-gact="review-flip">답 보기</button>`}</div>
      ${card.lapses ? `<p class="hl-hint">지금까지 ${card.lapses}번 잊었어요.</p>` : C.isNew(card) && !retry ? `<p class="hl-hint">처음 보는 카드예요.</p>` : ''}
    </section>`;
}

function cardMatches(c: Card, query: string, subject: string) {
  if (subject === '~') { if (!c.suspended) return false; }
  else if (subject && (subject === '-' ? c.subjectId : c.subjectId !== subject)) return false;
  const qq = query.trim().toLowerCase();
  return !qq || c.front.toLowerCase().includes(qq) || (c.back || '').toLowerCase().includes(qq);
}

function cardEditRow(g: GrowthData, c: Card) {
  const subs = activeSubjects(g);
  // 보관한 과목의 카드여도 과목이 지워지지 않게 그 과목을 목록에 넣어 둔다
  const keep = c.subjectId && !subs.some((s) => s.id === c.subjectId) ? `<option value="${c.subjectId}" selected>${esc(subjName(g, c.subjectId))}</option>` : '';
  return `
    <li class="editing" id="gr-card-${c.id}">
      <form class="hl-form gr-card-form gr-card-edit" data-gform="card-edit" data-id="${c.id}">
        ${subs.length || keep ? `<label>과목${subjectSelect(g, 'subject', c.subjectId).replace('</select>', `${keep}</select>`)}</label>` : ''}
        <label>문제, 개념<textarea name="front" maxlength="500" rows="2" required>${esc(c.front)}</textarea></label>
        <label>답, 풀이<textarea name="back" maxlength="1000" rows="2">${esc(c.back || '')}</textarea></label>
        <label>틀린 까닭 (선택)${causeSelect(c.cause)}</label>
        <p class="hl-hint top0">${c.suspended ? '복습을 멈춘 카드예요' : C.isNew(c) ? '아직 한 번도 안 본 카드예요' : `다음 복습 ${D.short(c.due)}, 간격 ${c.interval}일${c.lapses ? `, 다시 ${c.lapses}번` : ''}`}. 고쳐도 복습 일정은 그대로예요.</p>
        <div class="hl-btn-row">
          <button class="hl-btn primary grow">저장</button>
          <button type="button" class="hl-btn" data-gact="card-cancel">취소</button>
        </div>
        <div class="gr-card-edit-acts">
          <button type="button" class="hl-link" data-gact="card-suspend" data-id="${c.id}">${c.suspended ? '다시 복습하기' : '복습 멈추기'}</button>
          <button type="button" class="hl-link danger" data-gact="card-del" data-id="${c.id}">카드 지우기</button>
        </div>
      </form>
    </li>`;
}

export function cardList(g: GrowthData, ui: UIState, today: string) {
  const all = g.cards.filter((c) => c.id === ui.editingCard || cardMatches(c, ui.cardQuery, ui.cardSubject))
    .sort((a, b) => (!!a.suspended !== !!b.suspended ? (a.suspended ? 1 : -1) : a.due !== b.due ? (a.due < b.due ? -1 : 1) : a.createdOn < b.createdOn ? 1 : -1));
  const lim = ui.cardLimit;
  let list = all.slice(0, lim);
  const ed = ui.editingCard ? all.find((c) => c.id === ui.editingCard) : null;
  if (ed && !list.includes(ed)) list = [ed, ...list.slice(0, lim - 1)];
  if (!all.length) return g.cards.length
    ? emptyState({ compact: true, icon: icon('search'), title: '맞는 카드가 없어요' })
    : emptyState({ compact: true, icon: icon('cards'), title: '아직 카드가 없어요', body: '틀린 문제나 헷갈리는 개념을 카드로 만들어 두세요. 잊을 때쯤 다시 보여 드려요.' });
  return `<ul class="gr-cards">${list.map((c) => {
    if (c.id === ui.editingCard) return cardEditRow(g, c);
    const n = D.diff(today, c.due);
    const when = c.suspended ? '<em class="off">멈춤</em>' : C.isNew(c) ? (n <= 0 ? '새 카드' : `${D.short(c.due)}부터`) : n <= 0 ? '<em>오늘 복습</em>' : n === 1 ? '내일 복습' : `${D.short(c.due)} 복습`;
    return `
    <li id="gr-card-${c.id}" class="${c.suspended ? 'off' : ''}">
      <button class="tx" data-gact="card-edit" data-id="${c.id}"><b>${esc(c.front)}</b>${c.back ? `<small>${esc(c.back)}</small>` : ''}
        <span class="meta">${dot(g, c.subjectId)}${esc(cardSubj(g, c.subjectId))}, ${when}${c.lapses ? `, 다시 ${c.lapses}번` : ''}${c.cause ? `, ${CAUSE_LABEL[c.cause]}` : ''}</span></button>
      <button class="hl-icon-btn ghost sm" data-gact="card-edit" data-id="${c.id}" aria-label="카드 고치기">${icon('edit')}</button>
    </li>`;
  }).join('')}</ul>${all.length > list.length ? `<button class="hl-btn block gr-more-btn" data-gact="more-cards">${Math.min(80, all.length - list.length)}장 더 보기 <span class="hl-muted">남은 ${all.length - list.length}장</span></button>` : ''}`;
}

/** 붙여 넣은 줄을 읽은 결과 미리 보기 (고른 과목에 이미 있는 카드와 겹치는지 본다) */
export function bulkPreview(g: GrowthData, text: string, subjectId: string | null, today: string) {
  if (!text.trim()) return '한 줄에 한 장씩 적어 주세요. 앞과 뒤는 탭이나 - : = 로 나눠요.';
  const r = C.parseBulk(text, g.cards, subjectId);
  const skip = [r.dup ? `겹치는 ${r.dup}장` : '', r.over ? `${C.BULK_MAX}장을 넘는 ${r.over}장` : '', r.bad ? `빈 줄 ${r.bad}개` : ''].filter(Boolean);
  const per = C.newPerDay(g);
  const waiting = C.waitingNew(g, today) + C.reviewQueue(g, today).filter(C.isNew).length;
  const spread = per > 0 ? Math.ceil((r.items.length + waiting) / per) : 0;
  const onlyFront = r.items.filter((x) => !x.back).length;
  return `${r.items.length ? `<b>${r.items.length}장</b> 넣을게요` : '넣을 카드가 없어요'}${skip.length ? `, ${skip.join(', ')}은 빼요` : ''}.`
    + `${r.items.length && onlyFront ? ` 그중 ${onlyFront}장은 뒷면 없이 앞면만 있어요.` : ''}`
    + `${r.items.length && spread > 1 ? ` 새 카드는 하루 ${per}장씩이라 ${spread}일에 나눠 나와요.` : ''}`;
}

/** 카드 만들기 과목: 지금 쓰는 과목이 아니면 과목 없음 */
export const cardFormSubject = (g: GrowthData, ui: UIState): string | null =>
  ui.cardFormSubject && activeSubjects(g).some((s) => s.id === ui.cardFormSubject) ? ui.cardFormSubject : null;

function cardAddCard(g: GrowthData, ui: UIState, today: string) {
  const subjSel = `<select name="subject" aria-label="과목"><option value="">과목 없음</option>${activeSubjects(g).map((s) => `<option value="${s.id}" ${s.id === ui.cardFormSubject ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
  const seg = `<div class="hl-seg gr-mini-seg" role="group" aria-label="만드는 방법">${([['one', '한 장씩'], ['bulk', '한꺼번에 넣기']] as const)
    .map(([k, l]) => `<button type="button" class="hl-seg-btn ${ui.cardAdd === k ? 'on' : ''}" data-gact="card-add-mode" data-v="${k}" aria-pressed="${ui.cardAdd === k}">${l}</button>`).join('')}</div>`;
  const body = ui.cardAdd === 'bulk' ? `
      <form class="hl-form gr-card-form" data-gform="card-bulk">
        ${activeSubjects(g).length ? `<label>과목${subjSel}</label>` : ''}
        <label>카드 목록<textarea name="lines" data-gact="bulk-text" rows="8" placeholder="2NF - 부분 함수 종속 제거&#10;3NF - 이행 함수 종속 제거&#10;BCNF = 결정자가 모두 후보키&#10;정규화 하는 까닭">${esc(ui.bulkText)}</textarea></label>
        <p class="hl-hint top0" id="gr-bulk-preview" aria-live="polite">${bulkPreview(g, ui.bulkText, cardFormSubject(g, ui), today)}</p>
        <label>틀린 까닭 (선택, 모든 카드에)${causeSelect(undefined)}</label>
        <button class="hl-btn primary block">카드 넣기</button>
        <p class="hl-hint top0">한 줄이 한 장이에요. 앞과 뒤는 탭, -, :, = 순서로 찾아 나눠요 (기호 양옆은 띄어 써 주세요). 나눔표가 없으면 앞면만 만들어요. 줄 앞 번호와 글머리표는 지우고, 한 번에 ${C.BULK_MAX}장까지 넣어요. 표에서 복사한 두 칸도 돼요.</p>
      </form>` : `
      <form class="hl-form gr-card-form" data-gform="card">
        ${activeSubjects(g).length ? `<label>과목${subjSel}</label>` : ''}
        <label>문제, 개념<textarea name="front" maxlength="500" rows="2" required placeholder="예: 2NF와 3NF 차이는?"></textarea></label>
        <label>답, 풀이 (선택)<textarea name="back" maxlength="1000" rows="2" placeholder="예: 부분 함수 종속 제거, 이행 함수 종속 제거"></textarea></label>
        <label>틀린 까닭 (선택)${causeSelect(undefined)}</label>
        <button class="hl-btn primary block">카드 추가</button>
      </form>`;
  return `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('plus')}카드 만들기</h2></div>
      ${seg}${body}
    </section>`;
}

function viewCards(g: GrowthData, ui: UIState, today: string) {
  const q = C.reviewQueue(g, today);
  const due = q.length;
  const fresh = q.filter(C.isNew).length;
  const by = C.dueBySubject(g, today);
  const live = g.cards.filter((c) => !c.suspended).length;
  const off = g.cards.length - live;
  const waiting = C.waitingNew(g, today);
  const per = C.newPerDay(g);
  const subjOpts = [...new Set(g.cards.map((c) => c.subjectId))];
  return `
    ${g.cards.length ? `
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('cards')}오늘 복습</h2><span class="hl-muted">전체 ${live}장${off ? `, 멈춤 ${off}장` : ''}</span></div>
      <div class="gr-goal-nums"><b>${due}장</b> ${due ? `남았어요${fresh ? ` <span class="hl-muted">새 카드 ${fresh}장 포함</span>` : ''}` : '다 했어요'}</div>
      ${by.length > 1 || by[0]?.subjectId ? `<ul class="gr-due-subs">${by.map((x) => `<li>${dot(g, x.subjectId)}<span class="n">${esc(cardSubj(g, x.subjectId))}</span><span class="c"><b>${x.due}</b> / ${x.total}장</span>${x.due ? `<button class="hl-btn sm" data-gact="review-start" data-subject="${x.subjectId ?? '-'}">복습</button>` : '<span class="gr-due-ok">끝</span>'}</li>`).join('')}</ul>` : ''}
      ${due ? `<button class="hl-btn primary block" data-gact="review-start">${icon('play')}${due}장 복습 시작</button>` : ''}
      <form class="gr-inline-set" data-gform="new-per-day">
        <label for="gr-npd">새 카드 하루</label>
        <input id="gr-npd" name="n" type="number" inputmode="numeric" min="0" max="500" value="${per}">
        <span>장까지</span>
        <button class="hl-btn sm">저장</button>
      </form>
      <p class="hl-hint top0">${waiting ? `한도 때문에 새 카드 ${waiting}장이 기다리고 있어요. 내일부터 차례로 나와요.` : '한꺼번에 많이 넣어도 하루에 몰리지 않게 나눠서 꺼내요.'}${per === 0 ? ' 0장이면 새 카드는 나오지 않아요.' : ''}</p>
    </section>` : ''}
    ${causeCard(g, ui)}
    ${cardAddCard(g, ui, today)}
    <section class="hl-card">
      <div class="hl-head"><h2>${icon('list')}카드 목록</h2></div>
      ${g.cards.length ? `<div class="gr-card-filter">
        <label class="gr-search">${icon('search')}<input type="search" data-gact="card-search" value="${esc(ui.cardQuery)}" placeholder="문제나 답으로 찾기" aria-label="카드 검색" autocomplete="off"></label>
        ${subjOpts.length > 1 || off ? `<select data-gact="card-subject" aria-label="카드 거르기"><option value="">모든 카드</option>${subjOpts.length > 1 ? subjOpts.map((id) => `<option value="${id ?? '-'}" ${ui.cardSubject === (id ?? '-') ? 'selected' : ''}>${esc(cardSubj(g, id))}</option>`).join('') : ''}${off ? `<option value="~" ${ui.cardSubject === '~' ? 'selected' : ''}>멈춘 카드</option>` : ''}</select>` : ''}
      </div>` : ''}
      <div id="gr-card-list">${cardList(g, ui, today)}</div>
    </section>`;
}

// ═════════ 틀린 까닭 ═════════

const CAUSE_TIP: Record<Cause, string> = {
  concept: '개념서로 돌아가 원리부터 다시 짚어 보세요.',
  mistake: '문제를 끝까지 읽고, 푼 뒤 한 번 더 확인해 보세요.',
  time: '시간을 재고 푸는 연습을 늘려 보세요.',
  memory: '카드를 자주 넘기면 오래 기억해요.',
  other: '',
};
/** 받침에 맞춰 이/가 */
const iga = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? '이' : '가'; };

function causeCard(g: GrowthData, ui: UIState) {
  const b = CA.causeBreakdown(g.cards, ui.causeByLapses);
  if (!b.tagged) return '';
  const top = b.rows[0];
  const tie = b.rows.length > 1 && b.rows[1].weight === top.weight;
  const seg = `<div class="hl-seg gr-mini-seg" role="group" aria-label="세는 방법">${([[false, '카드 수'], [true, '잊은 횟수까지']] as const)
    .map(([k, l]) => `<button type="button" class="hl-seg-btn ${ui.causeByLapses === k ? 'on' : ''}" data-gact="cause-weight" data-v="${k ? 1 : 0}" aria-pressed="${ui.causeByLapses === k}">${l}</button>`).join('')}</div>`;
  return `
    <section class="hl-card gr-causes">
      <div class="hl-head"><h2>${icon('chart')}틀린 까닭</h2><span class="hl-muted">카드 ${b.tagged}장</span></div>
      ${seg}
      <ul class="hl-meters">${b.rows.map((r) => `
        <li><div class="m-head"><span class="m-name">${r.label}</span><span>${ui.causeByLapses ? `${r.weight}번` : `${r.cards}장`} <span class="hl-muted">${r.pct}%</span></span></div>
        <div class="hl-meter"><span style="width:${r.pct}%"></span></div></li>`).join('')}</ul>
      <p class="hl-hint">${tie ? '여러 까닭이 비슷하게 많아요.' : `${top.label}${iga(top.label)} 가장 많아요. ${CAUSE_TIP[top.key]}`}${ui.causeByLapses ? ' 카드 한 장을 1번으로, 다시 누른 만큼 더 셌어요.' : ''}${b.untagged ? ` 까닭을 안 고른 ${b.untagged}장은 빼고 셌어요.` : ''}</p>
    </section>`;
}

// ═════════ 기억 통계 ═════════

function memoryCard(g: GrowthData, today: string) {
  if (!g.cards.length) return '';
  const r = C.retention(g.reviewLog, today, 30);
  const up = C.upcoming(g, today, 7);
  const upMax = Math.max(1, ...up.map((x) => x.review + x.fresh));
  const hard = C.leeches(g.cards, 5);
  const tone = r.rate == null ? '' : r.rate >= 0.85 ? 'good' : r.rate >= 0.7 ? 'warn' : 'bad';
  const w = (v: number) => (r.n ? (v / r.n) * 100 : 0);
  const delta = r.rate != null && r.prev != null && r.n >= 20 ? Math.round((r.rate - r.prev) * 100) : null;
  const dayName = (d: string, i: number) => (i === 0 ? '오늘' : i === 1 ? '내일' : D.DOW[D.dow(d)]);
  return `
    <section class="hl-card gr-memory">
      <div class="hl-head"><h2>${icon('brain')}기억 통계</h2><span class="hl-muted">최근 30일</span></div>
      ${r.n ? `
      <div class="gr-goal-nums"><b class="gr-p ${tone}">${pct(r.rate!)}</b> 기억했어요<span class="hl-muted">복습 ${r.n}번 중 알아, 애매가 ${r.good + r.hard}번${delta != null && delta !== 0 ? `, 앞 30일보다 ${delta > 0 ? '+' : '−'}${Math.abs(delta)}%p` : ''}</span></div>
      <div class="gr-stack" role="img" aria-label="알아 ${r.good}번, 애매 ${r.hard}번, 다시 ${r.again}번">
        <span class="good" style="width:${w(r.good)}%"></span><span class="warn" style="width:${w(r.hard)}%"></span><span class="bad" style="width:${w(r.again)}%"></span>
      </div>
      <div class="hl-legend"><span><i class="hl-key gr-k-good"></i>알아 ${r.good}</span><span><i class="hl-key gr-k-warn"></i>애매 ${r.hard}</span><span><i class="hl-key gr-k-bad"></i>다시 ${r.again}</span>${r.fresh ? `<span>새 카드 ${r.fresh}장은 따로</span>` : ''}</div>
      ${r.n < 20 ? `<p class="hl-hint">복습이 20번쯤 쌓이면 더 믿을 만한 숫자가 돼요.</p>` : tone === 'bad' ? `<p class="hl-hint">자주 잊는다면 카드를 더 작게 나누거나, 새 카드 하루 한도를 줄여 보세요.</p>` : ''}`
      : `<p class="hl-hint top0">복습을 하면 얼마나 기억하는지 여기에 쌓여요. 새 카드를 처음 본 건 빼고 세요.</p>`}
      <div class="lbl gr-sub-lbl">앞으로 7일 복습</div>
      <div class="gr-wk gr-up" role="img" aria-label="${up.map((x, i) => `${dayName(x.date, i)} ${x.review + x.fresh}장`).join(', ')}">${up.map((x, i) => {
        const tot = x.review + x.fresh;
        return `<div class="col"><span class="v">${tot || ''}</span><span class="stk" style="height:${(tot / upMax) * 100}%">${x.fresh ? `<i class="f" style="flex:${x.fresh}"></i>` : ''}${x.review ? `<i class="r" style="flex:${x.review}"></i>` : ''}</span><span class="l">${dayName(x.date, i)}</span></div>`;
      }).join('')}</div>
      <div class="hl-legend"><span><i class="hl-key gr-key"></i>복습</span><span><i class="hl-key gr-k-fresh"></i>새 카드</span></div>
      <p class="hl-hint">지금 잡혀 있는 일정이에요. 복습하면서 새로 잡히는 카드는 더해질 수 있어요.</p>
      ${hard.length ? `
      <div class="lbl gr-sub-lbl">자주 잊는 카드</div>
      <ul class="gr-leech">${hard.map((c) => `<li><span class="tx">${dot(g, c.subjectId)}<b>${esc(c.front)}</b></span><span class="n">다시 ${c.lapses}번</span><button class="hl-btn sm" data-gact="card-jump" data-id="${c.id}">고치기</button></li>`).join('')}</ul>
      <p class="hl-hint">자꾸 잊는 카드는 답을 짧게 고치거나 둘로 나누면 잘 외워져요.</p>` : ''}
    </section>`;
}

// ═════════ 시험 준비 페이스 ═════════

function paceSection(g: GrowthData, x: Goal, today: string) {
  const pc = P.examPace(g, x, today);
  if (!pc) return '';
  const tone = { done: 'good', on: 'good', tight: 'warn', behind: 'bad' } as const;
  const label = { done: '이번 주 채웠어요', on: '페이스 좋아요', tight: '조금 밀렸어요', behind: '밀렸어요' } as const;
  const lines: string[] = [];
  if (pc.moreMin != null && pc.avgWeekMin != null) {
    const some = pc.avgWeekMin >= 10;
    lines.push(some ? `지금 페이스(한 주 약 ${P.roughHours(pc.avgWeekMin)})면 시험까지 <b>약 ${P.roughHours(pc.moreMin)}</b> 더 공부해요.` : '최근 4주에 이 공부 기록이 거의 없어요.');
    if (x.targetHours && some) {
      const goalMin = x.targetHours * 60;
      const gap = goalMin - (pc.studiedMin + pc.moreMin);
      lines.push(pc.studiedMin >= goalMin ? `목표 ${x.targetHours}시간은 이미 채웠어요.` : gap <= 0 ? `이대로면 목표 ${x.targetHours}시간을 채울 것 같아요.` : `이대로면 목표 ${x.targetHours}시간에 <b>약 ${P.roughHours(gap)}</b> 모자라요.`);
    }
  } else {
    lines.push('1주일쯤 기록이 쌓이면 지금 페이스로 시험까지 얼마나 더 하게 될지 알려 드려요.');
  }
  if (x.kind === 'exam') {
    const sum = S.scoreSummary(x, today);
    if (sum.p != null) {
      lines.push(sum.p >= 0.7 ? `모의고사 추세로는 합격선을 넘을 가능성이 높아요 (${prob(sum.p)}).`
        : sum.p >= 0.3 ? `모의고사 추세로 본 합격 확률은 ${prob(sum.p)}라 아직 장담하기 어려워요.`
          : `모의고사 추세로는 합격선이 아직 멀어요 (${prob(sum.p)}). 시간만 늘린다고 점수가 꼭 오르진 않으니, 약한 부분을 골라 늘려 보세요.`);
    }
  }
  const s = pc.suggest;
  const wkT = pc.weekTargetMin;
  return `
    <div class="gr-pace">
      <div class="gr-scores-head">
        <span class="lbl">주간 페이스${x.weeklyHours ? ` <span class="hl-muted">한 주 ${pts(x.weeklyHours)}시간 목표</span>` : ''}</span>
        ${pc.status ? `<span class="gr-pchip ${tone[pc.status]}">${label[pc.status]}</span>` : ''}
      </div>
      ${wkT != null && pc.dueByNowMin != null ? `
      <div class="hl-meter gr-pace-meter"><span class="${pc.status ? tone[pc.status] : ''}" style="width:${Math.min(100, (pc.weekMin / wkT) * 100)}%"></span><i style="left:${Math.min(100, (pc.dueByNowMin / wkT) * 100)}%"></i></div>
      <div class="gr-goal-nums">이번 주 <b>${fm(pc.weekMin)}</b> / ${fm(wkT)}${pc.status !== 'done' ? `<span class="hl-muted">오늘까지 ${fm(Math.round(pc.dueByNowMin / 5) * 5)}쯤 해 두면 좋아요${wkT < (x.weeklyHours || 0) * 60 - 1 ? '. 시험 전날까지라 줄여 잡았어요' : ''}</span>` : ''}</div>` : `
      <div class="gr-goal-nums">이번 주 <b>${fm(pc.weekMin)}</b> 공부했어요</div>`}
      <details class="gr-more" data-k="pace-${x.id}">
      <summary>${x.weeklyHours ? '페이스 자세히' : '한 주 목표 정하기'}</summary>
      <dl class="hl-facts gr-score-facts">
        ${pc.avgWeekMin != null ? `<div><dt>최근 4주 한 주 평균</dt><dd>${fm(Math.round(pc.avgWeekMin / 10) * 10)}</dd></div>` : ''}
        ${pc.needWeekMin != null ? `<div><dt>목표 시간까지 한 주에</dt><dd>${fm(Math.ceil(pc.needWeekMin / 10) * 10)}</dd></div>` : ''}
        <div><dt>시험까지</dt><dd>${pc.daysLeft}일</dd></div>
      </dl>
      <p class="hl-hint">${lines.join(' ')}</p>
      <form class="gr-inline-set" data-gform="weekly" data-goal="${x.id}">
        <label for="gr-wk-${x.id}">한 주 목표</label>
        <input id="gr-wk-${x.id}" name="hours" type="number" inputmode="decimal" enterkeyhint="done" min="0" max="168" step="0.5" value="${x.weeklyHours ?? ''}" placeholder="${s ? pts(s.hours) : '10'}">
        <span>시간</span>
        <button class="hl-btn sm">저장</button>
      </form>
      ${s && s.hours !== x.weeklyHours ? `<button class="hl-link gr-suggest" data-gact="weekly-suggest" data-id="${x.id}" data-v="${s.hours}">추천 ${pts(s.hours)}시간으로 정하기 <span class="hl-muted">${s.why === 'need' ? `목표 ${x.targetHours}시간을 채우려면` : '최근 4주 평균'}</span></button>` : ''}
      </details>
    </div>`;
}
