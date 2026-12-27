// ════════════════════════════════════════════════════════
// money/importSheet.js — 은행 내역, 결제 문자 불러오기 화면
//  고르기 → 확인(분류 고치기, 고정 항목, 잔고 맞추기) → 완료(되돌리기)
// 모든 처리는 기기 안에서만 한다. 파일은 어디에도 보내지 않는다.
// ════════════════════════════════════════════════════════
import { state, save, syncLedgerToBalance, cardPrepaidNow, ledgerDayRaw, syncCardAuto } from '../state';
import { thisStartMonth } from '../fixedSync';
import { uid, escapeHtml as esc, fmtFull, fmtShort, openSheet, closeSheet, showBadge, isPastOrToday } from '../utils';
import { LEDGER_CATEGORIES, LEDGER_INCOME_CATEGORIES } from '../config';
import { icon, catIcon } from './icons';
import { renderAll } from './all';
import { setLedgerCard } from './ledger';
import { buildForecast, getCards } from '../forecast';
import { guessStatementCard } from '../cardLimit';
import { ledgerAsset, accountAssets, markSelfTransfers, ledgerOnly, ASSET_TYPES } from '../assets';
import {
  bytesToRows, rowsToTransactions, parseMessages, buildImportPlan, entryCategoryFor, ImportError, cardForIssuer, cardIssuer, issuerIn, merchantKey,
} from '../bankImport';

const SHEET_ID = 'import-sheet';
const PAGE = 200;

let ui = {
  step: 'pick', // pick | review | done
  mode: 'file', // file | text
  plan: null,
  filter: 'all', // all | check | dup
  shown: PAGE,
  syncBalance: false,
  // 어느 통장 내역인가: '' 가계부 통장, 자산 ID, 'new' 새 통장, 'card' 신용카드 명세서
  acct: '',
  newAcctName: '',
  // 명세서가 어느 카드인가: 카드 id, 'new' 새 카드, '' 모름
  card: '',
  newCardName: '',
  recurPick: new Set(),
  pickerFor: -1,
  result: null,
  busy: false,
  fileName: '',
  // 비밀번호가 걸린 PDF: 다시 고르지 않도록 바이트를 잠깐 들고 있는다
  pdf: null, // { bytes, name, wrong }
};

// 카드 폼의 색과 같다
const CARD_COLORS = ['#3b82f6', '#f97316', '#10b981', '#8b5cf6', '#ef4444', '#f59e0b', '#ec4899', '#6b7280'];

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const dLabel = (dk) => {
  const d = new Date(`${dk}T00:00:00`);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
};
const shortDate = (dk) => { const [, m, d] = dk.split('-'); return `${+m}월 ${+d}일`; };

function ensureSheet() {
  if (document.getElementById(SHEET_ID)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay';
  el.id = SHEET_ID;
  el.innerHTML = `
    <div class="sheet-panel imp-panel" role="dialog" aria-modal="true" aria-labelledby="imp-title">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <button type="button" class="imp-icon-btn" data-imp="back" aria-label="뒤로">${icon('chev', 20)}</button>
        <h2 id="imp-title">내역 불러오기</h2>
        <button type="button" class="imp-icon-btn" data-imp="close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body" id="imp-body"></div>
      <footer class="imp-foot" id="imp-foot"></footer>
      <div class="imp-picker" id="imp-picker" hidden></div>
      <input type="file" id="imp-file" accept=".csv,.xlsx,.xls,.pdf,.txt,.html,.htm,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" hidden>
    </div>`;
  document.body.appendChild(el);

  el.addEventListener('click', onClick);
  el.addEventListener('change', onChange);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'imp-pass' && !e.isComposing) { e.preventDefault(); openPdf(); }
  });
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  const drop = (e) => { e.preventDefault(); };
  el.addEventListener('dragover', drop);
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (f && ui.step === 'pick') readFile(f);
  });
}

export function openImportSheet(mode = 'file') {
  ensureSheet();
  ui = { ...ui, step: 'pick', mode, plan: null, filter: 'all', shown: PAGE, recurPick: new Set(), pickerFor: -1, result: null, busy: false, fileName: '' };
  render();
  openSheet(SHEET_ID);
}

function close() {
  closeSheet(SHEET_ID);
}

// ── 그리기 ──────────────────────────────────────────

function render() {
  const body = document.getElementById('imp-body');
  const foot = document.getElementById('imp-foot');
  const back = document.querySelector('#import-sheet [data-imp="back"]');
  const title = document.getElementById('imp-title');
  if (!body || !foot) return;
  back.style.visibility = ui.step === 'review' ? 'visible' : 'hidden';
  title.textContent = ui.step === 'review' ? '가져올 내역 확인' : ui.step === 'done' ? '불러오기 완료' : '내역 불러오기';
  document.getElementById('imp-picker').hidden = true;

  if (ui.step === 'pick') { body.innerHTML = pickHtml(); foot.innerHTML = pickFoot(); }
  else if (ui.step === 'review') { body.innerHTML = reviewHtml(); foot.innerHTML = reviewFoot(); }
  else { body.innerHTML = doneHtml(); foot.innerHTML = doneFoot(); }
  body.scrollTop = 0;
}

