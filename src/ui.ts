// ════════════════════════════════════════════════════════
// ui.ts — 폼 / 시트 / 네비게이션 / 인터랙션
// ════════════════════════════════════════════════════════
// @ts-nocheck
import { effectiveDay, fixedRowsForDate, ledgerFloorYm, thisStartMonth, canSplitFromThisMonth, splitFromThisMonth } from './fixedSync';
import { settledNote } from './money/ledgerList';
import { cardPerf } from './cardPerf';
import { cardLimitNow, limitText, onCard, entryCard, attachBatch } from './cardLimit';
import { savingsCalc } from './savings';
import { suggestPurpose, markChecked } from './assetHistory';
import { INCOME_CATS, EXPENSE_CATS, LEDGER_CATEGORIES, LEDGER_INCOME_CATEGORIES, LEDGER_CAT_COLORS } from './config';
import { parseAmountInput, formatAmountInput, uid, today, dateKey, keyDate, fmtFull, fmtShort, fmtSigned, escapeHtml, josa, showBadge, toast, confirmDialog, openSheet, closeSheet } from './utils';
import { ledgerDateText } from './ledgerDateText';
export { ledgerDateText };
import { publishSharedGoal, fetchSharedGoalByCode, createHousehold, joinHousehold, leaveHousehold, getCurrentHouseholdCode } from './cloud';
import { state, save, syncLedgerToBalance, syncCardAuto, cardPrepaidNow, DEFAULT_CARDS, normalizeTheme, THEMES, type ThemeName } from './state';
import * as renderModule from './render';
import { getGeminiKey, setGeminiKey, hasGeminiKey, getHomeInsight, getLedgerAnalysis, chatWithAI, renderMarkdown } from './ai';
import { ASSET_TYPES, ASSET_PURPOSES, PURPOSE_COLORS, setLedgerLink, peerAssets } from './assets';
import { setMonthBudget, getMonthBudget, getMonthActual } from './budget';
import { computeStreak } from './streak';
import { markForecastSeen } from './onboard';
import { exitAltSpace } from './space';
import { openSettings, paintDangerInput } from './settingsPage';
import { icon, catIcon, subIcon, groupIcon } from './money/icons';
import { classify, learnHistory, merchantKey } from './bankImport';
import { removeWhere, restoreRemoved } from './listUndo';
import { showUndo } from './money/undoToast';
import { isBalanceHidden } from './balanceMask';
import { migrateCategoryNames, migrateCategoryList, replaceOldCategoryNames } from './categoryNames';
import { krwWords } from './krwWords';
import { NON_SPENDING } from './insights';
import type { LedgerItem } from './types';
import { frequentEntries, type FreqItem } from './money/frequent';

const _sameId = (a, b) => a?.id === b?.id;
/** state[key] 목록에서 지우고 '실행 취소'를 띄운다 (확인 창 없이) */
function _deleteWithUndo(key, pred, text, rerender) {
  const r = removeWhere(state[key] || [], pred);
  if (!r.removed.length) return;
  state[key] = r.list;
  save();
  rerender();
  showUndo(text, () => {
    state[key] = restoreRemoved(state[key] || [], r.removed, key === 'watchlist' ? (a, b) => a.symbol === b.symbol : _sameId);
    save();
    rerender();
  });
}

// ── 목표 관련 ────────────────────────────────────────────
let _editGoalId = null;

export function openGoalForm(id) {
  _editGoalId = id || null;
  const g = id ? (state.goals || []).find((x) => x.id === id) : null;

  document.getElementById('goal-sheet-title').textContent = g ? '목표 수정' : '목표 추가';
  document.getElementById('goal-emoji').value = g?.emoji || '';
  document.getElementById('goal-name').value = g?.name || '';
  document.getElementById('goal-target').value = g?.targetAmount || '';
  document.getElementById('goal-date').value = g?.targetDate || '';
  document.getElementById('goal-saved').value = g?.savedAmount || '';

  openSheet('goal-sheet');
  setTimeout(() => document.getElementById('goal-name')?.focus(), 80);
}

export function saveGoal() {
  const emoji = document.getElementById('goal-emoji').value.trim() || '🎯';
  const name = document.getElementById('goal-name').value.trim();
  const targetAmount = Number(document.getElementById('goal-target').value) || 0;
  // '2026-12', '2026.12', '2026년 12월' 모두 '202612'로
  const rawDate = document.getElementById('goal-date').value.trim();
  const dm = rawDate.match(/(\d{4})\D*(\d{1,2})/);
  const targetDate = dm && +dm[2] >= 1 && +dm[2] <= 12 ? `${dm[1]}${dm[2].padStart(2, '0')}` : '';
  if (rawDate && !targetDate) { toast('목표 시기는 202612처럼 연도와 월로 적어 주세요'); return; }
  const savedAmount = Number(document.getElementById('goal-saved').value) || 0;

  if (!name) { toast('목표 이름을 적어 주세요'); return; }
  if (!targetAmount) { toast('목표 금액을 적어 주세요'); return; }
  if (targetAmount < 0 || targetAmount > 100_000_000_000) { toast('목표 금액은 1원에서 1,000억 원 사이로 적어 주세요'); return; }
  if (savedAmount < 0) { toast('모은 돈은 0원 이상으로 적어 주세요'); return; }

  if (!state.goals) state.goals = [];

  // 고칠 때는 공유 코드, 만든 날 같은 다른 정보를 그대로 둔다
  const prevGoal = _editGoalId ? (state.goals || []).find((g) => g.id === _editGoalId) : null;
  const goal = { ...(prevGoal || {}), id: _editGoalId || uid(), emoji, name, targetAmount, targetDate, savedAmount };

  if (_editGoalId) {
    state.goals = state.goals.map((g) => (g.id === _editGoalId ? goal : g));
  } else {
    state.goals.push(goal);
  }

  save();
  closeSheet('goal-sheet');
  renderModule.renderGoals();
  toast('목표를 저장했어요');
}

export function deleteGoal(id) {
  _deleteWithUndo('goals', (g) => g.id === id, '목표를 지웠어요', () => renderModule.renderGoals());
}

// ── 네비게이션 ─────────────────────────────────────────
const PAGE_MAP = {
  home: 'page-home',
  assets: 'page-assets',
  loans: 'page-loans',
  forecast: 'page-forecast',
  entries: 'page-entries',
  ledger: 'page-ledger',
  report: 'page-report',
  goals: 'page-goals',
  wishlist: 'page-wishlist',
  finance: 'page-finance',
  settings: 'page-settings',
};
// 바텀 탭 5개와 각 탭에 묶인 화면. 한 탭에 화면이 둘 이상이면 상단에 전환 버튼을 띄운다.
const NAV_GROUPS: { tab: string; pages: { page: string; label: string }[] }[] = [
  { tab: 'home', pages: [{ page: 'home', label: '오늘' }] },
  { tab: 'ledger', pages: [{ page: 'ledger', label: '가계부' }, { page: 'entries', label: '고정 항목' }] },
  { tab: 'report', pages: [{ page: 'report', label: '리포트' }, { page: 'forecast', label: '잔고 예측' }] },
  { tab: 'goals', pages: [{ page: 'goals', label: '저축 목표' }, { page: 'wishlist', label: '위시리스트' }] },
  { tab: 'assets', pages: [{ page: 'assets', label: '자산' }, { page: 'loans', label: '대출' }, { page: 'finance', label: '투자' }] },
];
const groupOf = (page: string) => NAV_GROUPS.findIndex((g) => g.pages.some((p) => p.page === page));
let _curNavPage = 'home';

function renderSectionSwitch(page: string, pageEl: HTMLElement) {
  pageEl.querySelector(':scope > .section-switch')?.remove();
  const group = NAV_GROUPS[groupOf(page)];
  // 가계부 탭은 화면 안 칩 줄(기록, 월별 요약, 예산, 고정 항목, 카드)이 전환을 맡는다
  if (!group || group.pages.length < 2 || group.tab === 'ledger') return;
  const bar = document.createElement('div');
  bar.className = 'section-switch';
  bar.setAttribute('role', 'tablist');
  bar.innerHTML = group.pages
    .map((p) => `<button type="button" role="tab" data-goto="${p.page}" aria-selected="${p.page === page}" class="${p.page === page ? 'on' : ''}">${p.label}</button>`)
    .join('');
  bar.querySelectorAll<HTMLElement>('[data-goto]').forEach((b) =>
    b.addEventListener('click', () => { if (b.dataset.goto !== page) navigate(b.dataset.goto); }),
  );
  pageEl.prepend(bar);
}

/** 자금 탭별로 보던 스크롤 자리 */
const _scrollMemo = new Map<string, { y: number; at: number }>();
export function navigate(page, _btn?) {
  // 설정은 공간 밖의 앱 화면이다: 연 곳으로 돌아오게 따로 연다 (settingsPage.ts)
  if (page === 'settings') { openSettings(); return; }
  exitAltSpace(); // 자금 화면으로 이동하면 건강, 성장 공간에서 빠져나온다
  if (!PAGE_MAP[page]) page = 'home';
  if (page === 'forecast') markForecastSeen();
  const prevIdx = groupOf(_curNavPage);
  const nextIdx = groupOf(page);
  // 다른 탭에 다녀오면 보던 자리로 (같은 탭을 다시 누르면 맨 위로)
  const leaving = _curNavPage;
  if (leaving && leaving !== page && document.getElementById(PAGE_MAP[leaving])?.classList.contains('active')) {
    _scrollMemo.set(leaving, { y: window.scrollY, at: Date.now() });
  }
  const memo = leaving !== page ? _scrollMemo.get(page) : undefined;
  _curNavPage = page;

  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active', 'nav-right', 'nav-left'));
  const nextEl = document.getElementById(PAGE_MAP[page]);
  if (nextEl) {
    // 방향 클래스를 active 보다 먼저 추가 → active 추가 순간 이미 셀렉터가 매칭돼
    // 브라우저가 display:block + 애니메이션을 동시에 적용, 한 프레임 flash 없음
    const dirCls = (prevIdx >= 0 && nextIdx >= 0 && prevIdx !== nextIdx)
      ? (nextIdx > prevIdx ? 'nav-right' : 'nav-left') : '';
    if (dirCls) nextEl.classList.add(dirCls);
    nextEl.classList.add('active');
    if (dirCls) nextEl.addEventListener('animationend', () => nextEl.classList.remove(dirCls), { once: true });
  }

  // 자금 바텀 탭만 갱신 (건강 탭은 건드리지 않음). data-page로 정확히 매칭
  document.querySelectorAll('#bottom-nav .nav-btn').forEach((b) => b.classList.remove('active'));
  const tab = NAV_GROUPS[nextIdx]?.tab;
  if (tab) document.querySelector(`#bottom-nav .nav-btn[data-page="${tab}"]`)?.classList.add('active');

  if (page === 'home') document.dispatchEvent(new Event('onboard:refresh'));
  if (page === 'forecast') renderModule.renderForecast();
  if (page === 'ledger') renderModule.renderLedger();
  if (page === 'report') renderModule.renderReport();
  if (page === 'goals') renderModule.renderGoals();
  if (page === 'assets') renderModule.renderAssets();
  if (page === 'loans') renderModule.renderLoans();
  if (page === 'wishlist') renderModule.renderWishlist();
  if (page === 'finance') {
    renderModule.refreshAllStocks();
    renderModule.renderFinance();
  }
  // 렌더가 페이지 내용을 갈아끼울 수 있으므로 전환 버튼은 마지막에 붙인다
  if (nextEl) renderSectionSwitch(page, nextEl);

  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  // 10분 안에 돌아오면 보던 자리로
  if (memo && Date.now() - memo.at < 600_000 && memo.y > 0) {
    requestAnimationFrame(() => window.scrollTo({ top: memo.y, behavior: 'instant' as ScrollBehavior }));
  }
}

// ── 테마 ───────────────────────────────────────────────
export const THEME_CACHE_KEY = 'jalsalja_theme';

/** 테마를 화면에 적용한다. 로그인 전 첫 화면도 같은 테마로 보이도록 기기에 기억해 둔다 */
export function applyTheme() {
  const t = normalizeTheme(state.theme);
  state.theme = t;
  paintTheme(t);
  try { localStorage.setItem(THEME_CACHE_KEY, t); } catch { /* 저장 불가 */ }
  document.querySelectorAll<HTMLElement>('.theme-option').forEach((b) => {
    const on = b.dataset.theme === t;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
  });
}

export function paintTheme(t: ThemeName) {
  document.body.dataset.theme = t;
  document.documentElement.setAttribute('data-boot-theme', t);
  // 라이트 계열 테마는 기존 라이트 보정 스타일도 함께 쓴다
  document.body.classList.toggle('light-theme', t !== 'dark');
  document.documentElement.style.colorScheme = t === 'dark' ? 'dark' : 'light';
  const meta = THEMES.find((x) => x.key === t)?.meta;
  if (meta) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', meta);
}

export function setTheme(t: ThemeName) {
  if (state.theme === t) return;
  state.theme = t;
  applyTheme();
  save();
}

// ── 잔고 시트 ──────────────────────────────────────────
// 잔고를 숨겨 둔 상태면 시트에서도 금액을 가리고, '보기'를 눌러야 보여 준다
let _balanceSheetMasked = false;

export function revealBalanceSheet() {
  const cur = document.getElementById('balance-sheet-current');
  const inp = document.getElementById('balance-sheet-input');
  const btn = document.getElementById('btn-balance-sheet-reveal');
  _balanceSheetMasked = false;
  if (cur) cur.textContent = fmtFull(state.balance);
  if (btn) btn.hidden = true;
  if (inp && !inp.value) {
    inp.value = state.balance || '';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }
  inp?.focus();
}

export function openBalanceSheet() {
  const cur = document.getElementById('balance-sheet-current');
  const inp = document.getElementById('balance-sheet-input');
  const btn = document.getElementById('btn-balance-sheet-reveal');
  _balanceSheetMasked = isBalanceHidden();

  if (cur) cur.textContent = _balanceSheetMasked ? '●●●●●원' : fmtFull(state.balance);
  if (btn) btn.hidden = !_balanceSheetMasked;
  if (inp) {
    inp.value = _balanceSheetMasked ? '' : (state.balance || '');
    inp.placeholder = _balanceSheetMasked ? '새 잔고 입력' : '수정할 잔고 입력';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }

  openSheet('balance-sheet');
  setTimeout(() => inp?.focus(), 80);
}

export function submitBalanceSheet() {
  const raw = document.getElementById('balance-sheet-input')?.value ?? '';
  // 가린 채로 빈칸이면 잔고를 0으로 바꾸지 않는다 (지금 금액을 보지 않았으니)
  if (_balanceSheetMasked && String(raw).trim() === '' && state.balance) { toast('새 잔고를 적어 주세요'); return; }
  state.balance = Number(raw) || 0;

  save();
  renderModule.renderHome();

  if (document.getElementById('page-forecast')?.classList.contains('active')) {
    renderModule.renderForecast();
  }

  closeSheet('balance-sheet');
  showBadge('잔고를 고쳤어요');
}

// ── 프로필 시트 ────────────────────────────────────────
export function openProfileSheet() {
  const user = window.currentUser;
  const avatar = document.getElementById('profile-sheet-avatar');
  const name = document.getElementById('profile-sheet-name');
  const email = document.getElementById('profile-sheet-email');

  if (name) name.textContent = user?.displayName || '사용자';
  if (email) email.textContent = user?.email || '-';

  if (avatar) {
    avatar.innerHTML = user?.photoURL
      ? `<img src="${escapeHtml(user.photoURL)}" alt="" referrerpolicy="no-referrer">`
      : (user?.displayName || user?.email || '?')[0].toUpperCase();
  }

  openSheet('profile-sheet');
}

export function confirmSignOut() {
  closeSheet('profile-sheet');
  openSheet('signout-sheet');
}

// ── 위험선 ─────────────────────────────────────────────
export function onDangerLineChange() {
  const input = document.getElementById('danger-line-input') as HTMLInputElement | null;
  const n = parseAmountInput(input?.value || '');
  state.dangerLine = n;
  // 적는 동안에도 설정 화면처럼 쉼표를 넣되, 커서가 끝으로 튀지 않게 끝에서부터의 거리를 지킨다
  if (input) {
    const fromEnd = input.value.length - (input.selectionStart ?? input.value.length);
    input.value = input.value.trim() === '' ? '' : formatAmountInput(n);
    const pos = Math.max(0, input.value.length - fromEnd);
    try { input.setSelectionRange(pos, pos); } catch { /* 일부 브라우저 */ }
  }
  paintDangerInput(n);

  save();
  renderModule.renderHome();

  if (document.getElementById('page-forecast')?.classList.contains('active')) {
    renderModule.renderForecast();
  }
}

export function saveSetting(key, val) {
  if (key === 'dangerLine') {
    state.dangerLine = Number(val) || 0;

    const dangerInput = document.getElementById('danger-line-input');
    if (dangerInput) dangerInput.value = state.dangerLine ? state.dangerLine.toLocaleString('ko-KR') : '';

    save();
    renderModule.renderHome();
    if (document.getElementById('page-forecast')?.classList.contains('active')) {
      renderModule.renderForecast();
    }
  }
}

