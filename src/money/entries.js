// ════════════════════════════════════════════════════════
// money/entries.js — 고정 지출, 카드 관리
// ════════════════════════════════════════════════════════
import { CAT_COLORS, FIXED_SAVING_CAT } from '../config';
import { showUndo } from './undoToast';
import { renderAll } from './all';
import { renderFixedReview } from './fixedReview';
import { matchEntries, fixedToCount } from '../fixedSync';
import { today, yyyymm, p2, fmtFull, fmtShort, fmtSigned, escapeHtml, josa } from '../utils';
import { subsSummaryCard } from './subsSheet';
import { state, save } from '../state';
import { getCards } from '../forecast';
import { cardPerf } from '../cardPerf';
import { cardLimitNow, limitText } from '../cardLimit';
import { cardTaxSpend, cardTaxDeduction, projectYear, cardTaxTip } from '../cardTax';
import { emptyState } from '../emptyState';

let _entryFilter = '전체';

// ════════════════════════════════════════════════════════
// 수입/지출 목록
// ════════════════════════════════════════════════════════
export function setEntryFilter(filter, btn) {
  _entryFilter = filter;
  document
    .querySelectorAll('#page-entries .filter-tab')
    .forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  renderEntries();
}

export function renderSubscriptionRadar() {
  const el = document.getElementById('subscription-radar');
  if (!el) return;
  el.innerHTML = subsSummaryCard();
}

