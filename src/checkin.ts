// ════════════════════════════════════════════════════════
// checkin.ts — 일주일 후기 (테스트하는 지인에게 딱 한 번 묻는다)
//  이 기기에서 앱을 연 날과 들어간 공간을 날짜로만 적어 둔다 (금액, 기록 내용은 없다).
//  처음 연 지 7일이 지나고 3일 넘게 썼으면 홈에 짧은 질문 카드를 띄우고,
//  답은 의견 보내기와 같은 메일로 보낸다. 이 기기 밖으로는 이용자가 보낼 때만 나간다.
// ════════════════════════════════════════════════════════
import { openSheet, closeSheet, toast, escapeHtml as esc } from './utils';
import { icon } from './money/icons';
import { FEEDBACK_TO, appBuild } from './feedback';

export type UseSpace = 'money' | 'growth' | 'health';
export interface Usage {
  first: string;
  days: string[];
  sp: Record<UseSpace, string[]>;
  done?: boolean;
  later?: string;
}

const KEY = 'jl-usage-v1';
const SHEET = 'checkin-sheet';
const KEEP = 60;
const SPACE_NAME: Record<UseSpace, string> = { money: '자금', growth: '공부', health: '몸' };

const dkOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (dk: string, n: number) => {
  const [y, m, d] = dk.split('-').map(Number);
  return dkOf(new Date(y, m - 1, d + n));
};
const daysBetween = (a: string, b: string) => {
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
};

export const emptyUsage = (dk: string): Usage => ({ first: dk, days: [], sp: { money: [], growth: [], health: [] } });

const push = (list: string[], dk: string) => (list.includes(dk) ? list : [...list, dk].slice(-KEEP));

/** 그날 앱을 연 것(과 들어간 공간)을 더한다 */
export function recordUse(u: Usage, dk: string, space?: UseSpace): Usage {
  const next: Usage = { ...u, days: push(u.days, dk), sp: { ...u.sp } };
  if (space) next.sp[space] = push(u.sp[space] || [], dk);
  return next;
}

/** 처음 연 지 7일이 지났고 3일 넘게 썼으면 묻는다 (답했거나 미룬 날 전이면 안 묻는다) */
export function checkinDue(u: Usage, dk: string): boolean {
  if (u.done) return false;
  if (u.later && dk < u.later) return false;
  return daysBetween(u.first, dk) >= 7 && u.days.length >= 3;
}

/** 메일에 붙는 쓴 날 요약: 날짜 수만, 금액이나 내용은 없다 */
export function usageSummary(u: Usage, dk: string): string {
  const span = Math.max(1, daysBetween(u.first, dk) + 1);
  const sp = (Object.keys(SPACE_NAME) as UseSpace[])
    .map((k) => `${SPACE_NAME[k]} ${(u.sp[k] || []).length}일`).join(', ');
  return `처음 연 지 ${span}일 중 ${u.days.length}일 열었어요 (${sp})`;
}

/** 가장 많이 들어간 공간 (없으면 null) */
export function topSpace(u: Usage): UseSpace | null {
  let best: UseSpace | null = null, n = 0;
  for (const k of Object.keys(SPACE_NAME) as UseSpace[]) {
    const c = (u.sp[k] || []).length;
    if (c > n) { best = k; n = c; }
  }
  return best;
}

function read(): Usage | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || typeof raw.first !== 'string' || !Array.isArray(raw.days)) return null;
    const sp = raw.sp || {};
    return { ...raw, sp: { money: sp.money || [], growth: sp.growth || [], health: sp.health || [] } };
  } catch { return null; }
}
function write(u: Usage) {
  try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* 저장 못 해도 앱은 그대로 */ }
}

/** 앱을 연 날, 공간에 들어간 날을 적는다 (둘러보기 중에는 적지 않는다) */
export function trackUse(space?: UseSpace) {
  if (document.documentElement.classList.contains('is-demo')) return;
  const dk = dkOf();
  write(recordUse(read() || emptyUsage(dk), dk, space));
}

// ───────── 홈 카드와 시트 ─────────

const Q1 = ['다음 주에도 쓸 것 같아요', '잘 모르겠어요', '아마 안 쓸 것 같아요'];
const Q2 = ['월급날까지 하루에 쓸 돈', '가계부 기록', '공부 기록', '몸 기록', '아직 모르겠어요'];
const Q2_BY_SPACE: Record<UseSpace, number> = { money: 0, growth: 2, health: 3 };