// ── 항목 폼 ────────────────────────────────────────────
export function showForm(entry) {
  document.getElementById('form-overlay').style.display = 'flex';
  document.body.style.overflow = 'hidden';

  state.editId = entry ? entry.id : null;
  state.formType = entry ? entry.type : 'income';

  updateTypeButtons(state.formType);

  document.getElementById('form-sheet-title').textContent = entry ? '항목 수정' : '항목 추가';
  document.getElementById('f-name').value = entry?.name || '';
  document.getElementById('f-amount').value = entry?.amount || '';
  document.getElementById('f-repeat').value = entry?.repeat || '매월';
  document.getElementById('f-day').value = entry?.day || '';
  document.getElementById('f-endmonth').value = ymInput(entry?.endMonth);
  // 시작월: 새 항목은 이번 달, 고칠 때는 적어 둔 달 (예전 항목은 빈칸 = 처음부터)
  (document.getElementById('f-startmonth') as HTMLInputElement).value = ymInput(entry ? entry.startMonth : thisStartMonth());
  document.getElementById('f-date').value = entry?.date || '';
  document.getElementById('form-save-btn').textContent = entry ? '수정 완료' : '추가';

  // 카드 드롭다운 동적 생성
  const cards = (state.cards && state.cards.length > 0) ? state.cards : DEFAULT_CARDS;
  const cardSel = document.getElementById('f-card');
  if (cardSel) {
    cardSel.innerHTML = '<option value="">없음</option>' +
      cards.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${cardPayText(c)})</option>`).join('');
    cardSel.value = entry?.card || '';
  }

  updateCatOptions(state.formType, entry?.category);
  onRepeatChange();
}

export function hideForm() {
  document.getElementById('form-overlay').style.display = 'none';
  document.body.style.overflow = '';
  state.editId = null;
}

export function closeFormIfOutside(e) {
  if (e.target === document.getElementById('form-overlay')) {
    hideForm();
  }
}

export function setFormType(type) {
  state.formType = type;
  updateTypeButtons(type);
  updateCatOptions(type);
}

function updateTypeButtons(type) {
  document.getElementById('type-income-btn').className = `type-btn ${type === 'income' ? 'income-active' : 'inactive'}`;
  document.getElementById('type-expense-btn').className = `type-btn ${type === 'expense' ? 'expense-active' : 'inactive'}`;
}

function updateCatOptions(type, selected) {
  const cats = type === 'income' ? INCOME_CATS : EXPENSE_CATS;
  const first = selected || cats[0];
  // hidden input 값 초기화
  const hiddenInput = document.getElementById('f-category') as HTMLInputElement;
  if (hiddenInput) hiddenInput.value = first;

  const grid = document.getElementById('f-cat-grid');
  if (!grid) return;
  grid.innerHTML = cats.map(c => {
    const isSel = c === first;
    return `<button type="button" class="form-cat-chip${isSel ? ' selected' : ''}" data-cat="${c}">
      <span class="form-cat-ic">${subIcon(c, 16)}</span><span>${c}</span>
    </button>`;
  }).join('');

  grid.querySelectorAll('.form-cat-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      grid.querySelectorAll('.form-cat-chip').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      if (hiddenInput) hiddenInput.value = (btn as HTMLElement).dataset.cat || '';
    });
  });
}

export function onRepeatChange() {
  const rep = document.getElementById('f-repeat').value;

  document.getElementById('day-label').textContent = '기준일 (매월 며칠)';
  // 매월이 아니면 날짜 하나로 정한다 (1회성은 그날, 격주는 시작일, 매년은 해마다 같은 날)
  const dayRow = document.getElementById('day-row');
  if (dayRow) dayRow.style.display = rep === '매월' ? '' : 'none';
  const dateLabel = document.getElementById('date-label');
  if (dateLabel) dateLabel.textContent = rep === '격주' ? '시작일 (여기서부터 2주마다)' : rep === '매년' ? '날짜 (해마다 이 날에)' : '날짜';
  document.getElementById('date-wrap').style.display = rep !== '매월' ? 'block' : 'none';
  // 시작월은 매월 항목만 (격주, 매년, 1회성은 날짜가 곧 시작)
  const sw = document.getElementById('startmonth-wrap');
  if (sw) sw.style.display = rep === '매월' ? '' : 'none';
}

/** 'YYYYMM' → 입력칸에 보일 '2026-12' */
function ymInput(ym?: string | null): string {
  return ym && /^\d{6}$/.test(ym) ? `${ym.slice(0, 4)}-${ym.slice(4)}` : '';
}

/** 2027-03, 2027.3, 2027/3, 2027년 3월, 202703 → '202703'. 빈칸은 '', 틀리면 null */
function parseYmInput(raw: string): string | null {
  const t = raw.trim();
  if (!t) return '';
  const m = t.match(/^(\d{4})\s*[-./년]?\s*(\d{1,2})\s*월?$/);
  const mo = m ? Number(m[2]) : 0;
  if (!m || mo < 1 || mo > 12) return null;
  return `${m[1]}${String(mo).padStart(2, '0')}`;
}

export async function saveEntry() {
  const name = document.getElementById('f-name').value.trim();
  const amount = Number(document.getElementById('f-amount').value);

  if (!name || !amount) {
    toast('항목 이름과 금액을 적어 주세요');
    return;
  }
  if (!(amount > 0) || amount > 1_000_000_000) {
    toast('금액은 1원에서 10억 원 사이로 적어 주세요');
    return;
  }
  const dayIn = parseInt(document.getElementById('f-day').value, 10);
  if (document.getElementById('f-repeat').value === '매월' && dayIn && (dayIn < 1 || dayIn > 31)) {
    toast('날짜는 1일에서 31일 사이로 적어 주세요');
    return;
  }
  if (document.getElementById('f-repeat').value !== '매월' && !document.getElementById('f-date').value) {
    toast('날짜를 골라 주세요');
    return;
  }
  // 종료월, 시작월: 2027-03, 2027.3, 2027/3, 202703 모두 받아 YYYYMM으로 맞춘다
  const endParsed = parseYmInput(document.getElementById('f-endmonth').value);
  if (endParsed === null) {
    toast('종료월은 2027-03처럼 연도와 달로 적어 주세요');
    return;
  }
  const endMonth = endParsed || null;
  const prev = state.editId ? state.entries.find((e) => e.id === state.editId) : null;
  const now = new Date();
  const repeat = document.getElementById('f-repeat').value;
  // 매월 항목은 적은 시작월 (빈칸이면 처음부터). 그 밖에는 새 항목은 이번 달, 고칠 때는 그대로
  let startMonth: string | undefined = prev ? prev.startMonth : thisStartMonth(now);
  if (repeat === '매월') {
    const st = parseYmInput((document.getElementById('f-startmonth') as HTMLInputElement).value);
    if (st === null) {
      toast('시작월은 2026-12처럼 연도와 달로 적어 주세요');
      return;
    }
    startMonth = st || undefined;
  }
  if (startMonth && endMonth && endMonth < startMonth) {
    toast('종료월이 시작월보다 앞이에요');
    return;
  }

  const entry = {
    ...(prev || {}),
    // 시작월 앞 달에는 이 항목을 세지 않는다 (예전 달 통계에 끼지 않게)
    startMonth,
    id: state.editId || uid(),
    type: state.formType,
    name,
    amount,
    category: document.getElementById('f-category').value,
    repeat,
    day: dayIn || null,
    card: document.getElementById('f-card').value,
    endMonth,
    date: document.getElementById('f-date').value || null,
  };

  // 금액만 바뀐 오래된 매월 항목: 지난 달 기록은 그대로 두고 이번 달부터 바꿀지 묻는다
  if (!entry.startMonth) delete entry.startMonth;
  if (prev && (prev.startMonth || '') === (entry.startMonth || '') && canSplitFromThisMonth(prev, entry, ledgerFloorYm(state.ledgerData), now)) {
    const fromNow = await confirmDialog({
      title: '이번 달부터 바꿀까요?',
      body: `지난 달까지는 ${fmtShort(prev.amount)}으로 두고, 이번 달부터 ${fmtShort(amount)}으로 셀게요. 처음부터 바꾸려면 "전부 바꾸기"를 눌러 주세요.`,
      ok: '이번 달부터',
      cancel: '전부 바꾸기',
    });
    if (fromNow) {
      const [ended, fresh] = splitFromThisMonth(prev, entry, uid(), now);
      state.entries = state.entries.flatMap((e) => (e.id === prev.id ? [ended, fresh] : [e]));
      hideForm();
      save();
      renderModule.renderAll();
      showBadge('이번 달부터 바꿨어요');
      return;
    }
  }

  if (state.editId) {
    state.entries = state.entries.map((e) => (e.id === state.editId ? entry : e));
  } else {
    state.entries.push(entry);
  }

  hideForm();
  save();
  renderModule.renderAll();
  showBadge('저장했어요');
}

export function editEntry(id) {
  const entry = state.entries.find((x) => x.id === id);
  if (entry) showForm(entry);
}

export function deleteEntry(id) {
  const e = (state.entries || []).find((x) => x.id === id);
  _deleteWithUndo('entries', (x) => x.id === id, `${josa(e?.name || '항목', '을', '를')} 지웠어요`, () => renderModule.renderAll());
}

// ── 카드 데이터 ────────────────────────────────────────
export function updateCardData(ym, card, val) {
  if (!state.cardData[ym]) state.cardData[ym] = {};
  state.cardData[ym][card] = Number(val) || 0;
  // 사람이 직접 적은 값: 가계부 기록이 바뀌어도 덮어쓰지 않는다
  if (state.cardAuto) delete state.cardAuto[`${ym}|${card}`];

  save();
  renderModule.renderHome();

  if (document.getElementById('page-forecast')?.classList.contains('active')) {
    renderModule.renderForecast();
  }
}

// ── 가계부 ─────────────────────────────────────────────
let _ledgerDayDate   = null; // 현재 열려있는 날짜 시트의 날짜
let _ledgerItemDate  = null; // 항목 폼의 대상 날짜
let _ledgerItemOrigDate: string | null = null; // 고치기 시작할 때의 날짜 (날짜를 바꾸면 옮긴다)
let _ledgerItemId    = null; // 수정 중인 항목 id (null이면 신규)
let _ledgerItemType  = 'expense';
let _ledgerCatGroup  = Object.keys(LEDGER_CATEGORIES)[0];
let _ledgerCategory  = LEDGER_CATEGORIES[Object.keys(LEDGER_CATEGORIES)[0]][0];
let _ledgerItemTag   = null; // 소비 유형 태그
let _ledgerCardId: string | null = null; // 선택된 카드 ID
let _ledgerPeer: string | null = null; // 이체, 저축 때 돈이 간 내 자산
let _calcAmountStr   = '';   // 현재 입력 중인 피연산자 문자열
let _calcLeft        = 0;    // 누적 좌항 값
let _calcOp: string | null = null; // 대기 중인 연산자 (+, -, ×)


// 날짜 셀 클릭 → 날짜 시트 열기
export function openLedgerDaySheet(dateStr) {
  _ledgerDayDate = dateStr;
  renderModule.setSelectedLedgerDate(dateStr);
  renderModule.renderLedger();
  _renderDaySheet();
  openSheet('ledger-day-sheet');
}

/** 날짜 시트에서 앞뒤 날로 (달이 바뀌면 달력도 같이 옮긴다) */
export function stepLedgerDay(n: number) {
  if (!_ledgerDayDate) return;
  const d = keyDate(_ledgerDayDate);
  d.setDate(d.getDate() + n);
  const dk = dateKey(d);
  const diff = (d.getFullYear() - renderModule.currentLedgerYear) * 12 + d.getMonth() - renderModule.currentLedgerMonth;
  if (diff) renderModule.changeLedgerMonth(diff);
  _ledgerDayDate = dk;
  renderModule.setSelectedLedgerDate(dk);
  renderModule.renderLedger();
  _renderDaySheet();
}

/** 날짜 시트에서 카드 거르기를 푼다 */
export function showAllCardsInDay() {
  renderModule.setLedgerCard('');
  _renderDaySheet();
}

export function closeLedgerDaySheet() {
  _ledgerDayDate = null;
  renderModule.setSelectedLedgerDate(null);
  renderModule.renderLedger();
  closeSheet('ledger-day-sheet');
}

const _DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

function _fixedSecTitle(list: { type: string }[]) {
  const inc = list.some((e) => e.type === 'income'), exp = list.some((e) => e.type === 'expense');
  return inc && exp ? '고정 지출과 수입' : inc ? '고정 수입' : '고정 지출';
}

function _renderDaySheet() {
  const dateStr = _ledgerDayDate;
  if (!dateStr) return;

  const d = keyDate(dateStr);
  // 가계부에서 카드를 골랐으면 그 카드 것만
  const pick = document.getElementById('page-ledger')?.classList.contains('active') ? renderModule.ledgerCardPick() : '';
  const known = new Set((state.cards || []).map((c) => c.id));
  const items   = (state.ledgerData?.[dateStr] || []).filter((i) => onCard(i, pick, known));
  const fixedRows = fixedRowsForDate(state.entries, state.ledgerData, dateStr, ledgerFloorYm(state.ledgerData)).filter((r) => onCard({ cardId: entryCard(r.e) }, pick, known));
  const pickHtml = pick ? `<div class="lcard-day"><span>${escapeHtml(renderModule.cardPickName(pick))}만 보는 중</span><button type="button" data-lcard-all>전체 보기</button></div>` : '';
  // 실제 기록으로 이미 들어온 고정 항목은 보여 주기만 하고 합계에는 안 센다 (두 번 세지 않게)
  const fixed   = fixedRows.filter((r) => !r.settled).map((r) => r.e);
  const sumOf = (list: { type: string; amount: number; category?: string }[], t: string) => list.filter(i => i.type === t && !(t === 'expense' && NON_SPENDING.has(i.category || '')) && !(t === 'income' && i.category === '이체')).reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const expense = sumOf(items, 'expense') + sumOf(fixed, 'expense');
  const income  = sumOf(items, 'income') + sumOf(fixed, 'income');
  const net     = income - expense;
  const anything = items.length + fixedRows.length > 0;

  // 날짜 헤더
  const titleEl = document.getElementById('ledger-day-sheet-date');
  if (titleEl) titleEl.textContent = `${d.getMonth() + 1}월 ${d.getDate()}일`;
  const daynameEl = document.getElementById('ledger-day-sheet-dayname');
  if (daynameEl) daynameEl.textContent = `${d.getFullYear()}년 ${_DAY_NAMES[d.getDay()]}요일`;

  // 요약 칩
  const summary = document.getElementById('ledger-day-sheet-summary');
  if (summary) {
    const netColor = net >= 0 ? 'var(--green2)' : 'var(--red2)';
    summary.innerHTML = `
      <div class="bs-day-sum-chip">
        <span class="bs-day-sum-lbl">지출</span>
        <span class="bs-day-sum-val red">${expense > 0 ? fmtShort(expense) : '없음'}</span>
      </div>
      <div class="bs-day-sum-chip">
        <span class="bs-day-sum-lbl">수입</span>
        <span class="bs-day-sum-val green">${income > 0 ? fmtShort(income) : '없음'}</span>
      </div>
      <div class="bs-day-sum-chip">
        <span class="bs-day-sum-lbl">남는 돈</span>
        <span class="bs-day-sum-val" style="color:${netColor}">${anything ? fmtSigned(net) : '-'}</span>
      </div>`;
  }

  // 거래 목록
  const list = document.getElementById('ledger-day-items-list');
  if (!list) return;

  if (!anything) {
    list.innerHTML = `${pickHtml}
      <div class="bs-day-empty">
        <div class="bs-day-empty-icon">${icon('inbox', 30, 1.5)}</div>
        <div class="bs-day-empty-title">기록이 없어요</div>
        <div class="bs-day-empty-sub">아래 버튼으로 첫 항목을 추가해 보세요</div>
      </div>`;
    return;
  }

  const cardMap: Record<string, { name: string; color: string }> = {};
  (state.cards || []).forEach(c => { cardMap[c.id] = { name: c.name, color: c.color || 'var(--c-accent)' }; });

  // 고정 항목 (매월 자동): 누르면 고정 항목 고치기
  const fixedHtml = fixedRows.map(({ e, settled }) => {
    const sign = e.type === 'expense' ? '\u2212' : '+';
    const sNote = settled ? settledNote({ dk: settled.dk, name: settled.item.memo?.trim() || settled.item.category || '', amount: settled.amount }, e.type) : '';
    return `
      <div class="bs-tx-card bs-tx-fixed${settled ? ' bs-tx-settled' : ''}" data-fixed-id="${escapeHtml(e.id)}" role="button" tabindex="0" aria-label="고정 ${escapeHtml(e.name || e.category)} ${fmtFull(e.amount)} 고치기">
        ${catIcon(e.category, e.name, e.type)}
        <div class="bs-tx-body">
          <div class="bs-tx-name">${escapeHtml(e.name || e.category)}</div>
          <div class="bs-tx-meta"><span class="bs-tx-cat">${settled ? escapeHtml(sNote) : `${e.repeat === '격주' ? '2주마다' : e.repeat === '매년' ? '매년' : `매월 ${e.day}일`}, ${escapeHtml(e.category || '')}`}</span></div>
        </div>
        <div class="bs-tx-right"><span class="bs-tx-amount ${e.type === 'expense' ? 'red' : 'green'}">${sign}${fmtShort(e.amount)}</span></div>
      </div>`;
  }).join('');
  const sec = (title: string, total: string, body: string) =>
    `<div class="bs-day-sec"><div class="bs-day-sec-head"><span>${title}</span><span>${total}</span></div>${body}</div>`;
  const fixedTotal = (() => { const fe = sumOf(fixed, 'expense'), fi = sumOf(fixed, 'income'); return [fe ? `\u2212${fmtShort(fe)}` : '', fi ? `+${fmtShort(fi)}` : ''].filter(Boolean).join(', '); })();
  const ledTotal = (() => { const le = sumOf(items, 'expense'), li = sumOf(items, 'income'); return [le ? `\u2212${fmtShort(le)}` : '', li ? `+${fmtShort(li)}` : ''].filter(Boolean).join(', '); })();

  const itemsHtml = items.map((item, idx) => {
    const col  = LEDGER_CAT_COLORS[item.category] || 'var(--k5t)';
    const sign = item.type === 'expense' ? '\u2212' : '+';
    const amtCls = item.type === 'expense' ? 'red' : 'green';
    const cardInfo = item.cardId && cardMap[item.cardId];
    return `
      <div class="bs-tx-card" data-id="${item.id}" role="button" tabindex="0" aria-label="${escapeHtml(item.memo || item.category)} ${fmtFull(item.amount)} 고치기" style="animation-delay:${idx * 40}ms">
        ${catIcon(item.category, item.memo, item.type)}
        <div class="bs-tx-body">
          <div class="bs-tx-name">${escapeHtml(item.memo || item.category)}</div>
          <div class="bs-tx-meta">
            <span class="bs-tx-cat">${escapeHtml(item.category)}</span>
            ${cardInfo ? `<span class="bs-tx-card-chip" style="background:${cardInfo.color}1a;color:${cardInfo.color}">${icon('card', 12)} ${escapeHtml(cardInfo.name)}</span>` : ''}
            ${item.acct ? `<span class="acct-tag">${escapeHtml(item.acct === 'card' ? '카드 명세서' : (state.assets || []).find((x) => x.id === item.acct)?.name || '다른 통장')}</span>` : ''}
          </div>
        </div>
        <div class="bs-tx-right">
          <span class="bs-tx-amount ${amtCls}">${sign}${fmtShort(item.amount)}</span>
          <div class="bs-tx-actions">
            <button type="button" class="bs-tx-btn bs-tx-btn-del lday-del-btn" data-id="${item.id}" aria-label="${escapeHtml(item.memo || item.category)} 지우기">삭제</button>
          </div>
        </div>
      </div>`;
  }).join('');
  list.innerHTML = pickHtml +
    (fixedRows.length ? sec(_fixedSecTitle(fixedRows.map((r) => r.e)), fixedTotal || '기록으로 들어옴', fixedHtml) : '') +
    sec('가계부 기록', ledTotal || '없음', items.length ? itemsHtml + _prepaidNote(dateStr) : '<div class="bs-day-sec-empty">아래 버튼으로 추가해 보세요</div>');
}

/** 카드대금 줄 중 카드 쓸 때 이미 잔고에서 뺀 몫 안내 */
function _prepaidNote(dk: string): string {
  const v = cardPrepaidNow().get(dk) || 0;
  return v > 0 ? `<div class="bs-day-note">카드대금 중 ${fmtShort(v)}은 카드를 쓴 날 이미 잔고에서 뺐어요. 그만큼은 다시 빼지 않았어요.</div>` : '';
}

// 항목 추가/수정 폼 열기
export function openLedgerItemForm(dateStr, itemId) {
  _ledgerItemDate = dateStr || _ledgerDayDate || dateKey(today());
  _ledgerItemOrigDate = _ledgerItemDate;
  _ledgerItemId   = itemId || null;

  const existing = itemId
    ? (state.ledgerData?.[_ledgerItemDate] || []).find(i => i.id === itemId)
    : null;

  _ledgerItemType  = existing?.type     || 'expense';
  _ledgerCategory  = existing?.category || LEDGER_CATEGORIES[_ledgerCatGroup]?.[0] || '기타';
  if (existing) {
    for (const [grp, cats] of Object.entries(LEDGER_CATEGORIES)) {
      if (cats.includes(_ledgerCategory)) { _ledgerCatGroup = grp; break; }
    }
  } else {
    const recentCats = _getRecentCats();
    if (recentCats.length) {
      _ledgerCatGroup = _RECENT_GROUP;
      _ledgerCategory = recentCats[0];
    }
  }

  // 계산기 금액 초기화
  _calcAmountStr = existing?.amount ? String(existing.amount) : '';
  _calcLeft = 0;
  _calcOp = null;
  _updateCalcDisplay();

  const titleEl = document.getElementById('ledger-item-sheet-title');
  if (titleEl) {
    const d = keyDate(_ledgerItemDate);
    titleEl.textContent = `${d.getMonth() + 1}월 ${d.getDate()}일${existing ? ' 기록 고치기' : ''}`;
  }
  const delBtn = document.getElementById('btn-ledger-item-delete');
  if (delBtn) delBtn.hidden = !existing;
  const dateEl = document.getElementById('ledger-item-date') as HTMLInputElement | null;
  if (dateEl) dateEl.value = _ledgerItemDate;
  refreshLedgerDateText();
  const moreBtn = document.getElementById('btn-ledger-item-more');
  if (moreBtn) moreBtn.hidden = !!existing;
  const oneBtn = document.getElementById('btn-ledger-oneline');
  if (oneBtn) oneBtn.hidden = !!existing;

  const memoEl = document.getElementById('ledger-item-memo') as HTMLInputElement;
  if (memoEl) memoEl.value = existing?.memo || '';
  // 새 기록이면 메모를 보고 카테고리를 골라 준다 (직접 고르면 멈춤)
  _catTouched = !!existing;
  _historyCache = null;
  _setAutoCatHint('');

  _ledgerItemTag = existing?.tag || null;
  // 새 지출은 지난번에 쓴 결제수단으로 (지운 카드면 현금)
  // 가계부에서 카드를 골라 보고 있으면 그 카드로
  const onPage = document.getElementById('page-ledger')?.classList.contains('active') ? renderModule.ledgerCardPick() : '';
  _ledgerCardId = existing ? existing.cardId || null : onPage === '-' ? null : onPage && onPage !== '?' ? onPage : _lastPayCard();
  _ledgerPeer = existing?.peer || null;
  _renderTagButtons();
  _renderItemFormType();
  renderLedgerTemplates();
  _renderRepeats();
  openSheet('ledger-item-sheet');
}

/** 고치는 중인 기록을 지운다 (시트 위 '삭제') */
export function deleteCurrentLedgerItem() {
  const dk = _ledgerItemDate, id = _ledgerItemId;
  if (!dk || !id) return;
  closeLedgerItemForm();
  deleteLedgerItem(dk, id);
}

export function closeLedgerItemForm() {
  _calcAmountStr = '';
  _calcLeft = 0;
  _calcOp = null;
  _ledgerCardId = null;
  closeSheet('ledger-item-sheet');
}

export function setLedgerItemType(type) {
  _ledgerItemType = type;
  if (type === 'expense') {
    const cats = LEDGER_CATEGORIES[_ledgerCatGroup];
    _ledgerCategory = cats?.includes(_ledgerCategory) ? _ledgerCategory : cats?.[0] || '기타';
  } else {
    _ledgerCategory = LEDGER_INCOME_CATEGORIES.includes(_ledgerCategory) ? _ledgerCategory : LEDGER_INCOME_CATEGORIES[0];
  }
  _renderItemFormType();
  _renderRepeats();
  const memo = (document.getElementById('ledger-item-memo') as HTMLInputElement | null)?.value || '';
  if (memo) autoCategoryFromMemo(memo);
}

export function getCatIcon(cat: string): string {
  return subIcon(cat);
}

export function selectLedgerCatGroup(groupName) {
  _ledgerCatGroup = groupName;
  if (groupName === _RECENT_GROUP) {
    _ledgerCategory = _getRecentCats()[0] || '기타';
  } else {
    _ledgerCategory = LEDGER_CATEGORIES[groupName]?.[0] || '기타';
  }
  _renderCatChips();
  _renderCatGroupTabs();
}

// ── 메모로 카테고리 자동 추천 ──
let _catTouched = false;
let _historyCache: Map<string, string> | null = null;

function _setAutoCatHint(text: string) {
  const el = document.getElementById('bs-cat-auto');
  if (!el) return;
  el.textContent = text;
  el.hidden = !text;
}

/** 메모 입력에 맞춰 카테고리를 고른다 */
export function autoCategoryFromMemo(memo: string) {
  if (_catTouched || !memo.trim()) { if (!_catTouched) _setAutoCatHint(''); return; }
  if (!_historyCache) _historyCache = learnHistory(state.ledgerData || {});
  const c = classify(memo, _ledgerItemType, { rules: state.catRules || {}, history: _historyCache });
  if (c.source === 'default') { _setAutoCatHint(''); return; }
  if (c.category === _ledgerCategory) { _setAutoCatHint('자동'); return; }
  const valid = _ledgerItemType === 'income'
    ? (LEDGER_INCOME_CATEGORIES as readonly string[]).includes(c.category)
    : Object.values(LEDGER_CATEGORIES).some((cats) => cats.includes(c.category));
  if (!valid) return;
  _ledgerCategory = c.category;
  if (_ledgerItemType === 'expense') {
    for (const [grp, cats] of Object.entries(LEDGER_CATEGORIES)) if (cats.includes(c.category)) { _ledgerCatGroup = grp; break; }
  }
  _updateCatRow();
  _renderCatChips();
  _renderCatGroupTabs();
  _setAutoCatHint('자동');
}

export function selectLedgerCat(catName) {
  _catTouched = true;
  _setAutoCatHint('');
  _ledgerCategory = catName;
  _renderCatChips();
  _updateCatRow();
  // 고르면 바로 닫는다 (저장 버튼을 따로 누르지 않아도 되게)
  setTimeout(() => closeSheet('ledger-cat-sheet'), 120);
}

function _updateCalcDisplay() {
  const valEl  = document.getElementById('calc-display-value');
  const exprEl = document.getElementById('calc-expr-display');
  const wrap   = document.getElementById('calc-amount-display');
  if (!valEl) return;

  const num = parseInt(_calcAmountStr || '0', 10) || 0;
  valEl.textContent = num.toLocaleString('ko-KR');
  // 큰 금액은 한 줄에 들어오게 글씨를 줄인다 (theme.css 의 --len)
  (valEl as HTMLElement).style.setProperty('--len', String(valEl.textContent.length));
  const wordsEl = document.getElementById('calc-amount-words');
  if (wordsEl) {
    const shown = _calcOp !== null ? _calcApplyOp(_calcLeft, _calcOp, num) : num;
    wordsEl.textContent = shown >= 10000 ? krwWords(shown) : '';
  }

  // pop animation on value change
  valEl.classList.remove('updated');
  void (valEl as HTMLElement).offsetWidth;
  valEl.classList.add('updated');

  if (exprEl) {
    if (_calcOp !== null) {
      // 오른쪽 수를 넣는 동안 지금까지 합계를 같이 보여 준다 (3,000 + 2,500 = 5,500)
      exprEl.textContent = num
        ? `${_calcLeft.toLocaleString('ko-KR')} ${_calcOp} ${num.toLocaleString('ko-KR')} = ${_calcApplyOp(_calcLeft, _calcOp, num).toLocaleString('ko-KR')}`
        : `${_calcLeft.toLocaleString('ko-KR')} ${_calcOp}`;
      exprEl.style.display = '';
    } else {
      exprEl.textContent = '';
      exprEl.style.display = 'none';
    }
  }

  if (wrap) {
    wrap.className = `bs-amount-display ${_ledgerItemType === 'expense' ? 'expense' : 'income'}`;
  }
}

/** 한 건에 넣을 수 있는 가장 큰 금액 (10억 원) */
const CALC_MAX = 1_000_000_000;
function _calcApplyOp(left: number, op: string, right: number): number {
  // 넘친 값은 그대로 두고 저장할 때 막는다 (조용히 10억으로 깎이지 않게)
  return op === '+' ? left + right : op === '-' ? Math.max(0, left - right) : op === '×' ? left * right : right;
}

function _handleCalcKey(key: string) {
  if (key === 'save') {
    if (navigator.vibrate) navigator.vibrate([30, 20, 30]);
    saveLedgerItem();
    return;
  }

  // 연산자 키 처리
  if (key === '+' || key === '-' || key === '×') {
    if (navigator.vibrate) navigator.vibrate(8);
    const cur = parseInt(_calcAmountStr || '0', 10) || 0;
    if (_calcOp !== null) {
      _calcLeft = _calcApplyOp(_calcLeft, _calcOp, cur);
    } else {
      _calcLeft = cur;
    }
    _calcOp = key;
    _calcAmountStr = '';
    _updateCalcDisplay();
    return;
  }

  if (key === 'del') {
    if (navigator.vibrate) navigator.vibrate(15);
    if (_calcAmountStr) {
      _calcAmountStr = _calcAmountStr.slice(0, -1);
    } else if (_calcOp !== null) {
      // 연산자 취소 → 좌항 복원
      _calcAmountStr = String(_calcLeft);
      _calcLeft = 0;
      _calcOp = null;
    }
  } else if (key === 'clear' || key === 'C') {
    if (navigator.vibrate) navigator.vibrate(15);
    _calcAmountStr = '';
    _calcLeft = 0;
    _calcOp = null;
  } else if (key === ',000') {
    if (_calcAmountStr && _calcAmountStr !== '0' && _calcAmountStr.length < 8) {
      _calcAmountStr += '000';
      if (navigator.vibrate) navigator.vibrate(8);
    }
  } else if (key === '00') {
    if (_calcAmountStr && _calcAmountStr !== '0' && _calcAmountStr.length < 9) {
      _calcAmountStr += '00';
      if (navigator.vibrate) navigator.vibrate(8);
    }
  } else if (/^\d$/.test(key)) {
    if (_calcAmountStr === '0') _calcAmountStr = key;
    else if (_calcAmountStr.length < 10) _calcAmountStr += key;
    if (navigator.vibrate) navigator.vibrate(8);
  }
  _updateCalcDisplay();
}

// 계산기 키패드 이벤트 위임 설정 (한 번만)
let _calcKeypadReady = false;
function _setupCalcKeypad() {
  if (_calcKeypadReady) return;
  _calcKeypadReady = true;
  const sheet = document.getElementById('ledger-item-sheet');
  sheet?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-key]') as HTMLElement;
    if (!btn) return;
    const key = btn.dataset.key;
    if (key) _handleCalcKey(key);
  });
  sheet?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-quick]') as HTMLElement;
    if (!btn) return;
    const add = parseInt(btn.dataset.quick || '0', 10);
    if (!add) return;
    const cur = parseInt(_calcAmountStr || '0', 10) || 0;
    _calcAmountStr = String(Math.min(CALC_MAX, cur + add));
    if (navigator.vibrate) navigator.vibrate(8);
    _updateCalcDisplay();
  });
}

function _updateCatRow() {
  const iconEl  = document.getElementById('bs-cat-icon');
  const labelEl = document.getElementById('bs-cat-label');
  if (iconEl)  iconEl.innerHTML  = subIcon(_ledgerCategory, 18);
  if (labelEl) labelEl.textContent = _ledgerCategory;
  _renderQuickCats();
  _updatePeerRow();
}

/** 자주 쓰는 분류 칩: 최근 고른 것부터, 모자라면 많이 쓰는 기본 분류로 채운다 */
const _QUICK_DEFAULT = ['식료품', '외식', '카페', '대중교통', '쇼핑', '생활용품'];
function _quickCats(): string[] {
  const valid = (c: string) => _ledgerItemType === 'income'
    ? (LEDGER_INCOME_CATEGORIES as readonly string[]).includes(c)
    : Object.values(LEDGER_CATEGORIES).some((cats) => cats.includes(c));
  const base = _ledgerItemType === 'income'
    ? [...LEDGER_INCOME_CATEGORIES]
    : [..._getRecentCats(), ..._QUICK_DEFAULT];
  const out: string[] = [];
  for (const c of [_ledgerCategory, ...base]) if (c && valid(c) && !out.includes(c)) out.push(c);
  return out.slice(0, 6);
}
function _renderQuickCats() {
  const el = document.getElementById('bs-quick-cats');
  if (!el) return;
  el.innerHTML = _quickCats().map((c) => `<button type="button" class="bs-qcat${c === _ledgerCategory ? ' on' : ''}" data-qcat="${escapeHtml(c)}" aria-pressed="${c === _ledgerCategory}">${subIcon(c, 16)}<span>${escapeHtml(c)}</span></button>`).join('')
    + `<button type="button" class="bs-qcat bs-qcat-all" data-qcat-all>전체</button>`;
  el.scrollLeft = 0; // 고른 분류는 맨 앞에 오므로, 옆으로 밀어 둔 줄을 처음으로 되돌려 보이게 한다
}
const _LAST_CARD_KEY = 'jl-last-pay-card';
function _lastPayCard(): string | null {
  try {
    const id = localStorage.getItem(_LAST_CARD_KEY);
    return id && (state.cards?.length ? state.cards : DEFAULT_CARDS).some((c) => c.id === id) ? id : null;
  } catch { return null; }
}
/** 자주 적은 것: 새 지출일 때 최근 45일에서 두 번 넘게 똑같이 적은 것 */
let _repeats: FreqItem[] = [];
function _renderRepeats() {
  const el = document.getElementById('bs-repeats');
  if (!el) return;
  _repeats = !_ledgerItemId && _ledgerItemType === 'expense'
    ? frequentEntries(state.ledgerData || {}, dateKey(today()))
    : [];
  el.hidden = !_repeats.length;
  el.innerHTML = _repeats.length
    ? `<span class="bs-rep-h">자주 적은 것</span>` + _repeats.map((f, i) => `<button type="button" class="bs-rep" data-rep="${i}">${subIcon(f.category, 16)}<span>${escapeHtml(f.memo || f.category)}</span><b>${fmtShort(f.amount)}</b></button>`).join('')
    : '';
  el.scrollLeft = 0;
}
/** 자주 적은 것 하나를 눌러 분류, 내용, 금액, 카드를 채운다 (저장은 직접) */
export function applyRepeat(i: number) {
  const f = _repeats[i];
  if (!f) return;
  _ledgerItemType = 'expense';
  _ledgerCategory = f.category;
  for (const [grp, cats] of Object.entries(LEDGER_CATEGORIES)) {
    if (cats.includes(f.category)) { _ledgerCatGroup = grp; break; }
  }
  _catTouched = true;
  _setAutoCatHint('');
  const memoEl = document.getElementById('ledger-item-memo') as HTMLInputElement | null;
  if (memoEl) memoEl.value = f.memo;
  _calcAmountStr = String(f.amount);
  _calcLeft = 0;
  _calcOp = null;
  _ledgerCardId = f.cardId && (state.cards?.length ? state.cards : DEFAULT_CARDS).some((c) => c.id === f.cardId) ? f.cardId : null;
  _renderItemFormType();
  _updateCalcDisplay();
  document.querySelectorAll('#bs-repeats .bs-rep').forEach((b, j) => b.classList.toggle('on', j === i));
  if (navigator.vibrate) navigator.vibrate(8);
}
/** 칩에서 분류를 바로 고른다 */
export function pickQuickCat(cat: string) {
  _catTouched = true;
  _setAutoCatHint('');
  _ledgerCategory = cat;
  _updateCatRow();
}
/** 날짜 칸을 바꾸면 그 날짜에 저장한다 */
export function setLedgerItemDate(dk: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dk)) _ledgerItemDate = dk;
  refreshLedgerDateText();
}
/** 날짜 칸 글자: 오늘, 어제, 12월 3일 (수), 다른 해면 2025. 12. 3. */
export function refreshLedgerDateText() {
  const el = document.getElementById('bs-date-text');
  const input = document.getElementById('ledger-item-date') as HTMLInputElement | null;
  if (el && input) el.textContent = ledgerDateText(input.value);
}

/** 이체, 저축이면 '받는 통장'(수입 이체면 '꺼낸 통장')을 고르게 한다 */
function _peerApplies(): boolean {
  return _ledgerItemType === 'expense' ? (_ledgerCategory === '이체' || _ledgerCategory === '저축, 투자') : _ledgerCategory === '이체';
}
function _updatePeerRow() {
  const row = document.getElementById('bs-peer-row') as HTMLElement | null;
  const sel = document.getElementById('ledger-item-peer') as HTMLSelectElement | null;
  if (!row || !sel) return;
  const list = peerAssets(state.assets);
  const on = _peerApplies() && list.length > 0;
  row.hidden = !on;
  if (!on) return;
  const lab = document.getElementById('bs-peer-label');
  const word = _ledgerItemType === 'expense' ? '받는 통장' : '꺼낸 통장';
  if (lab) lab.textContent = word;
  sel.setAttribute('aria-label', word);
  if (_ledgerPeer && !list.some((a) => a.id === _ledgerPeer)) _ledgerPeer = null;
  sel.innerHTML = `<option value="">고르지 않음</option>` + list.map((a) => `<option value="${escapeHtml(a.id)}"${a.id === _ledgerPeer ? ' selected' : ''}>${escapeHtml(a.name)}</option>`).join('');
}
export function setLedgerPeer(id: string) { _ledgerPeer = id || null; }

function _updatePaymentRow() {
  const rowEl   = document.getElementById('btn-open-payment-sheet') as HTMLElement | null;
  const labelEl = document.getElementById('bs-payment-label');
  if (!labelEl) return;
  // 카드를 아직 안 넣었어도 지출이면 보여 준다 (여기서 바로 카드를 넣을 수 있게)
  if (_ledgerItemType !== 'expense') {
    if (rowEl) rowEl.style.display = 'none';
    return;
  }
  if (rowEl) rowEl.style.display = '';
  if (!_ledgerCardId) {
    labelEl.textContent = '현금';
  } else {
    const card = (state.cards || []).find(c => c.id === _ledgerCardId);
    labelEl.textContent = card ? card.name : '현금';
  }
}

export function openCatSheet() {
  const titleEl = document.getElementById('bs-cat-sheet-title');
  if (titleEl) titleEl.textContent = _ledgerItemType === 'income' ? '수입 카테고리 선택' : '지출 카테고리 선택';
  _renderCatGroupTabs();
  _renderCatChips();
  openSheet('ledger-cat-sheet');
}

export function closeCatSheet() {
  closeSheet('ledger-cat-sheet');
}

export function openPaymentSheet() {
  _renderPaymentSheet();
  openSheet('ledger-payment-sheet');
}

export function closePaymentSheet() {
  closeSheet('ledger-payment-sheet');
}

function _renderPaymentSheet() {
  const el = document.getElementById('ledger-payment-list');
  if (!el) return;
  const cards = state.cards || [];
  const debitCards  = cards.filter(c => c.type !== 'credit');
  const creditCards = cards.filter(c => c.type === 'credit');

  const opt = (id: string, emoji: string, name: string, sel: boolean, color?: string) => `
    <button class="pay-option${sel ? ' pay-selected' : ''}" data-pay-id="${escapeHtml(id)}">
      ${color
        ? `<span class="pay-option-dot" style="background:${color}"></span>`
        : `<span class="pay-option-emoji">${emoji}</span>`}
      <span class="pay-option-name">${name}${perfHint(id)}</span>
      ${sel ? `<span class="pay-option-check">${icon('check', 14, 2.4)}</span>` : ''}
    </button>`;

  // 실적 조건을 적은 카드는 이번 달 남은 실적을 같이 보여 준다
  const perfHint = (id: string) => {
    const c = id ? cards.find((x) => x.id === id) : null;
    const p = c ? cardPerf(c, state.entries, state.ledgerData, today()) : null;
    const m = c ? cardLimitNow(c, cards, state.entries, state.ledgerData, today()) : null;
    const lim = m ? `<small class="pay-perf lim-${m.state}">${m.state === 'over' ? `한도 ${fmtShort(-m.left)} 넘음` : `한도까지 ${fmtShort(m.left)}`}</small>` : c?.use ? `<small class="pay-perf">${escapeHtml(c.use)}</small>` : '';
    if (!p) return lim;
    return `${lim}<small class="pay-perf${p.done ? ' done' : ''}">${p.done ? '실적 채움' : `실적까지 ${fmtShort(p.left)}`}</small>`;
  };
  let html = opt('', icon('cash', 18), '현금, 계좌이체', !_ledgerCardId);
  if (debitCards.length > 0) {
    html += `<div class="pay-section-label">체크카드</div>`;
    html += debitCards.map(c => opt(c.id, '', escapeHtml(c.name), _ledgerCardId === c.id, c.color || 'var(--c-accent)')).join('');
  }
  if (creditCards.length > 0) {
    html += `<div class="pay-section-label">신용카드</div>`;
    html += creditCards.map(c => opt(c.id, '', escapeHtml(c.name), _ledgerCardId === c.id, c.color || 'var(--c-accent)')).join('');
  }
  // 카드를 여기서 바로 넣는다 (저장하면 그 카드가 골라진다)
  html += `<button class="pay-option pay-add" data-pay-add>
      <span class="pay-option-emoji">${icon('plus', 18)}</span>
      <span class="pay-option-name">${cards.length ? '카드 추가' : '내 카드 넣기'}<small class="pay-perf">${cards.length ? '체크카드, 신용카드' : '카드로 쓴 돈을 카드별로 모아 봐요'}</small></span>
    </button>`;
  if (creditCards.length > 0) html += `<p class="pay-hint">신용카드로 쓴 건 쓴 날 지출로 세고, 결제일에 나가는 카드값은 지출로 또 세지 않아요.</p>`;
  el.innerHTML = html;
}

/** 결제 수단 고르다가 카드 넣기: 카드 폼을 열고, 저장하면 그 카드를 고른다 */
let _pickNewCard = false;
export function addCardFromPayment() {
  // 결제 수단 시트의 기록을 다 되감은 뒤에 카드 시트를 연다 (바로 열면 뒤로가기 처리에 같이 닫힌다)
  closeSheet('ledger-payment-sheet', () => { openCardForm(null); _pickNewCard = true; });
}

export function selectPaymentMethod(cardId: string) {
  _ledgerCardId = cardId || null;
  _renderCardPicker();
  _updatePaymentRow();
  closePaymentSheet();
}

function _syncCardDataFromLedger(ym: string, cardId: string) {
  // 직접 적은 카드값은 덮어쓰지 않는다 (state.syncCardAuto)
  syncCardAuto(state, ym, cardId);
}

function _renderItemFormType() {
  const expBtn = document.getElementById('ledger-type-expense');
  const incBtn = document.getElementById('ledger-type-income');
  expBtn?.classList.toggle('on', _ledgerItemType === 'expense');
  expBtn?.setAttribute('aria-pressed', String(_ledgerItemType === 'expense'));
  incBtn?.classList.toggle('on', _ledgerItemType === 'income');
  incBtn?.setAttribute('aria-pressed', String(_ledgerItemType === 'income'));

  _updateCalcDisplay();
  _updateCatRow();
  _updatePaymentRow();
  _updatePeerRow();
  _renderCardPicker();
  _setupCalcKeypad();
}

function _renderCardPicker() {
  const row = document.getElementById('ledger-card-picker-row');
  const chips = document.getElementById('ledger-card-chips');
  if (!row || !chips) return;

  const cards = state.cards || [];
  // 수입이면 숨김
  if (_ledgerItemType !== 'expense' || cards.length === 0) {
    row.style.display = 'none';
    return;
  }
  row.style.display = '';

  const cashItem = `<button class="ledger-card-chip ${!_ledgerCardId ? 'active' : ''}" data-card-id="">현금</button>`;
  const cardItems = cards.map(c => {
    const sel = _ledgerCardId === c.id;
    const dot = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${c.color || 'var(--c-accent)'};margin-right:4px;vertical-align:middle;flex-shrink:0"></span>`;
    return `<button class="ledger-card-chip ${sel ? 'active' : ''}" data-card-id="${escapeHtml(c.id)}">${dot}${escapeHtml(c.name)}</button>`;
  }).join('');

  chips.innerHTML = cashItem + cardItems;
}