export function renderEntries() {
  renderSubscriptionRadar();
  renderFixedReview();
  const container = document.getElementById('entries-list');
  if (!container) return;

  // ── 수입지출 요약 헤더 ─────────────────────────────────
  const summaryBar = document.getElementById('entries-summary-bar');
  if (summaryBar) {
    const mIncome = state.entries
      .filter((e) => e.type === 'income' && e.repeat === '매월')
      .reduce((s, e) => s + e.amount, 0);
    // 적금 같은 '저축'은 쓴 돈이 아니라 따로 보여 준다 (앱 전체 지출, 저축률과 같은 기준)
    const mExpense = state.entries
      .filter((e) => e.type === 'expense' && e.repeat === '매월' && e.category !== FIXED_SAVING_CAT)
      .reduce((s, e) => s + e.amount, 0);
    const mSaving = state.entries
      .filter((e) => e.type === 'expense' && e.repeat === '매월' && e.category === FIXED_SAVING_CAT)
      .reduce((s, e) => s + e.amount, 0);
    const netFlow = mIncome - mExpense;
    summaryBar.innerHTML = `
      <div class="entries-summary-item">
        <div class="entries-summary-label">총 항목</div>
        <div class="entries-summary-value">${state.entries.length}<span style="font-size:var(--fs-micro);color:var(--text3)">개</span></div>
      </div>
      <div class="entries-summary-item">
        <div class="entries-summary-label">월 수입</div>
        <div class="entries-summary-value" style="color:var(--green2)">${fmtShort(mIncome)}</div>
      </div>
      <div class="entries-summary-item">
        <div class="entries-summary-label">월 지출</div>
        <div class="entries-summary-value" style="color:var(--red2)">${fmtShort(mExpense)}</div>
        ${mSaving > 0 ? `<div style="font-size:var(--fs-micro);color:var(--text3)">저축 ${fmtShort(mSaving)} 따로</div>` : ''}
      </div>
      <div class="entries-summary-item">
        <div class="entries-summary-label">남는 돈</div>
        <div class="entries-summary-value" style="color:${netFlow >= 0 ? 'var(--green2)' : 'var(--red2)'}">${fmtSigned(netFlow)}</div>
      </div>
    `;
    summaryBar.style.display = 'flex';
  }

  let entries = [...state.entries];

  if (_entryFilter === '수입') {
    entries = entries.filter((e) => e.type === 'income');
  } else if (_entryFilter === '지출') {
    entries = entries.filter((e) => e.type === 'expense' && e.category !== '할부');
  } else if (_entryFilter === '할부') {
    entries = entries.filter((e) => e.category === '할부');
  }

  if (!entries.length) {
    container.innerHTML = `${emptyState({ icon: `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/>
        </svg>`, title: '아직 고정 항목이 없어요', body: '월급, 구독, 보험처럼 매달 반복되는 수입과 지출을 여기에 등록하세요' })}`;
    return;
  }

  const todayYm = yyyymm(today());

  entries.sort(
    (a, b) =>
      (a.type === 'income' ? 0 : a.category === '할부' ? 2 : 1) -
        (b.type === 'income' ? 0 : b.category === '할부' ? 2 : 1) ||
      (a.day || 0) - (b.day || 0)
  );

  let html = '';
  let lastGroup = '';
  // 이번 달 실제로 들어오고 나간 기록 (가계부와 짝지음)
  const t0 = today();
  const curMk = `${t0.getFullYear()}-${p2(t0.getMonth() + 1)}`;
  const matched = matchEntries(state.ledgerData || {}, state.entries || [], t0, 2);

  for (const e of entries) {
    const group = e.type === 'income' ? '▲ 수입' : e.category === '할부' ? '할부' : '▼ 지출';

    if (group !== lastGroup) {
      html += `<div class="entry-group-label">${group}</div>`;
      lastGroup = group;
    }

    const isEnded = e.endMonth && parseInt(e.endMonth, 10) < todayYm;
    const cardInfo = e.card ? getCards().find(c => c.id === e.card || c.name === e.card) : null;
    const amtClass = e.type === 'income' ? 'income' : e.category === '할부' ? 'halbu-h' : 'expense';
    const cardBadge = cardInfo
      ? `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 7px;border-radius:6px;font-size:var(--fs-micro);font-weight:800;background:${cardInfo.color}22;color:${cardInfo.color};border:1px solid ${cardInfo.color}44;vertical-align:middle">${escapeHtml(cardInfo.name)} ${cardInfo.type === 'debit' ? '체크' : `${cardInfo.payDay}일`}</span>`
      : (e.card ? `<span style="display:inline-flex;align-items:center;gap:3px;padding:2px 7px;border-radius:6px;font-size:var(--fs-micro);font-weight:800;background:rgba(100,116,139,0.15);color:var(--text3);vertical-align:middle">${escapeHtml(e.card)}</span>` : '');

    const endMonthStr = escapeHtml(String(e.endMonth || ''));
    const endMonthLabel = endMonthStr.length === 6
      ? `~${endMonthStr.slice(0, 4)}/${endMonthStr.slice(4)}`
      : `~${endMonthStr}`;
    const endBadge = e.endMonth
      ? `<span class="badge ${isEnded ? 'ended' : 'halbu'}">${isEnded ? '종료' : endMonthLabel}</span>`
      : '';

    const repeatInfo = e.repeat === '매월' ? `매월 ${e.day}일` : e.repeat === '1회성' ? escapeHtml(e.date) : e.repeat === '매년' ? yearlyLabel(e.date) : '격주';
    const got = e.repeat === '매월' ? (matched.get(e.id) || []).find((o) => o.month === curMk) : null;
    const gotBadge = got
      ? `<span class="entry-got">${+got.dk.slice(5, 7)}/${+got.dk.slice(8, 10)} ${e.type === 'income' ? '들어옴' : '나감'}${got.amount !== e.amount ? ` ${fmtShort(got.amount)}` : ''}</span>`
      : '';

    html += `
      <div class="entry-item" data-id="${e.id}" role="button" tabindex="0" style="${isEnded ? 'opacity:0.45' : ''}">
        <div class="entry-left">
          <div class="entry-dot" style="background:${CAT_COLORS[e.category] || 'var(--k5t)'};color:${CAT_COLORS[e.category] || 'var(--k5t)'}"></div>
          <div class="entry-info">
            <div class="entry-name">${escapeHtml(e.name)}</div>
            <div class="entry-meta">${escapeHtml(e.category)}, ${repeatInfo} ${cardBadge} ${endBadge} ${gotBadge}</div>
          </div>
        </div>
        <div class="entry-right">
          <span class="entry-amount ${amtClass}">${e.type === 'income' ? '+' : '\u2212'}${fmtFull(e.amount)}</span>
          <button type="button" class="icon-btn del" data-id="${e.id}" aria-label="${escapeHtml(e.name)} 지우기">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  // 기타지출로 넣어 둔 적금, 청약은 '저축'으로 바꾸면 지출과 저축률이 맞게 나온다
  const savers = savingLike();
  const hint = savers.length && _entryFilter !== '수입' ? `
    <div class="recat-note" style="margin-bottom:12px">
      <span class="recat-txt"><b>${escapeHtml(savers.length > 1 ? `${savers[0].name} 외 ${savers.length - 1}개는` : josa(savers[0].name, '은', '는'))}</b> 모으는 돈이에요<small>분류를 저축으로 바꾸면 지출에서 빠지고 저축률이 맞게 나와요</small></span>
      <button type="button" class="btn btn-ghost recat-btn" data-saving-fix>저축으로</button>
    </div>` : '';
  container.innerHTML = hint + html;
  const fix = container.querySelector('[data-saving-fix]');
  if (fix) fix.onclick = () => {
    const ids = new Set(savers.map((e) => e.id));
    const before = savers.map((e) => [e.id, e.category]);
    for (const e of state.entries) if (ids.has(e.id)) e.category = FIXED_SAVING_CAT;
    const done = () => { save(); renderAll(); };
    done();
    showUndo(`${ids.size}개를 저축으로 바꿨어요`, () => {
      const m = new Map(before);
      for (const e of state.entries) if (m.has(e.id)) e.category = m.get(e.id);
      done();
    });
  };
}

/** 이름으로 보아 적금, 청약, 연금 같은 모으는 돈인데 분류가 저축이 아닌 고정 지출 */
function savingLike() {
  return (state.entries || []).filter((e) => e.type === 'expense' && e.category !== FIXED_SAVING_CAT && e.category !== '할부' && e.category !== '보험'
    && /적금|저축|청약|연금저축|IRP|ISA|펀드|투자|비상금|모으기/.test(String(e.name || '')));
}

// ════════════════════════════════════════════════════════
// 카드 탭
// ════════════════════════════════════════════════════════
export function renderCards() {
  renderCardDefs();
  renderCardTax();
  renderCardMonths();
}

// ── 연말정산 카드 공제 어림 ──
let _taxEdit = false;
/** 매년 항목의 날짜 표시: 2026-03-15 → 매년 3월 15일 */
const yearlyLabel = (date) => {
  const m = String(date || '').match(/^\d{4}-(\d{2})-(\d{2})/);
  return m ? `매년 ${Number(m[1])}월 ${Number(m[2])}일` : '매년';
};
const _won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;

export function renderCardTax() {
  const el = document.getElementById('card-tax');
  if (!el) return;
  const cards = getCards();
  if (!cards.length) { el.hidden = true; return; }
  el.hidden = false;
  const pay = Number(state.taxPay) || 0;
  const head = '<div class="card-title" style="margin:0">연말정산 카드 공제</div>';
  if (!pay || _taxEdit) {
    el.innerHTML = `<div class="tax-head">${head}</div>
      <p class="tax-note">올해 총급여(세전 연봉)를 넣으면 카드로 쓴 돈으로 소득공제를 얼마 받을지 어림해요. 이 기기와 내 계정에만 저장돼요.</p>
      <form class="tax-form" id="tax-pay-form">
        <label class="tax-pay-label">총급여<span class="tax-pay-in"><input id="tax-pay" type="number" inputmode="numeric" min="0" max="1000000" step="1" placeholder="예: 4000" value="${pay ? Math.round(pay / 10000) : ''}"><span>만원</span></span></label>
        <button class="btn btn-primary" type="submit">계산하기</button>
        ${pay ? '<button class="btn btn-ghost" type="button" id="tax-pay-clear">지우기</button>' : ''}
      </form>`;
    el.querySelector('#tax-pay-form')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = Number(el.querySelector('#tax-pay')?.value);
      if (!(v > 0 && v <= 1000000)) return;
      state.taxPay = Math.round(v) * 10000;
      _taxEdit = false;
      save();
      renderCardTax();
    });
    el.querySelector('#tax-pay-clear')?.addEventListener('click', () => {
      state.taxPay = 0;
      _taxEdit = false;
      save();
      renderCardTax();
    });
    return;
  }
  const t = today();
  const dk = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
  const spend = cardTaxSpend(state.ledgerData, state.entries, cards, t.getFullYear(), dk, pay);
  const r = cardTaxDeduction(pay, spend);
  const proj = projectYear(spend, t);
  const pr = proj ? cardTaxDeduction(pay, proj) : null;
  const pct = r.threshold ? Math.min(100, Math.round((r.total / r.threshold) * 100)) : 100;
  const rows = [
    ['신용카드', spend.credit, '15%'],
    ['체크카드', spend.debit, '30%'],
    ['대중교통', spend.transit, '40%'],
    ['도서, 공연', spend.culture, '30%'],
  ].filter(([, v], i) => i < 2 || v > 0)
    .map(([k, v, rate]) => `<div class="tax-row"><span>${k} <em>${rate}</em></span><b>${_won(v)}</b></div>`).join('');
  el.innerHTML = `<div class="tax-head">${head}<button class="hl-link tax-edit" type="button" id="tax-pay-edit">총급여 ${fmtShort(pay)}</button></div>
    <div class="tax-sub">${t.getFullYear()}년 1월 1일부터 오늘까지 카드로 쓴 돈</div>
    ${rows}
    <div class="card-perf${r.toThreshold ? '' : ' done'}">
      <div class="cp-top"><span>공제 문턱 (총급여의 25%)</span><b>${fmtShort(r.total)} / ${fmtShort(r.threshold)}</b></div>
      <div class="cp-bar"><i style="width:${pct}%"></i></div>
      <div class="cp-msg">${r.toThreshold ? `${fmtShort(r.toThreshold)} 더 써야 공제가 시작돼요` : '문턱을 넘었어요'}</div>
    </div>
    <div class="tax-result"><span>지금까지 공제</span><b>${_won(r.deduction)}</b></div>
    ${r.deduction ? `<div class="tax-sub">세금으로는 대략 ${_won(r.saved)} 덜 내요 (세율 약 ${Math.round(r.marginal * 1000) / 10}%로 어림)</div>` : ''}
    ${pr ? `<div class="tax-result proj"><span>이 속도로 연말까지 쓰면</span><b>${_won(pr.deduction)}</b></div>` : ''}
    <div class="tax-tip">${pr ? cardTaxTip(pr, r) : cardTaxTip(r)}</div>
    <p class="tax-note">가계부에 카드로 적은 지출과 카드 고정 지출로 어림한 값이에요. 세금, 보험, 공과금, 관리비, 통신 요금은 공제 대상이 아니라 뺐어요. 현금영수증, 전통시장, 작년보다 더 쓴 몫 추가 공제는 넣지 않았고, 낸 세금보다 더 돌려받지는 못해요.</p>`;
  el.querySelector('#tax-pay-edit')?.addEventListener('click', () => { _taxEdit = true; renderCardTax(); });
}

/** 카드 정의 목록 렌더 */
export function renderCardDefs() {
  const el = document.getElementById('card-defs-list');
  if (!el) return;
  const cards = getCards();
  if (!cards.length) {
    el.innerHTML = '<div class="empty-state" style="padding:10px 0">등록한 카드가 없어요</div>';
    return;
  }
  el.innerHTML = cards.map(card => `
    <div class="card-def-row" data-card-id="${escapeHtml(card.id)}">
      <div class="card-def-dot" style="background:${escapeHtml(card.color)}"></div>
      <div style="flex:1">
        <div style="font-size:var(--fs-label);font-weight:700;color:var(--text)">${escapeHtml(card.name)}</div>
        <div style="font-size:var(--fs-micro);color:var(--text3)">${card.type === 'debit' ? '체크카드, 쓰는 날 바로 빠져요' : `신용카드, 매월 ${card.payDay}일 결제`}${card.use ? `, ${escapeHtml(card.use)}` : ''}</div>
        ${_limitHtml(card)}${_perfHtml(card)}
      </div>
      <button class="icon-btn edit card-def-edit-btn" data-id="${escapeHtml(card.id)}" title="수정">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4z"/></svg>
      </button>
      <button class="icon-btn delete card-def-del-btn" data-id="${escapeHtml(card.id)}" title="삭제">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
      </button>
    </div>
  `).join('');
}

/** 내가 정한 한도 막대 */
function _limitHtml(card) {
  const m = cardLimitNow(card, getCards(), state.entries, state.ledgerData, today());
  if (!m) return '';
  return `<div class="card-perf lim-${m.state}">
      <div class="cp-top"><span>이번 달 한도</span><b>${fmtShort(m.spent)} / ${fmtShort(m.limit)}</b></div>
      <div class="cp-bar"><i style="width:${Math.min(100, m.pct)}%"></i></div>
      <div class="cp-msg">${limitText(m, fmtShort)}</div>
    </div>`;
}

/** 카드 실적 막대: 이번 달 이 카드로 쓴 돈 / 실적 조건 */
function _perfHtml(card) {
  const p = cardPerf(card, state.entries, state.ledgerData, today());
  if (!p) return '';
  const msg = p.done
    ? '이번 달 실적을 채웠어요'
    : p.pace >= p.goal
      ? `${fmtShort(p.left)} 더 쓰면 채워요. 지금 속도면 채울 것 같아요`
      : `${fmtShort(p.left)} 더 써야 해요. ${p.daysLeft}일 남았어요`;
  return `<div class="card-perf${p.done ? ' done' : ''}">
      <div class="cp-top"><span>이번 달 실적</span><b>${fmtShort(p.spent)} / ${fmtShort(p.goal)}</b></div>
      <div class="cp-bar"><i style="width:${p.pct}%"></i></div>
      <div class="cp-msg">${msg}</div>
    </div>`;
}

export function renderCardMonths() {
  const t = today();
  const cards = getCards();
  let html = '';

  for (let i = -1; i <= 12; i++) {
    const d = new Date(t.getFullYear(), t.getMonth() + i, 1);
    const ym = String(yyyymm(d));
    const ymDash = `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
    const m = d.getMonth() + 1;
    const cd = state.cardData[ym] || {};
    const isCurrent = d.getFullYear() === t.getFullYear() && m === t.getMonth() + 1;

    // 고정항목 합산: 그 달에 실제로 나가는 것만 (시작 달 전, 1회성, 격주 횟수, 이미 카드 기록으로 들어온 달은 기록 쪽에서 센다)
    const fixedByCard = {};
    const countFixed = fixedToCount(state.entries, state.ledgerData, yyyymm(d));
    // 1회성은 앞으로 쓸 계획일 때만 그 달 카드값에 (쓰고 나면 가계부 기록으로 센다)
    const todayKey = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
    for (const e of state.entries || []) {
      if (e.repeat === '1회성' && e.date && String(e.date).slice(0, 7) === ymDash && String(e.date).slice(0, 10) > todayKey) countFixed.push(e);
    }
    for (const card of cards) {
      fixedByCard[card.id] = countFixed
        .filter(e => e.type === 'expense' && e.card === card.id)
        .reduce((s, e) => s + Number(e.amount || 0), 0);
    }

    // 가계부에서 카드별 사용액 집계
    const ledgerByCard = {};
    for (const card of cards) {
      let ledgerSum = 0;
      for (const [dk, items] of Object.entries(state.ledgerData || {})) {
        if (!dk.startsWith(ymDash)) continue;
        for (const item of items) {
          if (item.type === 'expense' && item.cardId === card.id && !item.acct) {
            ledgerSum += item.amount;
          }
        }
      }
      ledgerByCard[card.id] = ledgerSum;
    }

    const totalFixed = Object.values(fixedByCard).reduce((a, b) => a + b, 0);
    // 적어 둔 카드값은 가계부 카드 기록을 포함한 금액 (합계에서 두 번 세지 않는다)
    const grandTotal = totalFixed + cards.reduce((s, c) => s + Math.max(Number(cd[c.id] || 0), ledgerByCard[c.id] || 0), 0);

    const cardInputs = cards.map(card => {
      const varAmt = cd[card.id] || 0;
      const fixedAmt = fixedByCard[card.id] || 0;
      const ledgerAmt = ledgerByCard[card.id] || 0;
      const totalCard = fixedAmt + Math.max(Number(varAmt) || 0, ledgerAmt);
      return `
        <div style="margin-bottom:12px">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:5px">
            <div style="width:8px;height:8px;border-radius:50%;background:${escapeHtml(card.color)};flex-shrink:0"></div>
            <div style="font-size:var(--fs-caption);font-weight:700;color:var(--text2)">${escapeHtml(card.name)} <span style="font-weight:400;color:var(--text3)">(${card.type === 'debit' ? '체크' : `${card.payDay}일`})</span></div>
            ${totalCard > 0 ? `<span style="margin-left:auto;font-size:var(--fs-caption);font-weight:800;font-family:var(--mono);color:var(--text)">\u2212${fmtShort(totalCard)}</span>` : ''}
          </div>
          ${fixedAmt > 0 ? `<div style="font-size:var(--fs-micro);color:var(--text3);margin-bottom:3px;padding-left:14px">고정 자동합산: <span style="color:var(--accent2);font-weight:700">${fmtShort(fixedAmt)}</span></div>` : ''}
          ${ledgerAmt > 0 ? `<div style="font-size:var(--fs-micro);color:var(--green2);margin-bottom:3px;padding-left:14px;font-weight:700">가계부 기록: ${fmtShort(ledgerAmt)}</div>` : ''}
          <div style="font-size:var(--fs-micro);color:var(--text3);margin-bottom:3px;padding-left:14px">이번 달 카드값 (가계부 기록 포함)</div>
          <input class="card-num-input" type="number" value="${varAmt || ''}" placeholder="0" inputmode="numeric"
            data-ym="${ym}" data-card="${escapeHtml(card.id)}"
            style="border-color:${escapeHtml(card.color)};border-width:1.5px">
        </div>
      `;
    }).join('');

    html += `
      <div class="card-month-item ${isCurrent ? 'current' : ''}">
        <div class="card-month-header">
          <span class="card-month-label">${d.getFullYear()}년 ${m}월 ${isCurrent ? '<span style="font-size:var(--fs-micro);color:var(--accent2)">(이번 달)</span>' : ''}</span>
          <span class="card-month-total">${grandTotal > 0 ? '\u2212' + fmtShort(grandTotal) : '-'}</span>
        </div>
        <div class="card-inputs" style="flex-direction:column">
          ${cardInputs}
        </div>
      </div>
    `;
  }

  const el = document.getElementById('card-months-list');
  if (el) el.innerHTML = html;
}