export function checkinCardHTML(demo = false): string {
  if (demo) return '';
  const u = read();
  if (!u || !checkinDue(u, dkOf())) return '';
  return `<div class="wn-card ck-card">
      <button type="button" class="wn-open" data-ck="open">
        <span class="wn-ic" aria-hidden="true">${icon('message', 18)}</span>
        <span class="wn-tx"><small>일주일 써 보니 어때요?</small><b>질문 두 개만 답해 주세요, 30초면 끝나요</b></span>
      </button>
      <button type="button" class="wn-x" data-ck="later" aria-label="일주일 후기 나중에 하기">${icon('close', 16)}</button>
    </div>`;
}

/** 카드의 닫기: 사흘 뒤에 한 번 더 묻는다 */
export function laterCheckin() {
  const u = read();
  if (u) write({ ...u, later: addDays(dkOf(), 3) });
}

function ensure() {
  if (document.getElementById(SHEET)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay cd-overlay';
  el.id = SHEET;
  el.innerHTML = `
    <div class="sheet-panel imp-panel cd-panel fb-panel" role="dialog" aria-modal="true" aria-labelledby="ck-t">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <span></span>
        <h2 id="ck-t">일주일 후기</h2>
        <button type="button" class="imp-icon-btn" data-ck="close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body cd-body" id="ck-body"></div>
      <footer class="cd-foot"><button type="button" class="cd-btn primary" data-ck="send">메일로 보내기</button></footer>
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) { closeSheet(SHEET); return; }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ck]');
    if (b?.dataset.ck === 'close') closeSheet(SHEET);
    if (b?.dataset.ck === 'send') send();
  });
}

const radios = (name: string, label: string, opts: string[], on: number) =>
  `<fieldset class="ck-q"><legend>${label}</legend><div class="cd-spaces" role="radiogroup">${opts.map((o, i) =>
    `<label class="cd-chip"><input type="radio" name="${name}" value="${i}"${i === on ? ' checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div></fieldset>`;

function paint(u: Usage) {
  const body = document.getElementById('ck-body');
  if (!body) return;
  const top = topSpace(u);
  body.innerHTML = `
    <p class="fb-lead">써 주셔서 고마워요. 솔직하게 답해 주시면 앱을 고치는 데 그대로 써요.</p>
    ${radios('ck-1', '1. 다음 주에도 쓸 것 같아요?', Q1, -1)}
    ${radios('ck-2', '2. 제일 쓸모 있던 건 뭐였어요?', Q2, top ? Q2_BY_SPACE[top] : -1)}
    <label class="cd-f"><span>아쉬웠던 점 하나 (적지 않아도 돼요)</span><textarea id="ck-text" rows="3" maxlength="800" placeholder="예: 매일 적기가 귀찮았어요"></textarea></label>
    <p class="cd-note">${esc(usageSummary(u, dkOf()))}. 이 날짜 수도 같이 보내요. 금액이나 기록 내용은 붙지 않아요.</p>`;
}

function picked(name: string): number {
  const r = document.querySelector<HTMLInputElement>(`#${SHEET} input[name="${name}"]:checked`);
  return r ? Number(r.value) : -1;
}

/** 메일 본문 (순수하게 글자만 만든다) */
export function checkinMailto(a1: string, a2: string, text: string, summary: string, build: string): string {
  const body = [`1. 다음 주에도: ${a1}`, `2. 쓸모 있던 것: ${a2}`, text.trim() ? `3. 아쉬운 점: ${text.trim()}` : '', '', '----', summary, `버전: ${build}`]
    .filter((l, i) => l || i === 3).join('\n');
  return `mailto:${FEEDBACK_TO}?subject=${encodeURIComponent('[잘살자 일주일 후기]')}&body=${encodeURIComponent(body)}`;
}

function send() {
  const u = read();
  if (!u) return;
  const q1 = picked('ck-1'), q2 = picked('ck-2');
  if (q1 < 0 || q2 < 0) { toast('두 질문에 하나씩 골라 주세요'); return; }
  const text = (document.getElementById('ck-text') as HTMLTextAreaElement | null)?.value || '';
  location.href = checkinMailto(Q1[q1], Q2[q2], text, usageSummary(u, dkOf()), appBuild());
  write({ ...u, done: true });
  setTimeout(() => {
    closeSheet(SHEET);
    document.querySelector('.ck-card')?.remove();
    toast('메일 앱에서 보내기를 눌러야 전달돼요');
  }, 600);
}

export function openCheckin() {
  const u = read();
  if (!u) return;
  ensure();
  paint(u);
  openSheet(SHEET);
}