export function selectLedgerCard(cardId: string) {
  _ledgerCardId = cardId || null;
  _renderCardPicker();
}

const _RECENT_CATS_KEY = 'recentCats';
const _RECENT_CATS_MAX = 8;

function _getRecentCats(): string[] {
  try {
    const raw = localStorage.getItem(_RECENT_CATS_KEY) || '[]';
    const list = migrateCategoryList(JSON.parse(raw));
    if (raw !== JSON.stringify(list) && raw.includes('\u00B7')) localStorage.setItem(_RECENT_CATS_KEY, JSON.stringify(list));
    return list;
  } catch { return []; }
}
function _pushRecentCat(cat: string) {
  const arr = _getRecentCats().filter(c => c !== cat);
  arr.unshift(cat);
  localStorage.setItem(_RECENT_CATS_KEY, JSON.stringify(arr.slice(0, _RECENT_CATS_MAX)));
}

const _RECENT_GROUP = '최근';


function _renderCatGroupTabs() {
  const el = document.getElementById('ledger-cat-groups');
  if (!el) return;
  if (_ledgerItemType === 'income') { el.style.display = 'none'; return; }
  el.style.display = '';
  const recentCats = _getRecentCats();
  const groups = recentCats.length
    ? [_RECENT_GROUP, ...Object.keys(LEDGER_CATEGORIES)]
    : Object.keys(LEDGER_CATEGORIES);
  el.innerHTML = groups.map(grp => {
    const shortLabel = grp === _RECENT_GROUP ? '최근' : grp.split('/')[0];
    return `<button class="bs-cat-group-tab${grp === _ledgerCatGroup ? ' active' : ''}" data-group="${escapeHtml(grp)}">
      <span class="bs-cat-group-emoji">${groupIcon(grp, 18)}</span>
      <span class="bs-cat-group-label">${escapeHtml(shortLabel)}</span>
    </button>`;
  }).join('');
  requestAnimationFrame(() => {
    const active = el.querySelector('.bs-cat-group-tab.active') as HTMLElement | null;
    if (active) active.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  });
}