function pickHtml() {
  return `
    <div class="imp-seg" role="tablist">
      <button type="button" role="tab" class="${ui.mode === 'file' ? 'on' : ''}" aria-selected="${ui.mode === 'file'}" data-imp="mode" data-mode="file">${icon('file', 16)}파일로</button>
      <button type="button" role="tab" class="${ui.mode === 'text' ? 'on' : ''}" aria-selected="${ui.mode === 'text'}" data-imp="mode" data-mode="text">${icon('message', 16)}결제 문자로</button>
    </div>
    ${ui.mode === 'file' && ui.pdf ? pdfPassHtml() : ui.mode === 'file' ? `
      <button type="button" class="imp-drop${ui.busy ? ' busy' : ''}" data-imp="choose" ${ui.busy ? 'disabled' : ''}>
        <span class="imp-drop-ic">${ui.busy ? '<span class="imp-spin"></span>' : icon('upload', 26)}</span>
        <b>${ui.busy ? '읽는 중이에요' : '거래내역 파일 고르기'}</b>
        <span>${ui.busy ? esc(ui.fileName) : '은행, 카드사에서 받은 엑셀, CSV, PDF'}</span>
      </button>
      <ol class="imp-steps">
        <li><span>1</span><p>은행 앱이나 인터넷뱅킹에서 <b>거래내역 조회</b>로 가요.</p></li>
        <li><span>2</span><p>기간을 고르고 <b>엑셀 저장</b>, <b>PDF 저장</b>, <b>내려받기</b> 중 하나를 눌러요.</p></li>
        <li><span>3</span><p>받은 파일을 여기서 고르면 분류까지 알아서 해 드려요. 카드사 이용내역도 돼요.</p></li>
      </ol>` : `
      <textarea id="imp-text" class="imp-text" rows="9" placeholder="카드 승인 문자나 입출금 알림을 그대로 붙여넣어요. 여러 개를 한 번에 넣어도 돼요.

예) 스타벅스 5,600
예) [Web발신] 신한카드 승인 12,500원 11/28 14:22 김밥천국"></textarea>`}
    <p class="imp-privacy">${icon('shield', 15)}파일과 문자는 이 기기 안에서만 읽어요. 어디에도 올라가지 않아요.</p>`;
}

function pdfPassHtml() {
  return `
    <div class="imp-pass">
      <span class="imp-drop-ic">${icon('shield', 24)}</span>
      <b>비밀번호가 걸린 PDF예요</b>
      <span class="imp-pass-name">${esc(ui.pdf.name)}</span>
      <p>은행이 정한 비밀번호를 넣어 주세요. 보통 <b>생년월일 6자리</b>예요. 비밀번호는 저장하지 않아요.</p>
      <input type="password" id="imp-pass" class="imp-text imp-pass-input" inputmode="text" autocomplete="off"
        placeholder="비밀번호" aria-label="PDF 비밀번호" aria-invalid="${ui.pdf.wrong}" ${ui.busy ? 'disabled' : ''}>
      ${ui.pdf.wrong ? '<em class="imp-pass-err" role="alert">비밀번호가 맞지 않아요. 다시 넣어 주세요</em>' : ''}
    </div>`;
}

function pickFoot() {
  if (ui.mode === 'file' && ui.pdf) {
    return `<div class="imp-foot-row">
      <button type="button" class="imp-ghost" data-imp="pdf-cancel" ${ui.busy ? 'disabled' : ''}>다른 파일</button>
      <button type="button" class="imp-primary" data-imp="pdf-open" ${ui.busy ? 'disabled' : ''}>${ui.busy ? '여는 중이에요' : '열기'}</button>
    </div>`;
  }
  if (ui.mode === 'file') return '';
  return '<button type="button" class="imp-primary" data-imp="read-text">내용 읽기</button>';
}

function included() { return ui.plan.rows.filter((r) => r.include); }

function reviewHtml() {
  const { plan } = ui;
  const rows = plan.rows;
  const inc = included();
  const sumIn = inc.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0);
  const sumOut = inc.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
  const dups = rows.filter((r) => r.duplicate).length;
  const check = rows.filter((r) => r.catSource === 'default' && !r.duplicate).length;
  const auto = rows.filter((r) => r.catSource !== 'default' && !r.duplicate).length;

  const period = plan.from === plan.to ? shortDate(plan.from) : `${shortDate(plan.from)} ~ ${shortDate(plan.to)}`;
  const target = acctTarget();
  const curBal = target ? Number(target.amount) || 0 : state.balance;
  const showBal = ui.acct !== 'card' && plan.latestBalance != null && (ui.acct === 'new' || plan.latestBalance !== curBal);
  const balWho = ui.acct === 'new' ? `새 통장 금액을` : target ? `${esc(target.name)} 금액을` : '잔고를';

  const list = rows.map((r, i) => ({ r, i })).filter(({ r }) =>
    ui.filter === 'all' ? true : ui.filter === 'dup' ? r.duplicate : r.catSource === 'default' && !r.duplicate);
  // 최신 날짜가 위로
  list.reverse();
  const visible = list.slice(0, ui.shown);
  let lastDate = '';
  const items = visible.map(({ r, i }) => {
    const head = r.date !== lastDate ? `<li class="imp-date">${dLabel(r.date)}</li>` : '';
    lastDate = r.date;
    const sub = [r.time, r.note].filter(Boolean).join(', ');
    return `${head}<li class="imp-row${r.include ? '' : ' off'}${r.duplicate ? ' dup' : ''}">
      <label class="imp-check"><input type="checkbox" data-imp="row" data-i="${i}" ${r.include ? 'checked' : ''} aria-label="${esc(r.desc)} 넣기"><span></span></label>
      <span class="imp-ic">${catIcon(r.category, r.desc, r.type, 18)}</span>
      <span class="imp-main"><b>${esc(r.desc)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
      <span class="imp-side">
        <span class="imp-amt ${r.type}">${r.type === 'income' ? '+' : '\u2212'}${fmtFull(r.amount)}</span>
        <button type="button" class="imp-cat${r.catSource === 'default' ? ' guess' : ''}" data-imp="cat" data-i="${i}">${esc(r.category)}${icon('chev', 12)}</button>
      </span>
    </li>`;
  }).join('');

  return `
    <section class="imp-summary">
      <div class="imp-sum-top"><span>${period}</span><b>${rows.length}건</b></div>
      <div class="imp-sum-grid">
        <div><span>넣을 수입</span><b class="pos">+${fmtShort(sumIn)}</b></div>
        <div><span>넣을 지출</span><b class="neg">\u2212${fmtShort(sumOut)}</b></div>
      </div>
      <p class="imp-sum-note">${icon('sparkle', 14)}${auto}건은 알아서 분류했어요${check ? `, ${check}건은 확인해 주세요` : ''}${dups ? `. 이미 기록된 ${dups}건은 빼 뒀어요` : ''}.</p>
    </section>

    ${acctHtml()}

    ${showBal ? `
    <label class="imp-opt">
      <span class="imp-opt-ic">${icon('wallet', 18)}</span>
      <span class="imp-opt-main"><b>${balWho} ${fmtFull(plan.latestBalance)}으로 맞추기</b><small>${ui.syncBalance ? '파일의 마지막 잔액이에요' : '끄면 가져온 내역만큼 지금 금액에서 더하고 빼요'}. ${ui.acct === 'new' ? '' : `지금은 ${fmtFull(curBal)}`}</small></span>
      <span class="imp-switch"><input type="checkbox" data-imp="sync" ${ui.syncBalance ? 'checked' : ''}><span></span></span>
    </label>` : ''}

    ${plan.recurring.length ? `
    <section class="imp-recur">
      <div class="imp-sec-head"><b>${icon('repeat', 16)}매달 반복되는 항목 같아요</b><small>고정 항목에 넣으면 잔고 예측에 반영돼요</small></div>
      <ul>${plan.recurring.map((s, k) => `
        <li><label>
          <span class="imp-check"><input type="checkbox" data-imp="recur" data-k="${k}" ${ui.recurPick.has(k) ? 'checked' : ''}><span></span></span>
          <span class="imp-main"><b>${esc(s.name)}</b><small>매월 ${s.day}일, ${s.months}개월 동안</small></span>
          <span class="imp-amt ${s.type}">${s.type === 'income' ? '+' : '\u2212'}${fmtFull(s.amount)}</span>
        </label></li>`).join('')}</ul>
    </section>` : ''}

    <div class="imp-filter" role="tablist">
      <button type="button" class="${ui.filter === 'all' ? 'on' : ''}" data-imp="filter" data-f="all">전체 ${rows.length}</button>
      ${check ? `<button type="button" class="${ui.filter === 'check' ? 'on' : ''}" data-imp="filter" data-f="check">확인 필요 ${check}</button>` : ''}
      ${dups ? `<button type="button" class="${ui.filter === 'dup' ? 'on' : ''}" data-imp="filter" data-f="dup">이미 기록됨 ${dups}</button>` : ''}
      <button type="button" class="imp-filter-all" data-imp="toggle-all">${list.every(({ r }) => r.include) ? '모두 빼기' : '모두 넣기'}</button>
    </div>
    <ul class="imp-list">${items || '<li class="imp-empty">해당하는 내역이 없어요</li>'}</ul>
    ${list.length > ui.shown ? `<button type="button" class="imp-more" data-imp="more">${list.length - ui.shown}건 더 보기</button>` : ''}`;
}

/** 고른 다른 통장 (가계부 통장이거나 새 통장이면 null) */
function acctTarget() {
  if (!ui.acct || ui.acct === 'new' || ui.acct === 'card') return null;
  return (state.assets || []).find((a) => a.id === ui.acct) || null;
}

/** 어느 통장 내역인지, 내 이름 (내 통장끼리 옮긴 돈 찾기) */
function acctHtml() {
  const linked = ledgerAsset(state.assets);
  const others = accountAssets(state.assets);
  const chip = (v, label, sub) => `<label class="imp-acct-chip"><input type="radio" name="imp-acct" value="${esc(v)}"${ui.acct === v ? ' checked' : ''}><span><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></label>`;
  const self = ui.plan.rows.filter((r) => r.note === '내 계좌 이동' && !r.duplicate).length;
  const fixedHit = ui.plan.rows.filter((r) => r.fixedId && r.include).length;
  return `
    <section class="imp-acct">
      <div class="imp-sec-head"><b>${icon('bank', 16)}어느 통장 내역인가요?</b><small>지출과 수입은 통장과 상관없이 가계부에 함께 모아요. 잔고만 통장별로 따로 셈해요</small></div>
      <div class="imp-acct-chips">
        ${chip('', linked ? linked.name : '가계부 통장', '가계부 잔고에 반영')}
        ${others.map((a) => chip(a.id, a.name, `${ASSET_TYPES[a.type]?.label || '통장'}, 자산 금액에 반영`)).join('')}
        ${chip('new', '다른 통장', '자산에 새로 추가')}
        ${chip('card', '신용카드 명세서', '잔고에서 안 빼요')}
      </div>
      ${ui.acct === 'card' ? stmtCardHtml() : ''}
      ${ui.acct === 'card' ? '<p class="imp-sum-note">카드로 쓴 돈은 지출에 넣고, 잔고에서는 빼지 않아요. 통장에서 카드값이 나갈 때(은행 내역의 카드 대금) 한 번만 빠져요.</p>' : ''}
      ${ui.acct === 'new' ? `<input type="text" class="imp-acct-name" id="imp-acct-name" maxlength="20" placeholder="통장 이름 (예: 토스 비상금 통장)" value="${esc(ui.newAcctName)}">` : ''}
      <label class="imp-owner"><span>내 이름<small>적으면 내 통장끼리 옮긴 돈을 찾아 지출과 수입에서 빼요</small></span>
        <input type="text" id="imp-owner" maxlength="10" placeholder="예금주 이름" value="${esc(state.ownerName || '')}" autocomplete="name"></label>
      ${self ? `<p class="imp-sum-note">${icon('swap', 14)}내 계좌 이동 ${self}건을 찾았어요. 분류는 '이체'로 두고 지출과 수입에서 빼요.</p>` : ''}
      ${fixedHit ? `<p class="imp-sum-note">${icon('calendar', 14)}고정 항목과 같은 돈 ${fixedHit}건을 찾았어요. 고정 항목 대신 이 기록으로 한 번만 세요.</p>` : ''}
    </section>`;
}

/** 명세서면 어느 카드인지: 고르면 가계부에서 카드별로 보고 한도와 견준다 */
function stmtCardHtml() {
  const cards = getCards();
  const chip = (v, label, sub) => `<label class="imp-acct-chip"><input type="radio" name="imp-card" value="${esc(v)}"${ui.card === v ? ' checked' : ''}><span><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></label>`;
  const picked = cards.find((c) => c.id === ui.card);
  return `
    <div class="imp-card-q"><b>어느 카드 명세서인가요?</b><small>고르면 가계부에서 이 카드 것만 모아 볼 수 있어요</small></div>
    <div class="imp-acct-chips">
      ${cards.map((c) => chip(c.id, c.name, c.use || (c.type === 'debit' ? '체크카드' : '신용카드'))).join('')}
      ${chip('new', '새 카드', '이름만 적으면 돼요')}
      ${chip('', '모르겠어요', '나중에 정할 수 있어요')}
    </div>
    ${ui.card === 'new' ? `<input type="text" class="imp-acct-name" id="imp-card-name" maxlength="20" placeholder="카드 이름 (예: 신한 생활비 카드)" aria-label="새 카드 이름" value="${esc(ui.newCardName)}">` : ''}
    ${picked?.type === 'debit' ? '<p class="imp-sum-note">체크카드로 쓴 돈은 은행 내역에도 나와요. 은행 내역을 이미 불러왔다면 같은 결제가 두 번 들어가지 않게 아래에서 빼 주세요.</p>' : ''}`;
}

function reviewFoot() {
  const n = included().length;
  const extra = [ui.recurPick.size ? `고정 ${ui.recurPick.size}개` : '', ui.syncBalance ? '잔고 맞추기' : ''].filter(Boolean).join(', ');
  return `<button type="button" class="imp-primary" data-imp="apply" ${n || ui.recurPick.size || ui.syncBalance ? '' : 'disabled'}>
    ${n ? `${n}건 가계부에 넣기` : '적용하기'}${extra ? `<small>${extra}</small>` : ''}</button>`;
}

function doneHtml() {
  const r = ui.result;
  const lines = [];
  if (r.count) lines.push(`가계부에 <b>${r.count}건</b>을 넣었어요`);
  if (r.removed?.length) lines.push(`취소된 결제 <b>${r.removed.length}건</b>은 원래 기록을 지웠어요`);
  if (r.carded) lines.push(`카드 결제 <b>${r.carded}건</b>은 카드사 이름으로 내 카드에 붙였어요`);
  if (r.stmt) lines.push(`모두 <b>${esc(r.stmt)}</b> 기록으로 묶었어요${r.newCard ? '. 결제일과 한도는 카드 화면에서 정해요' : ''}`);
  else if (r.card) lines.push('어느 카드인지는 가계부의 카드 미지정에서 정할 수 있어요');
  if (r.fixedHit) lines.push(`고정 항목 몫 <b>${r.fixedHit}건</b>은 고정 항목과 짝지어 한 번만 세요`);
  if (r.entries.length) lines.push(`고정 항목 <b>${r.entries.length}개</b>를 추가했어요`);
  if (r.card) lines.push('신용카드 명세서라 잔고는 그대로예요. 통장에서 카드값이 나갈 때 빠져요');
  else if (r.acctTo) lines.push(`${esc(r.acctTo.name)} 금액을 <b>${fmtFull(r.acctTo.amount)}</b>으로 맞췄어요. 가계부 잔고는 그대로예요`);
  else if (r.balanceTo != null) lines.push(`잔고를 <b>${fmtFull(r.balanceTo)}</b>으로 맞췄어요`);
  else if (r.balanceAfter !== r.snapshot.balance) lines.push(`잔고에 반영해 <b>${fmtFull(r.balanceAfter)}</b>이 됐어요`);
  if (r.learned) lines.push(`고친 분류 <b>${r.learned}개</b>는 다음부터 알아서 적용해요`);
  return `
    <div class="imp-done">
      <span class="imp-done-ic">${icon('check', 30, 2.4)}</span>
      <h3>${r.undone ? '되돌렸어요' : '다 됐어요'}</h3>
      ${r.undone ? '<p>이번에 넣은 내역을 모두 지웠어요.</p>' : `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>${previewHtml(r.preview)}`}
    </div>`;
}

function previewHtml(pv) {
  if (!pv) return '';
  const warn = pv.low < 0 || (state.dangerLine > 0 && pv.low < state.dangerLine);
  const man = (v) => (v >= 10000 ? `${Math.round(v / 10000).toLocaleString('ko-KR')}만원` : fmtShort(v));
  const signed = (v) => (v < 0 ? '\u2212' : '') + man(Math.abs(v));
  return `
    <div class="imp-preview${warn ? ' warn' : ''}">
      <span>지금 흐름대로면 1년 뒤 잔고</span>
      <b>${signed(pv.end)}</b>
      <small>가장 빠듯한 날은 ${pv.lowDate.getMonth() + 1}월 ${pv.lowDate.getDate()}일, ${signed(pv.low)}${warn ? '라 미리 챙겨야 해요' : '예요'}</small>
    </div>`;
}

function doneFoot() {
  if (ui.result.undone) return '<button type="button" class="imp-primary" data-imp="close">닫기</button>';
  return `<div class="imp-foot-row">
    <button type="button" class="imp-ghost" data-imp="undo">${icon('undo', 16)}되돌리기</button>
    ${ui.result.preview
      ? '<button type="button" class="imp-primary" data-imp="go-forecast">1년 흐름 보기</button>'
      : '<button type="button" class="imp-primary" data-imp="go-ledger">가계부 보기</button>'}
  </div>`;
}

function pickerHtml(i) {
  const r = ui.plan.rows[i];
  const groups = r.type === 'income'
    ? [['수입', [...LEDGER_INCOME_CATEGORIES]]]
    : Object.entries(LEDGER_CATEGORIES);
  const same = ui.plan.rows.filter((x) => x.key === r.key && x.type === r.type).length;
  return `
    <div class="imp-pick-card" role="dialog" aria-label="카테고리 고르기">
      <div class="imp-pick-head"><b>${esc(r.desc)}</b><button type="button" class="imp-icon-btn" data-imp="pick-close" aria-label="닫기">${icon('close', 18)}</button></div>
      ${same > 1 && r.key.length >= 2 ? `<p class="imp-pick-note">같은 곳 ${same}건을 함께 바꾸고, 다음에도 이렇게 분류해요.</p>` : '<p class="imp-pick-note">다음에도 이렇게 분류해요.</p>'}
      <div class="imp-pick-scroll">${groups.map(([g, subs]) => `
        <div class="imp-pick-group"><span>${esc(g)}</span><div>${subs.map((c) =>
          `<button type="button" class="${c === r.category ? 'on' : ''}" data-imp="pick" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>`).join('')}
      </div>
    </div>`;
}

// ── 동작 ────────────────────────────────────────────

function onClick(e) {
  const t = e.target.closest('[data-imp]');
  if (!t) {
    if (e.target.id === 'imp-picker') document.getElementById('imp-picker').hidden = true;
    return;
  }
  const act = t.dataset.imp;
  if (act === 'close') return close();
  if (act === 'back') { ui.step = 'pick'; return render(); }
  if (act === 'mode') { ui.mode = t.dataset.mode; return render(); }
  if (act === 'choose') return document.getElementById('imp-file').click();
  if (act === 'read-text') return readText();
  if (act === 'pdf-open') return openPdf();
  if (act === 'pdf-cancel') { ui.pdf = null; return render(); }
  if (act === 'filter') { ui.filter = t.dataset.f; ui.shown = PAGE; return rerenderReview(); }
  if (act === 'more') { ui.shown += PAGE; return rerenderReview(true); }
  if (act === 'toggle-all') {
    const rows = ui.plan.rows.filter((r) => ui.filter === 'all' ? true : ui.filter === 'dup' ? r.duplicate : r.catSource === 'default' && !r.duplicate);
    const on = !rows.every((r) => r.include);
    rows.forEach((r) => { r.include = on; });
    return rerenderReview(true);
  }
  if (act === 'cat') {
    ui.pickerFor = +t.dataset.i;
    const p = document.getElementById('imp-picker');
    p.innerHTML = pickerHtml(ui.pickerFor);
    p.hidden = false;
    p.querySelector('.on')?.scrollIntoView({ block: 'center' });
    return;
  }
  if (act === 'pick-close') { document.getElementById('imp-picker').hidden = true; return; }
  if (act === 'pick') return pickCategory(t.dataset.c);
  if (act === 'apply') return apply();
  if (act === 'undo') return undo();
  if (act === 'go-ledger' || act === 'go-forecast') {
    if (act === 'go-ledger' && ui.result?.card) setLedgerCard(ui.result.stmtId || '');
    close();
    window._nav?.(act === 'go-ledger' ? 'ledger' : 'forecast');
  }
}

function onChange(e) {
  const t = e.target;
  if (t.id === 'imp-file') {
    const f = t.files?.[0];
    t.value = '';
    if (f) readFile(f);
    return;
  }
  const act = t.dataset?.imp;
  if (act === 'row') {
    ui.plan.rows[+t.dataset.i].include = t.checked;
    t.closest('.imp-row')?.classList.toggle('off', !t.checked);
    refreshSummary();
  } else if (t.name === 'imp-acct') {
    ui.acct = t.value;
    const tg = acctTarget();
    const cur = tg ? Number(tg.amount) || 0 : state.balance;
    // 다른 통장은 파일 잔액이 곧 그 통장 금액이라 맞추기를 켜 둔다
    if (ui.plan.latestBalance != null && ui.acct) ui.syncBalance = true;
    else if (!ui.acct) ui.syncBalance = defaultSync(ui.plan);
    if (ui.plan.latestBalance === cur && ui.acct !== 'new') ui.syncBalance = false;
    if (ui.acct === 'card') ui.syncBalance = false;
    rerenderReview(true);
  } else if (t.name === 'imp-card') {
    ui.card = t.value;
    rerenderReview(true);
    if (ui.card === 'new') document.getElementById('imp-card-name')?.focus({ preventScroll: true });
  } else if (t.id === 'imp-card-name') {
    ui.newCardName = t.value.trim();
  } else if (t.id === 'imp-acct-name') {
    ui.newAcctName = t.value.trim();
  } else if (t.id === 'imp-owner') {
    state.ownerName = t.value.trim();
    markSelfTransfers(ui.plan.rows, state.ownerName);
    save();
    rerenderReview(true);
  } else if (act === 'sync') {
    ui.syncBalance = t.checked;
    rerenderReview(true);
  } else if (act === 'recur') {
    const k = +t.dataset.k;
    if (t.checked) ui.recurPick.add(k); else ui.recurPick.delete(k);
    document.getElementById('imp-foot').innerHTML = reviewFoot();
  }
}

function rerenderReview(keepScroll = false) {
  const body = document.getElementById('imp-body');
  const top = body.scrollTop;
  body.innerHTML = reviewHtml();
  document.getElementById('imp-foot').innerHTML = reviewFoot();
  body.scrollTop = keepScroll ? top : body.scrollTop;
}

function refreshSummary() {
  const body = document.getElementById('imp-body');
  const top = body.scrollTop;
  const tmp = document.createElement('div');
  tmp.innerHTML = reviewHtml();
  const fresh = tmp.querySelector('.imp-summary');
  const old = body.querySelector('.imp-summary');
  if (fresh && old) old.replaceWith(fresh);
  const fa = tmp.querySelector('[data-imp="toggle-all"]');
  const oa = body.querySelector('[data-imp="toggle-all"]');
  if (fa && oa) oa.textContent = fa.textContent;
  document.getElementById('imp-foot').innerHTML = reviewFoot();
  body.scrollTop = top;
}

const _learned = new Set();

function pickCategory(cat) {
  const r = ui.plan.rows[ui.pickerFor];
  if (!r) return;
  let n = 0;
  for (const x of ui.plan.rows) {
    if (x === r || (r.key.length >= 2 && x.key === r.key && x.type === r.type)) {
      x.category = cat;
      x.catSource = 'rule';
      if (x.note === '카드 대금' && cat !== '이체') x.note = '';
      n++;
    }
  }
  if (r.key.length >= 2) {
    state.catRules[`${r.type}:${r.key}`] = cat;
    _learned.add(`${r.type}:${r.key}`);
  }
  // 고정 항목 후보의 카테고리도 맞춘다
  ui.plan.recurring.forEach((s) => { if (s.key === `${r.type}:${r.key}`) s.category = cat; });
  document.getElementById('imp-picker').hidden = true;
  rerenderReview(true);
  if (n > 1) showBadge(`같은 곳 ${n}건을 ${cat}(으)로 바꿨어요`);
}

async function readFile(file) {
  if (file.size > 15 * 1024 * 1024) { showBadge('파일이 너무 커요. 기간을 나눠 받아 주세요'); return; }
  ui.pdf = null;
  ui.busy = true;
  ui.fileName = file.name;
  render();
  try {
    await readBytes(new Uint8Array(await file.arrayBuffer()), file.name);
  } catch (err) {
    readFailed(err);
  }
}

async function readBytes(bytes, name, password) {
  try {
    const rows = await bytesToRows(bytes, name, password);
    ui.pdf = null;
    startReview(rowsToTransactions(rows));
  } catch (err) {
    if (err?.name === 'PdfPasswordError') {
      ui.busy = false;
      ui.pdf = { bytes, name, wrong: !!password };
      render();
      setTimeout(() => document.getElementById('imp-pass')?.focus(), 50);
      return;
    }
    throw err;
  }
}

function readFailed(err) {
  ui.busy = false;
  render();
  showBadge(err instanceof ImportError ? err.message : '파일을 읽지 못했어요. 엑셀이나 CSV로 받아 보세요');
  if (!(err instanceof ImportError)) console.error(err);
}

async function openPdf() {
  const pass = document.getElementById('imp-pass')?.value || '';
  if (!pass) { document.getElementById('imp-pass')?.focus(); return; }
  const { bytes, name } = ui.pdf;
  ui.busy = true;
  render();
  try { await readBytes(bytes, name, pass); } catch (err) { ui.pdf = null; readFailed(err); }
}

function readText() {
  const text = document.getElementById('imp-text')?.value || '';
  if (!text.trim()) { showBadge('붙여넣은 내용이 없어요'); return; }
  const txs = parseMessages(text);
  if (!txs.length) { showBadge('금액을 찾지 못했어요. "가게 이름 금액" 형식으로도 넣을 수 있어요'); return; }
  startReview(txs);
}

function startReview(txs) {
  _learned.clear();
  const plan = buildImportPlan(txs, { ledger: state.ledgerData, rules: state.catRules || {}, entries: state.entries });
  ui.plan = plan;
  ui.busy = false;
  ui.step = 'review';
  ui.filter = 'all';
  ui.shown = PAGE;
  // 고정 항목 후보는 기본으로 골라 둔다
  ui.recurPick = new Set(plan.recurring.map((_, k) => k));
  // 잔액 칸이 없고 거의 다 지출이면 카드 명세서로 본다 (카드값은 통장에서 나갈 때 잔고에서 빠진다)
  const outs = plan.rows.filter((r) => r.type === 'expense').length;
  ui.acct = plan.latestBalance == null && plan.rows.length >= 3 && outs / plan.rows.length >= 0.9 ? 'card' : '';
  ui.newAcctName = '';
  // 파일 이름이나 줄에 카드사 이름이 있으면 그 카드로 골라 둔다
  const issuer = issuerIn(ui.fileName) || plan.rows.map((r) => r.issuer).find(Boolean) || cardIssuer(ui.fileName);
  ui.card = guessStatementCard(getCards(), issuer ? cardForIssuer(getCards(), issuer) : null, !!issuer);
  ui.newCardName = issuer ? `${issuer}카드` : '';
  if (!ui.card && (issuer || !getCards().length)) ui.card = 'new';
  markSelfTransfers(plan.rows, state.ownerName);
  ui.syncBalance = ui.acct === 'card' ? false : defaultSync(plan);
  render();
}

/** 파일의 마지막 거래가 최근 일주일 안이면 잔고 맞추기를 켜 둔다 */
function defaultSync(plan) {
  const last = plan.to ? new Date(`${plan.to}T00:00:00`) : null;
  return plan.latestBalance != null && !!last && (Date.now() - last.getTime()) / 86400000 <= 7;
}

function apply() {
  const batch = `imp_${Date.now().toString(36)}`;
  const rows = included();
  if (!state.ledgerData) state.ledgerData = {};
  if (!state.appliedCheckData) state.appliedCheckData = {};
  // 되돌리기용으로 지금 상태를 기억한다
  const snapshot = {
    balance: state.balance, applied: { ...state.appliedCheckData }, assets: (state.assets || []).map((a) => ({ ...a })),
    cardData: JSON.parse(JSON.stringify(state.cardData || {})), cardAuto: { ...(state.cardAuto || {}) },
    aliases: (state.entries || []).map((e) => [e.id, e.aliases]),
  };
  // 다른 통장 내역이면 그 통장(자산)에 잔액을 반영하고, 가계부 잔고는 건드리지 않는다
  if (!state.assets) state.assets = [];
  let acct = acctTarget();
  if (ui.acct === 'new') {
    acct = { id: uid(), name: (document.getElementById('imp-acct-name')?.value || ui.newAcctName || '').trim() || '다른 통장', amount: 0, type: 'bank', purpose: '자유', memo: '' };
    state.assets.push(acct);
  }

  // 명세서면 고른 카드를 줄마다 적는다 (새 카드는 이름을 적었을 때만 만든다)
  let stmt = ui.acct === 'card' ? getCards().find((c) => c.id === ui.card) || null : null;
  let newCard = '';
  const cardName = (document.getElementById('imp-card-name')?.value || ui.newCardName || '').trim();
  if (ui.acct === 'card' && ui.card === 'new' && cardName) {
    stmt = { id: uid(), name: cardName, type: 'credit', color: CARD_COLORS[(state.cards || []).length % CARD_COLORS.length], payDay: 1, perfGoal: 0, use: '', limit: 0 };
    state.cards = [...(state.cards || []), stmt];
    newCard = stmt.id;
  }

  const days = new Set();
  // 카드 문자: 카드사 이름이 들어간 내 카드가 하나뿐이면 그 카드로 적는다 (카드값에 알아서 더해진다)
  const cards = getCards();
  const cardMonths = new Set();
  let carded = 0;
  let fixedHit = 0;
  const removed = [];
  for (const r of rows) {
    // 취소 문자: 가계부에 있던 원래 결제를 지운다 (수입으로 넣지 않는다)
    if (r.cancelOf) {
      const list = state.ledgerData[r.cancelOf.dk] || [];
      const at = list.findIndex((it) => it.id === r.cancelOf.id);
      if (at >= 0) {
        const [it] = list.splice(at, 1);
        removed.push({ dk: r.cancelOf.dk, item: it });
        if (!list.length) delete state.ledgerData[r.cancelOf.dk];
        if (it.cardId) cardMonths.add(`${r.cancelOf.dk.slice(0, 4)}${r.cancelOf.dk.slice(5, 7)}|${it.cardId}`);
        days.add(r.cancelOf.dk);
        continue;
      }
    }
    const cardId = !acct && ui.acct !== 'card' && r.issuer ? cardForIssuer(cards, r.issuer) : stmt?.id || null;
    const item = { id: uid(), type: r.type, category: r.category, amount: r.amount, memo: r.desc.slice(0, 40), tag: null, cardId, imp: batch };
    if (acct) item.acct = acct.id;
    else if (ui.acct === 'card') item.acct = 'card';
    // 고정 항목의 그달 몫: 짝을 달아 두 번 세지 않고, 은행에 찍히는 이름을 배워 다음 달부터 이름으로 짝짓는다
    if (r.fixedId) {
      item.fixedId = r.fixedId;
      const e = state.entries.find((x) => x.id === r.fixedId);
      if (e && r.key.length >= 2 && merchantKey(e.name || '') !== r.key && !(e.aliases || []).includes(r.key)) {
        e.aliases = [...(e.aliases || []), r.key].slice(-5);
      }
      fixedHit++;
    }
    (state.ledgerData[r.date] ||= []).push(item);
    days.add(r.date);
    if (cardId && !stmt) { cardMonths.add(`${r.date.slice(0, 4)}${r.date.slice(5, 7)}|${cardId}`); carded++; }
  }
  for (const k of cardMonths) { const [ym, id] = k.split('|'); syncCardAuto(state, ym, id); }
  const entries = [];
  // 고정 항목은 마지막으로 불러온 달부터 센다. 그 달 몫이 이미 불러온 기록에 있으면 기록과 짝지어져
  // 한 번만 세고(fixedSync.settledInMonth), 아직 안 온 몫(예: 8일까지 불러왔는데 25일 월세)은 예정으로 센다
  const lastDk = rows.reduce((mx, r) => (r.date > mx ? r.date : mx), '');
  const startMonth = lastDk ? lastDk.slice(0, 4) + lastDk.slice(5, 7) : thisStartMonth();
  [...ui.recurPick].sort((a, b) => a - b).forEach((k) => {
    const s = ui.plan.recurring[k];
    if (!s) return;
    const e = { id: uid(), type: s.type, category: entryCategoryFor(s.category, s.type), name: s.name, amount: s.amount, repeat: '매월', day: s.day, startMonth, imp: batch };
    state.entries.push(e);
    entries.push(e);
  });

  let balanceTo = null;
  let acctTo = null;
  if (acct) {
    if (ui.syncBalance && ui.plan.latestBalance != null) acct.amount = ui.plan.latestBalance;
    else acct.amount = (Number(acct.amount) || 0) + rows.filter((r) => isPastOrToday(r.date)).reduce((s, r) => s + (r.type === 'income' ? r.amount : -r.amount), 0);
    acctTo = { name: acct.name, amount: acct.amount };
  } else if (ui.acct === 'card') {
    // 카드 명세서: 잔고는 그대로 (카드값은 통장의 카드 대금 줄로 빠진다)
  } else if (ui.syncBalance && ui.plan.latestBalance != null) {
    // 은행 잔액에는 이 거래들이 이미 들어 있으니, 잔고를 은행 잔액으로 두고 다시 빼지 않게 표시만 한다
    // 은행 잔액이 기준이 되니 모든 날의 반영 표시를 지금 기준으로 맞춘다 (카드대금 짝이 바뀐 날까지)
    const prepaid = cardPrepaidNow();
    for (const dk of new Set([...days, ...Object.keys(state.ledgerData || {}), ...Object.keys(state.appliedCheckData)])) {
      const raw = ledgerDayRaw(dk, prepaid);
      const target = isPastOrToday(dk) ? raw : 0;
      if (target) state.appliedCheckData[dk] = target; else delete state.appliedCheckData[dk];
    }
    // 파일의 마지막 잔액은 파일 마지막 날 기준이다. 그 뒤 오늘까지 가계부에 적은 기록은 은행 잔액에 아직 없으니 빼서 맞춘다
    let after = 0;
    if (ui.plan.to) {
      for (const dk of Object.keys(state.ledgerData || {})) if (dk > ui.plan.to && isPastOrToday(dk)) after += ledgerDayRaw(dk, prepaid);
    }
    state.balance = ui.plan.latestBalance - after;
    balanceTo = state.balance;
  } else {
    // 직접 기록할 때와 같이 지난 날의 수입과 지출을 잔고에 반영한다
    syncLedgerToBalance();
  }

  ui.result = {
    batch, count: rows.length - removed.length, entries, snapshot, balanceTo, acctTo, card: ui.acct === 'card', stmt: stmt?.name || '', stmtId: stmt?.id || '', newCard, carded, fixedHit, removed,
    balanceAfter: state.balance, learned: _learned.size, undone: false,
  };
  // 고정 항목이나 잔고가 생겼으면 1년 흐름을 바로 맛보기로 보여 준다
  if ((entries.length || balanceTo != null) && !acct) {
    try {
      const fc = buildForecast(366);
      const low = fc.reduce((m, f) => (f.balance < m.balance ? f : m), fc[0]);
      ui.result.preview = { end: fc[fc.length - 1].balance, lowDate: low.date, low: low.balance };
    } catch { /* 예측을 못 하면 맛보기 없이 */ }
  }
  save();
  renderAll();
  ui.step = 'done';
  render();
}

function undo() {
  const r = ui.result;
  if (!r) return;
  for (const [dk, items] of Object.entries(state.ledgerData || {})) {
    const left = items.filter((it) => it.imp !== r.batch);
    if (left.length) state.ledgerData[dk] = left; else delete state.ledgerData[dk];
  }
  state.entries = state.entries.filter((e) => e.imp !== r.batch);
  if (r.newCard) state.cards = (state.cards || []).filter((c) => c.id !== r.newCard);
  state.balance = r.snapshot.balance;
  state.appliedCheckData = { ...r.snapshot.applied };
  if (r.snapshot.assets) state.assets = r.snapshot.assets;
  for (const { dk, item } of r.removed || []) (state.ledgerData[dk] ||= []).push(item);
  if (r.snapshot.cardData) { state.cardData = r.snapshot.cardData; state.cardAuto = r.snapshot.cardAuto; }
  if (r.snapshot.aliases) {
    const before = new Map(r.snapshot.aliases);
    for (const e of state.entries || []) {
      if (!before.has(e.id)) continue;
      const a = before.get(e.id);
      if (a) e.aliases = a; else delete e.aliases;
    }
  }
  r.undone = true;
  save();
  renderAll();
  render();
}