function _renderCatChips() {
  const el = document.getElementById('ledger-cat-chips');
  if (!el) return;

  let cats: string[];
  if (_ledgerItemType === 'income') {
    cats = [...LEDGER_INCOME_CATEGORIES];
  } else if (_ledgerCatGroup === _RECENT_GROUP) {
    cats = _getRecentCats();
    if (!cats.length) cats = (Object.values(LEDGER_CATEGORIES) as string[][]).flat().slice(0, 8);
  } else {
    cats = [...(LEDGER_CATEGORIES[_ledgerCatGroup] || [])];
  }

  el.className = 'bs-cat-grid-3';
  el.innerHTML = cats.map(cat => {
    const col = LEDGER_CAT_COLORS[cat] || 'var(--k5t)';
    const sel  = cat === _ledgerCategory;
    return `<button class="bs-cat-card${sel ? ' bs-cat-selected' : ''}" data-cat="${escapeHtml(cat)}" style="--cat-col:${col}">
      <span class="bs-cat-card-icon">${subIcon(cat, 22)}</span>
      <span class="bs-cat-card-name">${escapeHtml(cat)}</span>
      ${sel ? `<span class="bs-cat-check">${icon('check', 12, 2.4)}</span>` : ''}
    </button>`;
  }).join('');
}

export function selectLedgerTag(tag) {
  _ledgerItemTag = _ledgerItemTag === tag ? null : tag;
  _renderTagButtons();
}

function _renderTagButtons() {
  const row = document.getElementById('ledger-tag-row');
  if (!row) return;
  row.querySelectorAll('.ledger-tag-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tag === _ledgerItemTag);
  });
}

export function saveLedgerItem(opts: { keepOpen?: boolean } = {}) {
  // 연산자가 있으면 최종 계산
  const rightVal = parseInt(_calcAmountStr || '0', 10) || 0;
  const amt = _calcOp !== null
    ? _calcApplyOp(_calcLeft, _calcOp, rightVal)
    : (rightVal || Number((document.getElementById('ledger-item-amount') as HTMLInputElement)?.value) || 0);
  const memo = (document.getElementById('ledger-item-memo') as HTMLInputElement)?.value.trim() || '';
  // 메모 자동 분류는 입력 뒤 잠깐 기다렸다 도는데, 바로 저장해도 놓치지 않게 여기서 한 번 더
  if (memo && !_ledgerItemId) autoCategoryFromMemo(memo);

  if (amt > CALC_MAX) { toast('한 번에 10억 원까지 넣을 수 있어요'); return; }
  if (!amt) {
    const disp = document.getElementById('calc-amount-display');
    if (disp) { disp.style.animation = 'none'; disp.offsetHeight; disp.style.animation = 'shake 0.3s ease'; }
    toast('금액을 먼저 넣어 주세요');
    return;
  }
  if (!_ledgerItemDate) return;

  if (!state.ledgerData) state.ledgerData = {};
  if (!state.ledgerData[_ledgerItemDate]) state.ledgerData[_ledgerItemDate] = [];

  // Capture old cardId before editing (for card sync)
  const fromDate   = _ledgerItemOrigDate || _ledgerItemDate;
  const oldItem    = _ledgerItemId
    ? (state.ledgerData[fromDate] || []).find(i => i.id === _ledgerItemId)
    : null;
  const oldCardId  = oldItem?.cardId;
  // 고치면서 날짜를 바꿨으면 원래 날짜에서 빼서 새 날짜로 옮긴다
  let moved = false;
  if (_ledgerItemId && oldItem && fromDate !== _ledgerItemDate) {
    state.ledgerData[fromDate] = (state.ledgerData[fromDate] || []).filter(i => i.id !== _ledgerItemId);
    if (!state.ledgerData[fromDate].length) delete state.ledgerData[fromDate];
    moved = true;
  }

  // 고칠 때는 불러오기 묶음(imp), 다른 통장(acct) 같은 원래 정보를 지키고, 이 화면에서 고르는 것만 새로 쓴다
  const kept: Partial<LedgerItem> = oldItem ? { ...oldItem } : {};
  delete kept.tag; delete kept.cardId; delete kept.peer;
  const item: LedgerItem = {
    ...kept,
    id:       _ledgerItemId || uid(),
    type:     _ledgerItemType,
    category: _ledgerCategory,
    amount:   amt,
    memo,
    ..._ledgerItemTag ? { tag: _ledgerItemTag } : {},
    // 명세서로 불러온 환불(수입)은 어느 카드인지 그대로 지킨다
    ...(_ledgerItemType === 'expense' ? _ledgerCardId : kept.acct === 'card' ? oldCardId : null) ? { cardId: (_ledgerItemType === 'expense' ? _ledgerCardId : oldCardId) as string } : {},
    ...(_peerApplies() && _ledgerPeer && !kept.acct) ? { peer: _ledgerPeer } : {},
  };

  if (_ledgerItemId && !moved) {
    state.ledgerData[_ledgerItemDate] = state.ledgerData[_ledgerItemDate].map(i =>
      i.id === _ledgerItemId ? item : i
    );
  } else {
    state.ledgerData[_ledgerItemDate].push(item);
  }

  if (item.type === 'expense') {
    _pushRecentCat(item.category);
    try { localStorage.setItem(_LAST_CARD_KEY, item.cardId || ''); } catch { /* 저장 불가 */ }
  }
  // 직접 고른 분류는 다음 자동 분류와 내역 불러오기에 쓴다
  const mKey = merchantKey(memo);
  if (_catTouched && mKey.length >= 2) {
    if (!state.catRules) state.catRules = {};
    state.catRules[`${item.type}:${mKey}`] = item.category;
    const keys = Object.keys(state.catRules);
    if (keys.length > 600) delete state.catRules[keys[0]];
  }

  // Auto-sync card spending totals
  const ym = _ledgerItemDate.slice(0, 7).replace('-', '');
  if (item.type === 'expense' && item.cardId) _syncCardDataFromLedger(ym, item.cardId);
  if (oldCardId && oldCardId !== item.cardId) _syncCardDataFromLedger(ym, oldCardId);
  if (moved && oldCardId) _syncCardDataFromLedger(fromDate.slice(0, 7).replace('-', ''), oldCardId);

  syncLedgerToBalance();
  save();
  const isNew = !_ledgerItemId;
  const savedDate = _ledgerItemDate;

  if (opts.keepOpen && !_ledgerItemId) {
    // 계속 입력: 날짜, 지출/수입, 결제 수단은 그대로 두고 금액과 내용만 비운다
    _calcAmountStr = ''; _calcLeft = 0; _calcOp = null;
    const memoEl = document.getElementById('ledger-item-memo') as HTMLInputElement | null;
    if (memoEl) memoEl.value = '';
    _catTouched = false;
    _setAutoCatHint('');
    _updateCalcDisplay();
    _updateCatRow();
  } else {
    closeLedgerItemForm();
  }
  // 날짜 시트 갱신
  if (_ledgerDayDate && (_ledgerDayDate === _ledgerItemDate || _ledgerDayDate === fromDate)) _renderDaySheet();
  renderModule.renderLedger();
  renderModule.renderHome();
  if (document.getElementById('page-report')?.classList.contains('active')) renderModule.renderReport?.();
  // 무엇을 얼마 적었는지 말하고, 새로 적은 것은 바로 되돌릴 수 있게 (한 줄 기록과 같은 모양)
  const label = item.memo || item.category;
  const what = `${label.length > 20 ? `${label.slice(0, 20)}…` : label} ${fmtShort(item.amount)}`;
  if (isNew) {
    showUndo(`${what} 적었어요${_limitNote(item, savedDate)}`, () => {
      const list = (state.ledgerData?.[savedDate] || []).filter((i) => i.id !== item.id);
      if (list.length) state.ledgerData[savedDate] = list;
      else delete state.ledgerData[savedDate];
      _afterLedgerChange(savedDate, item);
    });
  } else if (oldItem) {
    const before = { ...oldItem };
    showUndo(`${what}으로 고쳤어요`, () => {
      // 새 자리에서 빼고 원래 날짜에 원래 값으로 되돌린다
      const now = (state.ledgerData?.[savedDate] || []).filter((i) => i.id !== item.id);
      if (now.length) state.ledgerData[savedDate] = now; else delete state.ledgerData[savedDate];
      (state.ledgerData[fromDate] ||= []).push(before);
      if (item.cardId && item.cardId !== before.cardId) _syncCardDataFromLedger(savedDate.slice(0, 7).replace('-', ''), item.cardId);
      _afterLedgerChange(fromDate, before);
    });
    if (before.category !== item.category) void _offerSameMerchant(item, mKey);
  } else toast(`${what}으로 고쳤어요`);
}

/** 이번 달 카드 한도가 얼마 안 남았으면 저장 알림에 덧붙인다 */
function _limitNote(item: LedgerItem, dk: string): string {
  const c = item.type === 'expense' && item.cardId ? (state.cards || []).find((x) => x.id === item.cardId) : null;
  if (!c || dk.slice(0, 7) !== dateKey(today()).slice(0, 7)) return '';
  const m = cardLimitNow(c, state.cards, state.entries, state.ledgerData, today());
  return !m || (m.state !== 'near' && m.state !== 'over') ? '' : m.state === 'over' ? `. ${c.name} ${limitText(m, fmtShort)}` : `. ${c.name} 한도까지 ${fmtShort(m.left)} 남았어요`;
}

/** 어느 카드인지 모르던 명세서 묶음을 카드에 붙인다 */
export function attachStatement(imp: string, cardId: string) {
  const c = (state.cards || []).find((x) => x.id === cardId);
  const done = c ? attachBatch(state.ledgerData || {}, imp, cardId, state.cards) : [];
  if (!c || !done.length) return;
  save();
  renderModule.setLedgerCard(cardId);
  showUndo(`${done.length}건을 ${c.name}에 붙였어요`, () => {
    for (const { it, before } of done) it.cardId = before;
    save();
    renderModule.setLedgerCard('?');
  });
}

/** 분류를 고친 기록과 같은 가게의 다른 기록도 한 번에 바꿀지 묻는다 (불러온 내역을 하나씩 고치지 않게) */
async function _offerSameMerchant(item: LedgerItem, mKey: string) {
  if (mKey.length < 2) return;
  const others: { dk: string; it: LedgerItem }[] = [];
  for (const [dk, list] of Object.entries(state.ledgerData || {})) {
    for (const it of list || []) {
      if (it.id === item.id || it.type !== item.type || it.category === item.category) continue;
      if (merchantKey(it.memo || '') === mKey) others.push({ dk, it });
    }
  }
  if (!others.length) return;
  const label = (item.memo || '').length > 16 ? `${(item.memo || '').slice(0, 16)}…` : item.memo;
  const ok = await confirmDialog({
    title: `같은 '${label}' 기록 ${others.length}건도 바꿀까요?`,
    body: `모두 '${item.category}'${josa(item.category, '으로', '로').slice(item.category.length)} 바꿔요. 앞으로 불러오는 내역도 이렇게 나눠요.`,
    ok: '모두 바꾸기',
    cancel: '이것만',
  });
  if (!ok) return;
  const before = others.map((o) => ({ it: o.it, category: o.it.category }));
  for (const o of others) o.it.category = item.category;
  const done = () => { syncLedgerToBalance(); save(); renderModule.renderAll(); };
  done();
  showUndo(`${others.length}건을 '${item.category}'${josa(item.category, '으로', '로').slice(item.category.length)} 바꿨어요`, () => {
    for (const b of before) b.it.category = b.category;
    done();
  });
}

function _afterLedgerChange(dateStr, item) {
  // 카드 결제면 카드 사용액도 다시 맞춘다
  if (item?.type === 'expense' && item?.cardId) {
    _syncCardDataFromLedger(dateStr.slice(0, 7).replace('-', ''), item.cardId);
  }
  syncLedgerToBalance();
  save();
  _renderDaySheet();
  renderModule.renderLedger();
  renderModule.renderHome();
  if (document.getElementById('page-report')?.classList.contains('active')) renderModule.renderReport?.();
}

export interface LedgerAdd {
  date: string;
  type: 'expense' | 'income';
  category: string;
  amount: number;
  memo: string;
  cardId?: string | null;
}

/**
 * 한 줄 기록, 공유한 결제 알림: 여러 항목을 한 번에 넣는다.
 * 직접 기록할 때와 같이 카드 사용액, 잔고를 맞추고 저장, 다시 그린다. 되돌리기 함수를 돌려준다.
 */
export function addLedgerItems(rows: LedgerAdd[]): () => void {
  if (!state.ledgerData) state.ledgerData = {};
  const added: { date: string; id: string; cardId: string | null }[] = [];
  for (const r of rows) {
    if (!r.date || !(r.amount > 0)) continue;
    const cardId = r.type === 'expense' && r.cardId ? r.cardId : null;
    const item = { id: uid(), type: r.type, category: r.category, amount: Math.round(r.amount), memo: (r.memo || '').slice(0, 40), tag: null, ...(cardId ? { cardId } : {}) };
    (state.ledgerData[r.date] ||= []).push(item);
    added.push({ date: r.date, id: item.id, cardId });
    if (item.type === 'expense') _pushRecentCat(item.category);
  }
  const refresh = () => {
    const synced = new Set<string>();
    for (const a of added) {
      const ym = a.date.slice(0, 7).replace('-', '');
      if (a.cardId && !synced.has(ym + a.cardId)) { synced.add(ym + a.cardId); _syncCardDataFromLedger(ym, a.cardId); }
    }
    syncLedgerToBalance();
    save();
    renderModule.renderAll();
  };
  if (added.length) refresh();
  return () => {
    if (!added.length) return;
    for (const a of added) {
      const list = state.ledgerData?.[a.date];
      if (!list) continue;
      const left = list.filter((i) => i.id !== a.id);
      if (left.length) state.ledgerData[a.date] = left; else delete state.ledgerData[a.date];
    }
    refresh();
  };
}

/** 가계부 항목 지우기: 확인 창 없이 바로 지우고 6초 동안 되돌릴 수 있다 */
export function deleteLedgerItem(dateStr, itemId) {
  if (!state.ledgerData?.[dateStr]) return;
  const r = removeWhere(state.ledgerData[dateStr], (i) => i.id === itemId);
  if (!r.removed.length) return;
  const deleted = r.removed[0].item;
  if (r.list.length) state.ledgerData[dateStr] = r.list;
  else delete state.ledgerData[dateStr];
  _afterLedgerChange(dateStr, deleted);
  const label = deleted.memo || deleted.category || '항목';
  showUndo(`${label} ${fmtShort(deleted.amount)} 기록을 지웠어요`, () => {
    if (!state.ledgerData) state.ledgerData = {};
    state.ledgerData[dateStr] = restoreRemoved(state.ledgerData[dateStr] || [], r.removed, _sameId);
    _afterLedgerChange(dateStr, deleted);
  });
}

/**
 * 가계부 한꺼번에 지우기 (money/ledgerClear.ts가 고른 결과를 적용한다).
 * keepBalance면 지금 잔고는 그대로 두고 기록만 지운다. 실행 취소로 잔고까지 되돌린다.
 */
export function applyLedgerClear(next: Record<string, LedgerItem[]>, removed: { date: string; item: LedgerItem }[], keepBalance: boolean, text: string) {
  const prev = { ledger: state.ledgerData, applied: { ...(state.appliedCheckData || {}) }, balance: state.balance };
  const cards = new Set<string>();
  for (const r of removed) if (r.item.type === 'expense' && r.item.cardId) cards.add(`${r.date.slice(0, 7).replace('-', '')}|${r.item.cardId}`);
  const resyncCards = () => { for (const k of cards) { const [ym, id] = k.split('|'); _syncCardDataFromLedger(ym, id); } };
  const after = () => {
    resyncCards();
    save();
    _renderDaySheet();
    renderModule.renderAll();
  };
  state.ledgerData = next;
  syncLedgerToBalance();
  if (keepBalance) state.balance = prev.balance;
  after();
  showUndo(text, () => {
    state.ledgerData = prev.ledger;
    state.appliedCheckData = prev.applied;
    state.balance = prev.balance;
    // 잔고는 그대로, 이체 기록이 가리키는 자산만 다시 맞춘다
    syncLedgerToBalance();
    after();
  });
}

// 날짜 시트에서 항목 삭제 (현재 열려있는 날짜 기준)
export function deleteLedgerCurrentDayItem(itemId) {
  if (!_ledgerDayDate) return;
  deleteLedgerItem(_ledgerDayDate, itemId);
}

// ── 데이터 관리 ────────────────────────────────────────
/** 파일을 내려받게 하고, 어디에 저장했는지 알린다 (주소는 잠시 뒤 풀어 준다) */
function saveFile(blob: Blob, name: string, what: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`${what}을 ${name} 파일로 저장했어요`);
}

/**
 * 백업 내보내기. 자금(state)만이 아니라 건강과 성장 기록까지 한 파일에 담는다
 * (예전 파일은 자금만 있어서, 계정을 지우기 전 백업으로 믿으면 몸과 공부 기록을 잃었다).
 */
export async function exportData() {
  const [{ getHealth }, { getGrowth }] = await Promise.all([import('./health/store'), import('./growth')]);
  const payload = { app: 'jalsalja', version: 2, exportedAt: new Date().toISOString(), money: state, health: getHealth(), growth: getGrowth() };
  saveFile(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `jalsalja_${dateKey(today())}.json`, '백업');
}

export function exportCsvData() {
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const BOM = '﻿'; // Excel UTF-8 BOM
  const rows: string[] = ['날짜,요일,유형,카테고리,금액,메모,태그'];
  const sorted = Object.entries(state.ledgerData || {}).sort((a, b) => a[0].localeCompare(b[0]));
  for (const [dk, items] of sorted) {
    const dow = DAYS[keyDate(dk).getDay()];
    for (const item of items) {
      const type = item.type === 'income' ? '수입' : '지출';
      const memo = (item.memo || '').replace(/"/g, '""');
      // 분류 이름에 쉼표가 들어가므로(예: 운동, 헬스) 따옴표로 감싼다
      const cat = String(item.category || '').replace(/"/g, '""');
      rows.push(`${dk},${dow},${type},"${cat}",${item.amount},"${memo}",${item.tag || ''}`);
    }
  }
  saveFile(new Blob([BOM + rows.join('\n')], { type: 'text/csv;charset=utf-8;' }), `jalsalja_${dateKey(today())}.csv`, '가계부 표');
}

export function addQuickLedgerItem(item: { type: string; category: string; amount: number; memo?: string }) {
  const dk = dateKey(today());
  if (!state.ledgerData) state.ledgerData = {};
  if (!state.ledgerData[dk]) state.ledgerData[dk] = [];
  state.ledgerData[dk].push({ id: uid(), type: item.type, category: item.category, amount: item.amount, memo: item.memo || '' });
  syncLedgerToBalance();
  save();
  showBadge(`${item.category} ${fmtShort(item.amount)} 오늘 적었어요`);
}

export function applyBudgetCarryover(year?: number, month?: number) {
  const now = today();
  const y = year ?? now.getFullYear();
  const m = month ?? now.getMonth();
  let prevM = m - 1, prevY = y;
  if (prevM < 0) { prevM = 11; prevY--; }

  const prevBudget = getMonthBudget(state.budgets, prevY, prevM);
  const prevActual = getMonthActual(state.ledgerData, prevY, prevM);
  const currentBudget = getMonthBudget(state.budgets, y, m);
  if (!state.budgetCarryover) state.budgetCarryover = {};

  const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
  if (state.budgetCarryover[ym]) { showBadge('이미 이월한 달이에요'); return; }

  let applied = false;
  for (const [cat, budgeted] of Object.entries(prevBudget)) {
    const leftover = budgeted - (prevActual[cat] || 0);
    if (leftover > 0) {
      setMonthBudget(state.budgets, y, m, cat, (currentBudget[cat] || 0) + leftover);
      applied = true;
    }
  }
  if (!applied) { showBadge('이월할 전월 잔여 예산이 없어요'); return; }

  state.budgetCarryover[ym] = true;
  save();
  showBadge('전월 미사용 예산이 이월됐어요');
  renderModule.renderBudget();
}

export function convertWishToGoal(wishId: string) {
  const wish = (state.wishlist || []).find(w => w.id === wishId);
  if (!wish) return;
  const goalName = wish.name;
  const goalAmount = wish.price ? Number(wish.price) : 0;
  openGoalForm(null);
  setTimeout(() => {
    const nameEl = document.getElementById('goal-name') as HTMLInputElement;
    const amtEl = document.getElementById('goal-amount') as HTMLInputElement;
    const emojiEl = document.getElementById('goal-emoji') as HTMLInputElement;
    if (nameEl) nameEl.value = goalName;
    if (amtEl) amtEl.value = String(goalAmount);
    if (emojiEl) emojiEl.value = '🎯';
  }, 80);
  showBadge('위시리스트를 목표로 옮겼어요');
}

export function importDataClick() {
  document.getElementById('import-file').click();
}

/** 자금 백업 한 덩어리를 지금 앱이 읽을 수 있는 모양으로 맞춘다 */
function cleanMoneyBackup(imported) {
  if (typeof imported !== 'object' || imported === null || Array.isArray(imported)) throw new Error('invalid');
  if (!Array.isArray(imported.entries)) imported.entries = [];
  if (typeof imported.cardData !== 'object' || imported.cardData === null) imported.cardData = {};
  if (typeof imported.checkData !== 'object' || imported.checkData === null) imported.checkData = {};
  if (typeof imported.ledgerData !== 'object' || imported.ledgerData === null) imported.ledgerData = {};
  if (typeof imported.balance !== 'number') delete imported.balance;
  if (!Array.isArray(imported.assets)) imported.assets = [];
  if (!Array.isArray(imported.loans)) imported.loans = [];
  if (typeof imported.budgets !== 'object' || imported.budgets === null || Array.isArray(imported.budgets)) imported.budgets = {};
  if (!Array.isArray(imported.badges)) imported.badges = [];
  if (typeof imported.streak !== 'object' || imported.streak === null || Array.isArray(imported.streak)) imported.streak = { count: 0, lastDate: '' };
  return imported;
}

/**
 * 백업 불러오기. 새 파일(자금, 건강, 성장)과 예전 파일(자금만) 둘 다 읽는다.
 * 지금 기록을 덮어쓰므로 먼저 묻고, 바꾼 뒤에도 되돌릴 수 있게 한다.
 */
export function importData(e) {
  const input = e.target;
  const file = input.files[0];
  input.value = ''; // 같은 파일을 다시 골라도 반응하게
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (ev) => {
    let raw;
    try { raw = JSON.parse(String(ev.target.result)); } catch { raw = null; }
    const full = raw && raw.app === 'jalsalja' && raw.money;
    let money;
    try { money = cleanMoneyBackup(full ? raw.money : raw); } catch {
      toast('파일 형식이 맞지 않아요. 잘살자 백업 파일인지 확인해 주세요');
      return;
    }
    const scope = full ? [raw.health && '건강', raw.growth && '성장'].filter(Boolean) : [];
    const ok = await confirmDialog({
      title: '백업으로 바꿀까요?',
      body: `지금 ${['자금', ...scope].join(', ')} 기록이 백업 파일 내용으로 바뀌어요. 바꾼 뒤에도 잠깐 되돌릴 수 있어요.`,
      ok: '바꾸기',
      danger: true,
    });
    if (!ok) return;
    const [{ getHealth, replaceHealth }, { normalizeHealth }, { getGrowth, replaceGrowth }] = await Promise.all([
      import('./health/store'), import('./health/model'), import('./growth'),
    ]);
    const before = { money: JSON.stringify(state), health: JSON.stringify(getHealth()), growth: JSON.stringify(getGrowth()) };
    const apply = (m, h, g) => {
      Object.assign(state, m);
      migrateCategoryNames(state);
      save();
      if (h) replaceHealth(normalizeHealth(h));
      if (g) replaceGrowth(g);
      renderModule.renderAll();
    };
    apply(money, full ? raw.health : null, full ? raw.growth : null);
    toast('백업을 불러왔어요', {
      action: {
        label: '되돌리기',
        run: () => { apply(JSON.parse(before.money), JSON.parse(before.health), JSON.parse(before.growth)); toast('불러오기 전으로 되돌렸어요'); },
      },
    });
  };
  reader.readAsText(file);
}

export function resetAll() {
  state.entries = [];
  state.cardData = {};
  state.checkData = {};
  state.ledgerData = {};
  state.appliedCheckData = {};
  state.balance = 0;
  state.assets = [];
  state.loans = [];
  state.budgets = {};
  state.badges = [];
  state.streak = { count: 0, lastDate: '' };

  save();
  applyTheme();
  renderModule.renderAll();
}

// ════════════════════════════════════════════════════════
// AI 기능
// ════════════════════════════════════════════════════════

// ── Gemini API 키 설정 ────────────────────────────────
export function initGeminiKeyUI() {
  const input = document.getElementById('gemini-api-key-input');
  const status = document.getElementById('gemini-key-status');
  const fab = document.getElementById('btn-ai-chat-fab');
  const insightCard = document.getElementById('ai-insight-card');

  if (input) {
    const stored = getGeminiKey();
    input.value = stored ? '••••••••••••••••••••' : '';
    if (status) status.textContent = stored ? 'API 키가 저장되어 있어요' : '키를 넣으면 AI 기능이 켜져요';
  }

  // AI insight card & FAB are always visible
  if (fab) fab.style.display = 'flex';
  if (insightCard) insightCard.style.display = 'block';

  // If no key, show setup message in insight card
  if (!hasGeminiKey()) {
    const content = document.getElementById('ai-insight-content');
    if (content) {
      content.innerHTML = `AI 인사이트를 사용하려면 설정 탭에서 Gemini API 키를 입력하세요. (무료) <button class="btn btn-ghost" data-nav="settings" style="font-size:var(--fs-micro);padding:3px 8px;margin-left:4px"><div class="ripple-container"></div>설정으로 →</button>`;
    }
  }
}

export function saveGeminiKey() {
  const input = document.getElementById('gemini-api-key-input');
  const status = document.getElementById('gemini-key-status');
  const val = input?.value?.trim() || '';

  // 마스킹된 값은 그대로 유지
  if (val === '••••••••••••••••••••') { showBadge('바뀐 게 없어요'); return; }

  setGeminiKey(val);
  // state에도 저장(배지 판정 등에 사용) — 단, save()가 Firebase로 보낼 때는
  // geminiKey를 제외하므로 이 값은 기기 로컬에만 남는다.
  state.geminiKey = val;
  save();
  const hasKey = hasGeminiKey();

  document.body.classList.toggle('no-ai', !hasKey);

  if (input) input.value = hasKey ? '••••••••••••••••••••' : '';
  if (status) status.textContent = hasKey ? 'API 키를 저장했어요' : 'API 키를 지웠어요';
  showBadge(hasKey ? 'API 키를 저장했어요' : 'API 키를 지웠어요');

  if (hasKey) {
    refreshHomeInsight();
  } else {
    const content = document.getElementById('ai-insight-content');
    if (content) {
      content.innerHTML = `AI 인사이트를 사용하려면 설정 탭에서 Gemini API 키를 입력하세요. (무료) <button class="btn btn-ghost" data-nav="settings" style="font-size:var(--fs-micro);padding:3px 8px;margin-left:4px"><div class="ripple-container"></div>설정으로 →</button>`;
    }
  }
}



// ── 홈 AI 인사이트 ────────────────────────────────────
const _INSIGHT_CACHE_KEY = 'cashflow_home_insight_cache';
const _INSIGHT_TTL = 60 * 60 * 1000; // 1시간

export async function refreshHomeInsight(force = false) {
  if (!hasGeminiKey()) return;
  const content = document.getElementById('ai-insight-content');
  const refreshBtn = document.getElementById('btn-ai-insight-refresh');
  if (!content) return;

  // 캐시 확인 (강제 새로고침 아닐 때)
  if (!force) {
    try {
      const cached = JSON.parse(localStorage.getItem(_INSIGHT_CACHE_KEY) || 'null');
      if (cached && Date.now() - cached.ts < _INSIGHT_TTL) {
        const rendered = `<div class="ai-content">${replaceOldCategoryNames(cached.html)}</div>`;
        content.innerHTML = rendered;
        const fullContent = document.getElementById('ai-insight-full-content');
        if (fullContent) fullContent.innerHTML = rendered;
        content.onclick = () => openSheet('ai-insight-full-sheet');
        const timeEl = document.getElementById('ai-insight-time');
        const timeStr = new Date(cached.ts).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) + ' 업데이트';
        if (timeEl) timeEl.textContent = timeStr;
        const fullTimeEl = document.getElementById('ai-insight-full-time');
        if (fullTimeEl) fullTimeEl.textContent = timeStr;
        return;
      }
    } catch (_) {}
  }

  // 스켈레톤 로딩
  content.innerHTML = `<div class="ai-skeleton-wrap">
    <div class="ai-skeleton" style="width:88%"></div>
    <div class="ai-skeleton" style="width:70%"></div>
    <div class="ai-skeleton" style="width:80%"></div>
    <div class="ai-skeleton" style="width:62%"></div>
    <div class="ai-skeleton" style="width:75%"></div>
  </div>`;
  if (refreshBtn) refreshBtn.classList.add('spinning');

  try {
    const text = await getHomeInsight(state);
    const html = renderMarkdown(text);
    localStorage.setItem(_INSIGHT_CACHE_KEY, JSON.stringify({ ts: Date.now(), html }));
    const rendered = `<div class="ai-content">${html}</div>`;
    content.innerHTML = rendered;
    const fullContent = document.getElementById('ai-insight-full-content');
    if (fullContent) fullContent.innerHTML = rendered;
    content.onclick = () => openSheet('ai-insight-full-sheet');
    const now = new Date();
    const timeStr = `${now.getHours()}:${String(now.getMinutes()).padStart(2,'0')} 업데이트`;
    const timeEl = document.getElementById('ai-insight-time');
    if (timeEl) timeEl.textContent = timeStr;
    const fullTimeEl = document.getElementById('ai-insight-full-time');
    if (fullTimeEl) fullTimeEl.textContent = timeStr;
  } catch (e) {
    content.innerHTML = `<div class="ai-error"><span>${escapeHtml(e.message)}</span></div>`;
  } finally {
    if (refreshBtn) refreshBtn.classList.remove('spinning');
  }
}

// ── 가계부탭 AI 소비 분석 ─────────────────────────────
export async function runLedgerAIAnalysis() {
  const { currentLedgerYear: year, currentLedgerMonth: month } = renderModule;

  if (!hasGeminiKey()) {
    openSheet('ai-analysis-sheet');
    const content = document.getElementById('ai-analysis-content');
    if (content) content.innerHTML = `
      <div style="text-align:center;padding:32px 20px">
        <div style="display:flex;justify-content:center;color:var(--c-accent-text,var(--accent2));margin-bottom:14px">${icon('key', 32)}</div>
        <div style="font-size:var(--fs-body-lg);font-weight:800;color:var(--text);margin-bottom:8px">API 키가 필요해요</div>
        <div style="font-size:var(--fs-label);color:var(--text2);line-height:1.7;margin-bottom:20px">Google AI Studio에서 무료로 Gemini API 키를<br>발급받고 설정에서 입력하면 AI 분석을 사용할 수 있어요.</div>
        <button class="btn btn-primary" id="btn-goto-settings-from-ai" style="font-size:var(--fs-label);padding:10px 22px"><div class="ripple-container"></div>설정에서 키 입력하기</button>
      </div>`;
    document.getElementById('btn-goto-settings-from-ai')?.addEventListener('click', () => {
      closeSheet('ai-analysis-sheet');
      navigate('settings');
    });
    return;
  }

  const btn = document.getElementById('btn-ledger-ai');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="ripple-container"></div><span class="ai-btn-spinner"></span> 분석 중…'; }

  // 월 라벨 업데이트
  const monthLabel = document.getElementById('ai-analysis-month-label');
  if (monthLabel) monthLabel.textContent = `${year}년 ${month + 1}월`;

  openSheet('ai-analysis-sheet');
  const content = document.getElementById('ai-analysis-content');

  if (content) content.innerHTML = `
    <div class="ai-skeleton-wrap" style="padding:4px 0">
      <div class="ai-skeleton" style="width:55%;height:18px;margin-bottom:16px"></div>
      <div class="ai-skeleton" style="width:92%"></div>
      <div class="ai-skeleton" style="width:78%"></div>
      <div class="ai-skeleton" style="width:86%;margin-bottom:16px"></div>
      <div class="ai-skeleton" style="width:50%;height:16px;margin-bottom:10px"></div>
      <div class="ai-skeleton" style="width:88%"></div>
      <div class="ai-skeleton" style="width:73%"></div>
      <div class="ai-skeleton" style="width:81%;margin-bottom:16px"></div>
      <div class="ai-skeleton" style="width:50%;height:16px;margin-bottom:10px"></div>
      <div class="ai-skeleton" style="width:66%"></div>
      <div class="ai-skeleton" style="width:74%"></div>
    </div>`;

  try {
    const text = await getLedgerAnalysis(state, year, month);
    if (content) content.innerHTML = `<div class="ai-content ai-analysis-content-inner">${renderMarkdown(text)}</div>`;
  } catch (e) {
    if (content) content.innerHTML = `<div class="ai-error"><span>${escapeHtml(e.message)}</span></div>`;
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<div class="ripple-container"></div>AI 소비 분석'; }
  }
}

// ── 미니 채팅 ─────────────────────────────────────────
const _chatMessages = [];

export function openAIChat() {
  openSheet('ai-chat-sheet');
  if (!hasGeminiKey()) {
    const container = document.getElementById('ai-chat-messages');
    if (container) {
      container.innerHTML = `<div style="text-align:center;padding:20px;font-size:var(--fs-label);color:var(--text2);line-height:1.8">AI 채팅을 사용하려면 설정 탭에서 Gemini API 키를 입력하세요. (무료)<br><br><button class="btn btn-ghost" id="btn-goto-settings-from-chat" style="font-size:var(--fs-caption);padding:6px 14px"><div class="ripple-container"></div>설정으로 →</button></div>`;
      document.getElementById('btn-goto-settings-from-chat')?.addEventListener('click', () => {
        closeSheet('ai-chat-sheet');
        navigate('settings');
      });
    }
    return;
  }
  _renderChatMessages();
  setTimeout(() => document.getElementById('ai-chat-input')?.focus(), 80);
}

function _renderChatMessages() {
  const container = document.getElementById('ai-chat-messages');
  if (!container) return;
  if (_chatMessages.length === 0) {
    container.innerHTML = `
      <div class="ai-chat-empty">
        <div style="display:flex;justify-content:center;color:var(--c-accent-text,var(--accent2));margin-bottom:10px">${icon('sparkle', 30)}</div>
        <div style="font-size:var(--fs-body-sm);font-weight:700;color:var(--text);margin-bottom:6px">AI 재무 도우미</div>
        <div style="font-size:var(--fs-caption);color:var(--text3);line-height:1.7">재무 관련 궁금한 점을 물어보세요.<br>지출 패턴, 저축 방법, 예산 조언 등<br>무엇이든 도와 드려요</div>
      </div>`;
    return;
  }
  container.innerHTML = _chatMessages.map(msg => {
    const isUser = msg.role === 'user';
    const isTyping = msg.content === '답변을 생성하는 중…';
    const bodyContent = isTyping
      ? `<div class="ai-typing-dots"><span></span><span></span><span></span></div>`
      : isUser
        ? `<span>${escapeHtml(msg.content)}</span>`
        : `<div class="ai-content">${renderMarkdown(msg.content)}</div>`;
    return `
      <div class="ai-chat-row ${isUser ? 'user' : 'ai'}">
        ${!isUser ? `<div class="ai-chat-avatar">${icon('sparkle', 16)}</div>` : ''}
        <div class="ai-chat-bubble ${isUser ? 'user' : 'ai'}">${bodyContent}</div>
      </div>`;
  }).join('');
  container.scrollTop = container.scrollHeight;
}

export async function sendAIChatMessage() {
  const input = document.getElementById('ai-chat-input');
  const msg = input?.value?.trim();
  if (!msg) return;
  input.value = '';

  _chatMessages.push({ role: 'user', content: msg });
  _renderChatMessages();

  const thinkingMsg = { role: 'assistant', content: '답변을 생성하는 중…' };
  _chatMessages.push(thinkingMsg);
  _renderChatMessages();

  try {
    const reply = await chatWithAI(msg, state);
    _chatMessages[_chatMessages.length - 1] = { role: 'assistant', content: reply };
  } catch (e) {
    _chatMessages[_chatMessages.length - 1] = { role: 'assistant', content: `오류: ${e.message}` };
  }
  _renderChatMessages();
}

// ════════════════════════════════════════════════════════
// 자산 관리
// ════════════════════════════════════════════════════════
let _editAssetId = null;

const ASSET_NAME_EX: Record<string, string> = { bank: '예: 국민은행 통장', savings: '예: 청년도약계좌', investment: '예: 증권 계좌', cash: '예: 집에 둔 현금', crypto: '예: 거래소 지갑', real_estate: '예: 전세 보증금', other: '예: 빌려준 돈' };
let _assetPurposeTouched = false;

/** 자산 폼: 유형 타일을 고르면 숨은 select 를 맞추고, 새 자산이면 용도도 골라 준다 */
export function _pickAssetType(type: string, fromUser = true) {
  const sel = document.getElementById('asset-type') as HTMLSelectElement | null;
  if (!sel || !ASSET_TYPES[type]) return;
  sel.value = type;
  document.querySelectorAll<HTMLElement>('#asset-type-tiles [data-type]').forEach((b) => {
    const on = b.dataset.type === type;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  const nameEl = document.getElementById('asset-name') as HTMLInputElement | null;
  if (nameEl) nameEl.placeholder = ASSET_NAME_EX[type] || ASSET_NAME_EX.other;
  const hint = document.getElementById('asset-purpose-hint');
  if (!_editAssetId && !_assetPurposeTouched) {
    const p = suggestPurpose(type);
    const pEl = document.getElementById('asset-purpose') as HTMLSelectElement | null;
    if (pEl) pEl.value = p;
    if (hint) hint.textContent = fromUser ? `${ASSET_TYPES[type].label}에 맞춰 골랐어요` : '';
  } else if (hint) hint.textContent = '';
  _syncSavingsUi();
}
export function _touchAssetPurpose() {
  _assetPurposeTouched = true;
  const hint = document.getElementById('asset-purpose-hint');
  if (hint) hint.textContent = '';
}

export function openAssetForm(id, presetType?: string) {
  _editAssetId = id || null;
  _assetPurposeTouched = false;
  const asset = id ? (state.assets || []).find(a => a.id === id) : null;

  document.getElementById('asset-form-title').textContent = asset ? '자산 수정' : '자산 추가';
  document.getElementById('asset-name').value = asset?.name || '';
  document.getElementById('asset-amount').value = asset?.amount || '';
  document.getElementById('asset-memo').value = asset?.memo || '';
  const linkEl = document.getElementById('asset-link') as HTMLInputElement | null;
  if (linkEl) linkEl.checked = asset?.link === 'ledger';
  _syncAssetLinkUi();

  // 용도 선택 (새 자산이면 유형에 맞춰 _pickAssetType 이 고른다)
  const purposeEl = document.getElementById('asset-purpose');
  if (purposeEl) purposeEl.value = asset?.purpose || '자유';

  // 유형 선택
  _pickAssetType(asset?.type || (presetType && ASSET_TYPES[presetType] ? presetType : 'bank'), false);

  // 적금/예금 만기 계산 칸
  const sv = (id: string) => document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
  const setV = (id: string, v: unknown) => { const el = sv(id); if (el) el.value = v == null ? '' : String(v); };
  setV('sav-kind', asset?.savKind || '');
  setV('sav-rate', asset?.rate ?? '');
  setV('sav-start', asset?.start || '');
  setV('sav-maturity', asset?.maturity || '');
  setV('sav-monthly', asset?.monthly || '');
  setV('sav-compound', asset?.compound ? '1' : '');
  setV('sav-tax', asset?.taxKind || 'normal');
  const autoEl = document.getElementById('sav-auto') as HTMLInputElement | null;
  if (autoEl) autoEl.checked = asset ? !!asset.autoPaid : true;
  const tlEl = document.getElementById('sav-toledger') as HTMLInputElement | null;
  if (tlEl) tlEl.checked = !!asset?.toLedger;
  _syncSavingsUi();

  openSheet('asset-form-sheet');
  // 유형을 이미 골랐거나 고치는 중이면 이름부터, 아니면 유형부터
  setTimeout(() => {
    const el = asset || presetType ? document.getElementById('asset-name') : document.querySelector<HTMLElement>('#asset-type-tiles .on');
    el?.focus();
  }, 80);
}

/** 적금/예금 칸: 유형이 적금/예금일 때만 보이고, 고를 때마다 만기 수령액을 미리 보여 준다 */
function _readSavings(): { kind: '' | 'deposit' | 'installment'; rate: number; start: string; maturity: string; monthly: number; compound: boolean; tax: 'normal' | 'favored' | 'free'; auto: boolean; toLedger: boolean } {
  const v = (id: string) => ((document.getElementById(id) as HTMLInputElement | null)?.value || '').trim();
  const tax = v('sav-tax');
  return {
    kind: (v('sav-kind') === 'deposit' || v('sav-kind') === 'installment' ? v('sav-kind') : '') as '' | 'deposit' | 'installment',
    rate: v('sav-rate') === '' ? NaN : Number(v('sav-rate')),
    start: v('sav-start'),
    maturity: v('sav-maturity'),
    monthly: Math.round(Number(v('sav-monthly')) || 0),
    compound: v('sav-compound') === '1',
    tax: tax === 'favored' || tax === 'free' ? tax : 'normal',
    auto: !!(document.getElementById('sav-auto') as HTMLInputElement | null)?.checked,
    toLedger: !!(document.getElementById('sav-toledger') as HTMLInputElement | null)?.checked,
  };
}

export function _syncSavingsUi() {
  const box = document.getElementById('asset-sav');
  const isSav = (document.getElementById('asset-type') as HTMLSelectElement | null)?.value === 'savings';
  if (box) box.hidden = !isSav;
  const f = _readSavings();
  const mw = document.getElementById('sav-monthly-wrap');
  if (mw) mw.hidden = f.kind !== 'installment';
  const aw = document.getElementById('sav-auto-wrap');
  if (aw) aw.hidden = f.kind !== 'installment';
  const amtIn = document.getElementById('asset-amount') as HTMLInputElement | null;
  const autoOn = isSav && f.kind === 'installment' && f.auto;
  if (amtIn && !(document.getElementById('asset-link') as HTMLInputElement | null)?.checked) amtIn.disabled = autoOn;
  const amtLabel = document.getElementById('asset-amount')?.previousElementSibling;
  if (amtLabel) amtLabel.textContent = isSav && f.kind === 'installment' ? '지금까지 모은 돈 (원)' : '금액 (원)';
  const pv = document.getElementById('sav-preview');
  if (!pv) return;
  if (!isSav || !f.kind) { pv.textContent = ''; return; }
  const amount = Number((document.getElementById('asset-amount') as HTMLInputElement | null)?.value) || 0;
  const r = savingsCalc({ kind: f.kind, amount, monthly: f.monthly, rate: f.rate, start: f.start, maturity: f.maturity, compound: f.compound, tax: f.tax }, dateKey(today()));
  pv.innerHTML = r
    ? `만기에 세후 <b>${fmtFull(r.payout)}</b>을 받아요<small>원금 ${fmtFull(r.principal)}, 이자 ${fmtFull(r.interest)}, 세금 ${fmtFull(r.tax)}</small>`
    : `<small>${f.kind === 'installment' ? '금리, 가입일, 만기일, 월 납입액' : '금액, 금리, 가입일, 만기일'}을 넣으면 만기에 받을 돈을 계산해요</small>`;
}

/** '가계부 잔고와 연결'을 켜면 금액은 잔고로 고정한다 */
export function _syncAssetLinkUi() {
  const on = !!(document.getElementById('asset-link') as HTMLInputElement | null)?.checked;
  const amt = document.getElementById('asset-amount') as HTMLInputElement | null;
  if (amt) {
    amt.disabled = on;
    if (on) amt.value = String(state.balance || 0);
  }
  const other = (state.assets || []).find((a) => a.link === 'ledger' && a.id !== _editAssetId);
  const note = document.getElementById('asset-link-note');
  if (note) {
    note.textContent = on
      ? `금액이 가계부 잔고 ${josa(fmtFull(state.balance || 0), '을', '를')} 따라가요${other ? `. '${other.name}' 연결은 풀려요` : ''}`
      : '켜면 가계부에 기록할 때마다 이 자산 금액이 알아서 바뀌어요';
  }
}

/** 자산 탭 제안 카드: 가계부 통장 새로 넣기, 이미 적은 통장과 연결 */
export function linkLedgerAsset(id: string | null) {
  if (!state.assets) state.assets = [];
  const before = state.assets.map((a) => ({ ...a }));
  if (!id) {
    const a = { id: uid(), name: '가계부 통장', amount: state.balance || 0, type: 'bank', purpose: '생활비', memo: '' };
    state.assets.push(a);
    id = a.id;
  }
  setLedgerLink(state.assets, id);
  const a = state.assets.find((x) => x.id === id);
  save();
  renderModule.renderAssets();
  showUndo(`${josa(a?.name || '통장', '을', '를')} 가계부 잔고와 연결했어요`, () => {
    state.assets = before;
    save();
    renderModule.renderAssets();
  });
}

export function saveAsset() {
  const name    = document.getElementById('asset-name')?.value.trim();
  const linkOn  = !!(document.getElementById('asset-link') as HTMLInputElement | null)?.checked;
  const amount  = linkOn ? (state.balance || 0) : Number(document.getElementById('asset-amount')?.value) || 0;
  const type    = document.getElementById('asset-type')?.value || 'bank';
  const purpose = document.getElementById('asset-purpose')?.value || '자유';
  const memo    = document.getElementById('asset-memo')?.value.trim() || '';

  if (!name)   { toast('자산 이름을 적어 주세요'); return; }
  const sav = type === 'savings' ? _readSavings() : null;
  const savInst = sav?.kind === 'installment';
  if (!amount && !linkOn && !savInst) { toast('금액을 적어 주세요'); return; }
  if (sav?.kind) {
    if (!(sav.rate >= 0 && sav.rate <= 30)) { toast('금리를 0~30% 사이로 적어 주세요'); return; }
    if (!sav.start || !sav.maturity || sav.maturity <= sav.start) { toast('만기일은 가입일보다 뒤여야 해요'); return; }
    if (savInst && !(sav.monthly > 0)) { toast('월 납입액을 적어 주세요'); return; }
  }

  if (!state.assets) state.assets = [];

  // 예전 값(주식 수량, 이자율 같은 것)은 지우지 않고 남긴다
  const prev = _editAssetId ? state.assets.find(a => a.id === _editAssetId) : null;
  const asset = { ...(prev || {}), id: _editAssetId || uid(), name, amount, type, purpose, memo };
  delete asset.link;
  for (const k of ['savKind', 'start', 'monthly', 'compound', 'taxKind', 'autoPaid', 'toLedger'] as const) delete asset[k];
  if (sav?.kind) {
    Object.assign(asset, { savKind: sav.kind, rate: sav.rate, start: sav.start, maturity: sav.maturity, taxKind: sav.tax });
    if (sav.compound) asset.compound = true;
    if (savInst) asset.monthly = sav.monthly;
    if (savInst && sav.auto) asset.autoPaid = true;
    if (sav.toLedger) asset.toLedger = true;
  }

  if (_editAssetId) {
    state.assets = state.assets.map(a => a.id === _editAssetId ? asset : a);
  } else {
    state.assets.push(asset);
  }
  if (linkOn) setLedgerLink(state.assets, asset.id);
  // 직접 적은 금액은 '확인한 금액'으로 기록한다 (자세히 보기의 금액 흐름)
  else if (!asset.autoPaid) markChecked(asset, dateKey(today()), amount);

  save();
  closeSheet('asset-form-sheet');
  renderModule.renderAssets();
  showBadge('자산을 저장했어요');
}

export function deleteAsset(id) {
  _deleteWithUndo('assets', (a) => a.id === id, '자산을 지웠어요', () => renderModule.renderAssets());
}

// ════════════════════════════════════════════════════════
// 예산 관리
// ════════════════════════════════════════════════════════
let _budgetEditCat = null;
let _budgetYear = new Date().getFullYear();
let _budgetMonth = new Date().getMonth();

export function getBudgetYear()  { return _budgetYear; }
export function getBudgetMonth() { return _budgetMonth; }

export function changeBudgetMonth(delta) {
  _budgetMonth += delta;
  if (_budgetMonth < 0)  { _budgetMonth = 11; _budgetYear--; }
  if (_budgetMonth > 11) { _budgetMonth = 0;  _budgetYear++; }
  renderModule.renderBudget();
}

export function openBudgetEditor(cat) {
  _budgetEditCat = cat;
  const existing = getMonthBudget(state.budgets, _budgetYear, _budgetMonth)[cat] || 0;
  document.getElementById('budget-editor-cat').textContent = cat;
  document.getElementById('budget-editor-amount').value = existing || '';
  openSheet('budget-editor-sheet');
  setTimeout(() => document.getElementById('budget-editor-amount')?.focus(), 80);
}

export function saveBudgetItem() {
  const amount = Number(document.getElementById('budget-editor-amount')?.value) || 0;
  setMonthBudget(state.budgets, _budgetYear, _budgetMonth, _budgetEditCat, amount);
  save();
  closeSheet('budget-editor-sheet');
  renderModule.renderBudget();
  showBadge('예산을 저장했어요');
}

export function applyBudgetSuggestion() {
  import('./insights').then(({ suggestBudgetFromHistory }) => {
    const { suggestion, months } = suggestBudgetFromHistory(state.ledgerData, _budgetYear, _budgetMonth);
    const cats = Object.keys(suggestion);
    if (!cats.length) { showBadge('추천할 지난 지출 기록이 없어요'); return; }
    const key = `${_budgetYear}-${String(_budgetMonth + 1).padStart(2, '0')}`;
    const before = { ...getMonthBudget(state.budgets, _budgetYear, _budgetMonth) };
    // 직접 정한 예산은 그대로 두고 빈 카테고리만 채운다
    let n = 0;
    for (const cat of cats) {
      if (before[cat] > 0) continue;
      setMonthBudget(state.budgets, _budgetYear, _budgetMonth, cat, suggestion[cat]);
      n++;
    }
    if (!n) { showBadge('이미 모든 카테고리에 예산이 있어요'); return; }
    save();
    renderModule.renderBudget();
    renderModule.renderHomeBudgetBars?.();
    showBadge(`지난 ${months}개월 평균으로 ${n}개 카테고리를 채웠어요`);
  });
}

// ════════════════════════════════════════════════════════
// 월급날 이벤트
// ════════════════════════════════════════════════════════
export function checkSalaryEvent() {
  const t = new Date();
  const todayStr = `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
  const lastShown = localStorage.getItem('salary_event_date');
  if (lastShown === todayStr) return;

  const salaryEntry = (state.entries || []).find(e =>
    e.type === 'income' && e.category === '월급' && e.repeat === '매월' && e.day
  );
  if (!salaryEntry) return;
  if (effectiveDay(Number(salaryEntry.day), t.getFullYear(), t.getMonth()) !== t.getDate()) return;

  localStorage.setItem('salary_event_date', todayStr);
  showBadge('월급날이에요!');
}



// ── 목표 공유 코드 ─────────────────────────────────────
export function openGoalJoinSheet() {
  document.getElementById('goal-join-code-input').value = '';
  openSheet('goal-join-sheet');
  setTimeout(() => document.getElementById('goal-join-code-input')?.focus(), 80);
}

export async function joinGoalByCode() {
  const code = document.getElementById('goal-join-code-input')?.value.trim().toUpperCase();
  if (!code || code.length < 6) { toast('6자리 초대 코드를 적어 주세요'); return; }

  // 1) 내 로컬 목표에서 먼저 검색
  const localMatch = (state.goals || []).find(g => g.sharedCode === code);
  if (localMatch) { showBadge('이미 함께하고 있는 목표예요'); closeSheet('goal-join-sheet'); return; }

  // 2) Firebase 전역 공유 컬렉션에서 검색
  const joinBtn = document.getElementById('btn-goal-join-confirm');
  if (joinBtn) { joinBtn.disabled = true; joinBtn.textContent = '검색 중…'; }

  try {
    const sharedData = await fetchSharedGoalByCode(code);
    if (!sharedData) {
      toast('이 코드로 찾은 목표가 없어요. 코드를 다시 확인해 주세요');
      return;
    }

    // 내 목표 목록에 추가
    if (!state.goals) state.goals = [];
    const newGoal = {
      id: uid(),
      name: sharedData.name,
      emoji: sharedData.emoji || '🎯',
      targetAmount: sharedData.targetAmount || 0,
      targetDate: sharedData.targetDate || '',
      savedAmount: 0,
      sharedCode: code,
      sharedFrom: sharedData.publisherName || '알 수 없음',
    };
    state.goals.push(newGoal);
    save();
    closeSheet('goal-join-sheet');
    renderModule.renderGoals();
    showBadge(`"${sharedData.name}" 목표에 참여했어요!`);
  } finally {
    if (joinBtn) { joinBtn.disabled = false; joinBtn.textContent = '참여하기'; }
  }
}

export async function generateGoalShareCode(goalId) {
  const goal = (state.goals || []).find(g => g.id === goalId);
  if (!goal) return;

  if (!goal.sharedCode) {
    goal.sharedCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    save();
  }

  // Firebase에 공유 목표 등록
  const published = await publishSharedGoal(goal.sharedCode, {
    name: goal.name,
    emoji: goal.emoji,
    targetAmount: goal.targetAmount,
    targetDate: goal.targetDate,
  });

  void published;
  renderModule.renderGoals();

  // 클립보드 복사
  try {
    await navigator.clipboard.writeText(goal.sharedCode);
    showBadge(`코드를 복사했어요: ${goal.sharedCode}`);
  } catch {
    showBadge(`공유 코드: ${goal.sharedCode}`);
  }
}

// ════════════════════════════════════════════════════════
// 카드 관리 CRUD
// ════════════════════════════════════════════════════════
let _editCardId = null;

export function openCardForm(id) {
  _editCardId = id || null;
  const cards = (state.cards && state.cards.length > 0) ? state.cards : DEFAULT_CARDS;
  const card = id ? cards.find(c => c.id === id) : null;

  document.getElementById('card-form-title').textContent = card ? '카드 수정' : '카드 추가';
  document.getElementById('cf-name').value = card?.name || '';
  (document.getElementById('cf-type') as HTMLSelectElement).value = card?.type || 'debit';
  const colorSel = document.getElementById('cf-color') as HTMLSelectElement;
  colorSel.querySelector('option[data-keep]')?.remove();
  if (card?.color && ![...colorSel.options].some((o) => o.value === card.color)) {
    // 목록에 없는 색(옛 기본값)으로 만든 카드는 그 색을 '지금 색'으로 보여 주고 그대로 둔다
    colorSel.add(new Option('지금 색', card.color), 0);
    colorSel.options[0].dataset.keep = '1';
  }
  colorSel.value = card?.color || '';
  if (colorSel.selectedIndex < 0) colorSel.selectedIndex = 0; // 새 카드는 첫 색
  document.getElementById('cf-payday').value = card?.payDay || 1;
  onCardTypeChange();
  (document.getElementById('cf-perf') as HTMLInputElement).value = card?.perfGoal ? String(card.perfGoal) : '';
  (document.getElementById('cf-use') as HTMLInputElement).value = card?.use || '';
  (document.getElementById('cf-limit') as HTMLInputElement).value = card?.limit ? String(card.limit) : '';
  openSheet('card-form-overlay');
}

/** 체크카드는 결제일이 없다 (쓰는 날 통장에서 바로 빠진다) */
export function onCardTypeChange() {
  const debit = (document.getElementById('cf-type') as HTMLSelectElement).value === 'debit';
  const wrap = document.getElementById('cf-payday-wrap');
  if (wrap) wrap.style.display = debit ? 'none' : '';
  const hint = document.getElementById('cf-type-hint');
  if (hint) hint.textContent = debit
    ? '체크카드는 쓰는 날 통장에서 바로 빠져서 결제일이 없어요.'
    : '신용카드로 쓴 건 쓴 날 지출로 세고, 결제일에 나가는 카드값은 지출로 또 세지 않아요.';
}

/** 카드 옆에 붙일 짧은 결제 안내: 신용카드는 '15일', 체크카드는 '체크' */
export function cardPayText(c: { type?: string; payDay?: number }): string {
  return c.type === 'debit' ? '체크' : `${c.payDay || 1}일`;
}

export function hideCardForm() {
  closeSheet('card-form-overlay');
  _editCardId = null;
  _pickNewCard = false;
}

export function saveCard() {
  const name   = document.getElementById('cf-name').value.trim();
  const type   = ((document.getElementById('cf-type') as HTMLSelectElement)?.value || 'debit') as 'credit' | 'debit';
  const color  = document.getElementById('cf-color').value;
  const payDay = parseInt(document.getElementById('cf-payday').value, 10) || 1;
  const num = (id: string) => Math.max(0, parseInt(String((document.getElementById(id) as HTMLInputElement)?.value || '').replace(/[^0-9]/g, ''), 10) || 0);
  const perfGoal = num('cf-perf'), limit = num('cf-limit');
  const use = (document.getElementById('cf-use') as HTMLInputElement)?.value.trim() || '';

  if (!name) { toast('카드 이름을 적어 주세요'); return; }
  if (payDay < 1 || payDay > 31) { toast('결제일은 1일에서 31일 사이로 적어 주세요'); return; }

  if (!state.cards) {
    state.cards = [];
  }

  if (_editCardId) {
    const idx = state.cards.findIndex(c => c.id === _editCardId);
    if (idx >= 0) {
      state.cards[idx] = { ...state.cards[idx], name, type, color, payDay, perfGoal, use, limit };
    }
  }
  let newId = '';
  if (!_editCardId) {
    newId = uid();
    state.cards.push({ id: newId, name, type, color, payDay, perfGoal, use, limit });
  }
  const pick = _pickNewCard && newId;

  save();
  hideCardForm();
  if (pick) selectPaymentMethod(newId);
  renderModule.renderCards();
  renderModule.renderLedger();
  // 고정항목 폼의 카드 드롭다운도 갱신
  const cardSel = document.getElementById('f-card');
  if (cardSel) {
    const allCards = state.cards;
    cardSel.innerHTML = '<option value="">없음</option>' +
      allCards.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${cardPayText(c)})</option>`).join('');
  }
}

export function deleteCard(id) {
  if (!state.cards) state.cards = [];
  const { list, removed } = removeWhere(state.cards, c => c.id === id);
  if (!removed.length) return;
  state.cards = list;
  // 해당 카드 데이터도 정리 (되돌릴 수 있게 따로 둔다)
  const kept = {};
  for (const ym of Object.keys(state.cardData || {})) {
    if (state.cardData[ym] && id in state.cardData[ym]) {
      kept[ym] = state.cardData[ym][id];
      delete state.cardData[ym][id];
    }
  }
  save();
  renderModule.renderCards();
  showUndo('카드를 지웠어요', () => {
    state.cards = restoreRemoved(state.cards, removed, (a, b) => a.id === b.id);
    for (const [ym, v] of Object.entries(kept)) {
      if (!state.cardData[ym]) state.cardData[ym] = {};
      state.cardData[ym][id] = v;
    }
    save();
    renderModule.renderCards();
  });
}

// ════════════════════════════════════════════════════════
// 위시리스트 CRUD
// ════════════════════════════════════════════════════════
let _editWishId = null;

export function openWishForm(id) {
  _editWishId = id || null;
  const wish = id ? (state.wishlist || []).find(w => w.id === id) : null;

  document.getElementById('wish-form-title').textContent = wish ? '아이템 수정' : '위시 아이템 추가';
  document.getElementById('wf-name').value = wish?.name || '';
  document.getElementById('wf-price').value = wish?.price || '';
  document.getElementById('wf-priority').value = wish?.priority || 'want';
  document.getElementById('wf-category').value = wish?.category || '기타';
  document.getElementById('wf-date').value = wish?.targetDate || '';
  document.getElementById('wf-url').value = wish?.url || '';
  document.getElementById('wf-notes').value = wish?.notes || '';
  openSheet('wish-form-overlay');
}

export function hideWishForm() {
  closeSheet('wish-form-overlay');
  _editWishId = null;
}

export function saveWishItem() {
  const name = document.getElementById('wf-name').value.trim();
  const price = Number(document.getElementById('wf-price').value) || 0;
  if (!name) { toast('아이템 이름을 적어 주세요'); return; }

  const item = {
    id: _editWishId || uid(),
    name,
    price,
    priority: document.getElementById('wf-priority').value,
    category: document.getElementById('wf-category').value,
    targetDate: document.getElementById('wf-date').value || null,
    url: document.getElementById('wf-url').value.trim() || null,
    notes: document.getElementById('wf-notes').value.trim() || null,
    bought: false,
  };

  if (!state.wishlist) state.wishlist = [];
  if (_editWishId) {
    const idx = state.wishlist.findIndex(w => w.id === _editWishId);
    if (idx >= 0) item.bought = state.wishlist[idx].bought;
    state.wishlist = state.wishlist.map(w => w.id === _editWishId ? item : w);
  } else {
    state.wishlist.push(item);
  }

  save();
  hideWishForm();
  renderModule.renderWishlist();
}

export function deleteWishItem(id) {
  _deleteWithUndo('wishlist', (w) => w.id === id, '위시 아이템을 지웠어요', () => renderModule.renderWishlist());
}

export function toggleWishBought(id) {
  const item = (state.wishlist || []).find(w => w.id === id);
  if (!item) return;
  item.bought = !item.bought;
  save();
  renderModule.renderWishlist();
}

// ════════════════════════════════════════════════════════
// 워치리스트 CRUD
// ════════════════════════════════════════════════════════
let _editWatchSymbol = null;

export function openWatchlistForm(symbol, defaultType = 'watch') {
  _editWatchSymbol = symbol || null;
  const item = symbol ? (state.watchlist || []).find(w => w.symbol === symbol) : null;

  document.getElementById('wl-symbol').value = item?.symbol || '';
  document.getElementById('wl-name').value = item?.name || '';
  document.getElementById('wl-market').value = item?.market || 'KRX';
  document.getElementById('wl-buyprice').value = item?.buyPrice || '';
  document.getElementById('wl-price').value = item?.currentPrice ?? '';
  document.getElementById('wl-qty').value = item?.quantity || '';
  document.getElementById('wl-note').value = item?.note || '';

  // 타입 토글 설정
  const type = item ? (item.buyPrice && item.quantity ? 'holding' : 'watch') : defaultType;
  document.querySelectorAll('.fin-form-type-btn').forEach(b => {
    const isActive = (b as HTMLElement).dataset.wltype === type;
    b.classList.toggle('active', isActive);
  });
  const fields = document.getElementById('fin-form-holding-fields');
  if (fields) fields.classList.toggle('open', type === 'holding');

  const title = document.getElementById('fin-form-title');
  if (title) title.textContent = symbol ? '종목 수정' : (type === 'holding' ? '보유종목 추가' : '관심종목 추가');

  openSheet('watchlist-form-overlay');
}

export function hideWatchlistForm() {
  closeSheet('watchlist-form-overlay');
  _editWatchSymbol = null;
}

export async function saveWatchlistItem() {
  const symbol = document.getElementById('wl-symbol').value.trim().toUpperCase();
  if (!symbol) { toast('종목 코드를 적어 주세요'); return; }

  const isHolding = document.querySelector('.fin-form-type-btn.active')?.dataset?.wltype === 'holding';
  const item = {
    id: _editWatchSymbol ? ((state.watchlist || []).find(w => w.symbol === _editWatchSymbol)?.id || uid()) : uid(),
    symbol,
    name: document.getElementById('wl-name').value.trim() || symbol,
    market: document.getElementById('wl-market').value,
    buyPrice: isHolding ? (Number(document.getElementById('wl-buyprice').value) || null) : null,
    quantity: isHolding ? (Number(document.getElementById('wl-qty').value) || null) : null,
    note: document.getElementById('wl-note').value.trim() || null,
    currentPrice: Number(document.getElementById('wl-price').value) || null,
    priceDate: null as string | null,
  };
  const prev = (state.watchlist || []).find(w => w.symbol === (_editWatchSymbol || symbol));
  item.priceDate = item.currentPrice == null ? null
    : (prev && prev.currentPrice === item.currentPrice && prev.priceDate) ? prev.priceDate : dateKey(today());

  if (!state.watchlist) state.watchlist = [];
  if (_editWatchSymbol) {
    state.watchlist = state.watchlist.map(w => w.symbol === _editWatchSymbol ? item : w);
  } else {
    if (state.watchlist.some(w => w.symbol === symbol)) {
      toast('이미 추가한 종목이에요');
      return;
    }
    state.watchlist.push(item);
  }

  save();
  hideWatchlistForm();
  renderModule.refreshAllStocks();
  renderModule.renderFinance();
}

export function deleteWatchlistItem(symbol) {
  _deleteWithUndo('watchlist', (w) => w.symbol === symbol, `${josa(symbol, '을', '를')} 관심종목에서 뺐어요`, () => renderModule.renderFinance());
}

// ── 가계 공유 (커플/가족) ────────────────────────────────
export async function createHouseholdUI() {
  const btn = document.getElementById('btn-create-household');
  if (btn) { btn.disabled = true; btn.textContent = '생성 중...'; }
  try {
    // API 키는 기기 로컬 전용: 공유 문서에 절대 올리지 않음
    const { geminiKey: _g, ...shared } = state as typeof state & { alphaVantageKey?: string };
    delete (shared as Record<string, unknown>).alphaVantageKey;
    const code = await createHousehold(shared);
    if (!code) { toast('가계를 만들지 못했어요. 다시 해 주세요'); return; }
    showBadge(`공유 코드: ${code}`);
    await renderModule.renderHouseholdSection();
  } finally {
    if (btn) { btn.disabled = false; }
  }
}

export async function joinHouseholdUI() {
  const input = document.getElementById('household-join-code');
  const code = input?.value.trim().toUpperCase();
  if (!code || code.length !== 6) { toast('6자리 코드를 적어 주세요'); return; }
  const btn = document.getElementById('btn-join-household');
  if (btn) { btn.disabled = true; btn.textContent = '참여 중...'; }
  try {
    const data = await joinHousehold(code);
    if (data === null) { toast('이 코드로 찾은 가계가 없어요. 다시 확인해 주세요'); return; }
    if (Object.keys(data).length > 0) {
      Object.assign(state, data);
      migrateCategoryNames(state);
      renderModule.renderAll();
    }
    showBadge('가계에 참여했어요');
    await renderModule.renderHouseholdSection();
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '참여'; }
  }
}

export async function leaveHouseholdUI() {
  const code = getCurrentHouseholdCode();
  if (!(await confirmDialog({ title: `공유 모드(${code})를 끝낼까요?`, body: '내 개인 데이터로 돌아가요.', ok: '끝내기' }))) return;
  await leaveHousehold();
  showBadge('공유를 끝냈어요');
  await renderModule.renderHouseholdSection();
}

export function copyHouseholdCode() {
  const code = getCurrentHouseholdCode();
  if (!code) return;
  navigator.clipboard?.writeText(code).then(() => showBadge('코드를 복사했어요'));
}

// ════════════════════════════════════════════════════════
// 즐겨찾기 템플릿
// ════════════════════════════════════════════════════════
export function renderLedgerTemplates() {
  const row = document.getElementById('ledger-templates-row');
  const chips = document.getElementById('ledger-templates-chips');
  if (!row || !chips) return;
  const templates = state.ledgerTemplates || [];
  if (!templates.length) { row.style.display = 'none'; return; }
  row.style.display = '';
  chips.innerHTML = templates.map(t => `
    <button class="template-chip" data-tpl-id="${escapeHtml(t.id)}" title="${escapeHtml(t.memo || t.category)}">
      <span style="font-size:.625rem;color:var(--text3)">${escapeHtml(t.category)}</span>
      <span style="font-size:var(--fs-caption);font-weight:700;font-family:var(--mono)">${fmtShort(t.amount)}</span>
      ${t.memo ? `<span style="font-size:.625rem;color:var(--text2);max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(t.memo)}</span>` : ''}
    </button>
  `).join('');
}

export function useTemplate(tplId) {
  const tpl = (state.ledgerTemplates || []).find(t => t.id === tplId);
  if (!tpl) return;
  _ledgerItemType = tpl.type || 'expense';
  _ledgerCategory = tpl.category;
  for (const [grp, cats] of Object.entries(LEDGER_CATEGORIES)) {
    if (cats.includes(tpl.category)) { _ledgerCatGroup = grp; break; }
  }
  const amtEl = document.getElementById('ledger-item-amount');
  const memoEl = document.getElementById('ledger-item-memo');
  if (amtEl) amtEl.value = tpl.amount || '';
  if (memoEl) memoEl.value = tpl.memo || '';
  _calcAmountStr = tpl.amount ? String(tpl.amount) : '';
  _ledgerItemTag = tpl.tag || null;
  _ledgerCardId = tpl.cardId || null;
  _renderTagButtons();
  _renderItemFormType();
}

export function saveCurrentAsTemplate() {
  const amtEl = document.getElementById('ledger-item-amount');
  const memoEl = document.getElementById('ledger-item-memo');
  const amount = parseInt(amtEl?.value || '0', 10);
  if (!amount || amount <= 0) { showBadge('금액을 먼저 입력하세요'); return; }
  if (!state.ledgerTemplates) state.ledgerTemplates = [];
  const isDupe = state.ledgerTemplates.some(t =>
    t.type === _ledgerItemType && t.category === _ledgerCategory && t.amount === amount
  );
  if (isDupe) { showBadge('이미 저장된 즐겨찾기예요'); return; }
  state.ledgerTemplates.push({
    id: uid(), type: _ledgerItemType, category: _ledgerCategory,
    amount, memo: memoEl?.value?.trim() || '', tag: _ledgerItemTag || null,
    cardId: _ledgerCardId || null,
  });
  save();
  renderLedgerTemplates();
  showBadge('즐겨찾기에 저장됐어요');
}

// ════════════════════════════════════════════════════════
// 영수증 OCR
// ════════════════════════════════════════════════════════
function _showOcrOverlay(dataUrl: string) {
  let ov = document.getElementById('ocr-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'ocr-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.82);z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px';
    document.body.appendChild(ov);
  }
  ov.innerHTML = `
    <img src="${dataUrl}" style="max-width:280px;max-height:360px;border-radius:12px;object-fit:contain;opacity:0.7;border:1px solid rgba(255,255,255,0.15)"/>
    <div style="display:flex;align-items:center;gap:10px;color:#fff">
      <div style="width:18px;height:18px;border:2px solid color-mix(in srgb, var(--accent) 60%, transparent);border-top-color:var(--accent2);border-radius:50%;animation:spin 0.8s linear infinite"></div>
      <span style="font-size:var(--fs-label);font-weight:600">영수증 분석 중…</span>
    </div>`;
}
function _hideOcrOverlay() {
  document.getElementById('ocr-overlay')?.remove();
}

export async function handleReceiptOCR(file) {
  if (!file) return;
  const { analyzeReceipt, hasGeminiKey } = await import('./ai');
  if (!hasGeminiKey()) {
    await confirmDialog({ title: 'Gemini API 키가 필요해요', body: '영수증을 읽으려면 설정에서 키를 먼저 넣어 주세요.', cancel: null });
    return;
  }

  const btn = document.getElementById('btn-receipt-ocr');
  const origText = btn?.innerHTML || '';

  try {
    // 이미지 미리보기 + 로딩 오버레이
    const dataUrl: string = await new Promise((res, rej) => {
      const reader = new FileReader();
      reader.onload = e => res(e.target.result as string);
      reader.onerror = rej;
      reader.readAsDataURL(file);
    });

    _showOcrOverlay(dataUrl);
    if (btn) btn.innerHTML = '<span class="imp-spin" aria-label="읽는 중"></span>';

    const base64 = dataUrl.split(',')[1];
    const result = await analyzeReceipt(base64, file.type || 'image/jpeg');

    if (result.amount > 0) {
      _calcAmountStr = String(result.amount);
      _updateCalcDisplay();
      const amtEl = document.getElementById('ledger-item-amount') as HTMLInputElement;
      if (amtEl) amtEl.value = String(result.amount);
    }
    if (result.memo) {
      const memoEl = document.getElementById('ledger-item-memo') as HTMLInputElement;
      if (memoEl) memoEl.value = result.memo;
    }
    // 날짜 자동 설정 (영수증에서 추출된 경우)
    if (result.date) {
      const dateEl = document.getElementById('ledger-item-date') as HTMLInputElement;
      if (dateEl) { dateEl.value = result.date; setLedgerItemDate(result.date); }
    }
    if (result.category) {
      for (const [grp, cats] of Object.entries(LEDGER_CATEGORIES)) {
        if (cats.some(c => result.category.includes(c) || c.includes(result.category))) {
          _ledgerCatGroup = grp;
          _ledgerCategory = cats.find(c => result.category.includes(c) || c.includes(result.category)) || cats[0];
          break;
        }
      }
      _renderItemFormType();
    }

    const filled = [result.amount > 0 ? '금액' : '', result.memo ? '메모' : '', result.date ? '날짜' : ''].filter(Boolean);
    if (filled.length) {
      const last = filled[filled.length - 1];
      toast(`영수증에서 ${filled.join(', ')}${josa(last, '을', '를').slice(last.length)} 채웠어요`);
    } else toast('영수증에서 금액을 찾지 못했어요. 직접 적어 주세요');
  } catch {
    toast('영수증을 읽지 못했어요. 밝은 곳에서 다시 찍어 주세요');
  } finally {
    _hideOcrOverlay();
    if (btn) btn.innerHTML = origText;
  }
}

// 메모 자동완성 칩 클릭 시 폼에 적용
export function applyMemoSuggestion({ memo, category, type }) {
  const memoEl = document.getElementById('ledger-item-memo');
  if (memoEl) memoEl.value = memo;

  if (type && type !== _ledgerItemType) {
    _ledgerItemType = type;
    _renderItemFormType();
  }
  if (category) {
    if (type === 'income') {
      if (LEDGER_INCOME_CATEGORIES.includes(category)) _ledgerCategory = category;
    } else {
      for (const [grp, cats] of Object.entries(LEDGER_CATEGORIES)) {
        if (cats.includes(category)) {
          _ledgerCatGroup = grp;
          _ledgerCategory = category;
          break;
        }
      }
    }
    _renderItemFormType();
  }

  // 추천 패널 닫기
  const sug = document.getElementById('memo-suggestions');
  if (sug) sug.innerHTML = '';
}
