// ════════════════════════════════════════════════════════
// money/ledgerClear.ts — 가계부 기록 한꺼번에 지우기
//  내역 불러오기를 여러 번 해서 겹치거나 뒤섞였을 때, 한 달이나 한 해를 비우고 다시 시작한다.
//  범위(이 달, 이 해, 모든 기간)와 '불러온 것만'을 고르고, '삭제'를 직접 입력해야 지운다. 바로 실행 취소할 수 있다.
//  잔고는 기본으로 그대로 둔다 (끄면 지운 기록만큼 다시 계산).
// ════════════════════════════════════════════════════════
import '../styles/cardui.css';
import { openSheet, closeSheet, fmtFull, escapeHtml as esc } from '../utils';
import { icon } from './icons';
import { state } from '../state';
import { getCurrentHouseholdCode } from '../cloud';
import { applyLedgerClear } from '../ui';
import { currentLedgerYear, currentLedgerMonth } from './ledger';
import { pickClear, scopeLabel, isDeleteWord, type ClearScope } from './ledgerClearPick';

const SHEET = 'ledger-clear-sheet';
type ScopeKey = 'month' | 'year' | 'all';
let scopeKey: ScopeKey = 'month';
let onlyImp = false;
let keepBal = true;

function scope(): ClearScope {
  const y = currentLedgerYear, m = currentLedgerMonth;
  return scopeKey === 'month' ? { kind: 'month', y, m } : scopeKey === 'year' ? { kind: 'year', y } : { kind: 'all' };
}

function ensure() {
  if (document.getElementById(SHEET)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay cd-overlay';
  el.id = SHEET;
  el.innerHTML = `
    <div class="sheet-panel imp-panel cd-panel lc-panel" role="dialog" aria-modal="true" aria-labelledby="lc-t">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <span></span>
        <h2 id="lc-t">기록 한꺼번에 지우기</h2>
        <button type="button" class="imp-icon-btn" data-lc="close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body cd-body" id="lc-body"></div>
      <footer class="cd-foot lc-foot">
        <label class="lc-type"><span>정말 지우려면 아래 칸에 <b>삭제</b>라고 입력하세요</span>
          <input type="text" id="lc-confirm" class="form-input" placeholder="삭제" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></label>
        <button type="button" class="cd-btn lc-go" data-lc="go"></button></footer>
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) { closeSheet(SHEET); return; }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-lc]');
    if (b?.dataset.lc === 'close') closeSheet(SHEET);
    if (b?.dataset.lc === 'go') go();
  });
  el.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'lc-scope') scopeKey = t.value as ScopeKey;
    if (t.name === 'lc-what') onlyImp = t.value === 'imp';
    if (t.id === 'lc-keep') keepBal = t.checked;
    if (t.id !== 'lc-confirm') paint();
  });
  el.addEventListener('input', (e) => {
    if ((e.target as HTMLElement).id === 'lc-confirm') paint();
  });
  el.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).id === 'lc-confirm' && e.key === 'Enter') { e.preventDefault(); go(); }
  });
}

function paint() {
  const body = document.getElementById('lc-body');
  const btn = document.querySelector<HTMLButtonElement>(`#${SHEET} [data-lc="go"]`);
  if (!body || !btn) return;
  const y = currentLedgerYear, m = currentLedgerMonth;
  const scopes: [ScopeKey, string][] = [['month', `${y}년 ${m + 1}월`], ['year', `${y}년 전체`], ['all', '모든 기간']];
  const p = pickClear(state.ledgerData || {}, scope(), onlyImp);
  const all = onlyImp ? pickClear(state.ledgerData || {}, scope(), false) : p;
  const radio = (name: string, v: string, on: boolean, label: string) =>
    `<label class="cd-chip"><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;
  const shared = !!getCurrentHouseholdCode();
  body.innerHTML = `
    <p class="fb-lead">겹치거나 뒤섞인 기록을 비우고 다시 시작할 때 써요. 고정 수입과 지출, 카드, 예산은 그대로 남아요.</p>
    <div class="lc-f"><b>기간</b><div class="cd-spaces" role="radiogroup" aria-label="기간">${scopes.map(([k, l]) => radio('lc-scope', k, k === scopeKey, l)).join('')}</div></div>
    <div class="lc-f"><b>지울 기록</b><div class="cd-spaces" role="radiogroup" aria-label="지울 기록">
      ${radio('lc-what', 'all', !onlyImp, `모든 기록 ${all.count}건`)}
      ${radio('lc-what', 'imp', onlyImp, `파일로 불러온 것만 ${all.imported}건`)}
    </div></div>
    <label class="cd-tg lc-keep"><input type="checkbox" id="lc-keep"${keepBal ? ' checked' : ''}><span class="cd-tg-ui" aria-hidden="true"></span><span class="cd-tg-tx">지금 잔고 ${esc(fmtFull(state.balance))} 그대로 두기</span></label>
    <p class="cd-note">${keepBal ? '기록만 지우고 잔고 숫자는 바꾸지 않아요.' : '지운 지난 기록만큼 잔고를 다시 계산해요. 지출을 지우면 잔고가 늘어요.'}</p>
    <div class="lc-sum${p.count ? '' : ' none'}">${p.count
      ? `<b>${esc(scopeLabel(scope()))}에서 ${p.count}건을 지워요</b><span>지출 ${esc(fmtFull(p.expense))}, 수입 ${esc(fmtFull(p.income))}</span>`
      : `<b>${esc(scopeLabel(scope()))}에는 ${onlyImp ? '파일로 불러온 기록이' : '지울 기록이'} 없어요</b>`}</div>
    ${shared ? '<p class="cd-note">가계를 함께 쓰고 있어서, 함께 쓰는 사람 가계부에서도 지워져요.</p>' : ''}`;
  const typed = typedOk();
  btn.textContent = !p.count ? '지울 기록이 없어요' : typed ? `${p.count}건 지우기` : "'삭제'를 입력하면 지울 수 있어요";
  btn.disabled = !p.count || !typed;
  const inp = document.getElementById('lc-confirm') as HTMLInputElement | null;
  if (inp) inp.disabled = !p.count;
}

function typedOk(): boolean {
  return isDeleteWord((document.getElementById('lc-confirm') as HTMLInputElement | null)?.value);
}

function go() {
  const sc = scope();
  const p = pickClear(state.ledgerData || {}, sc, onlyImp);
  if (!p.count || !typedOk()) return;
  closeSheet(SHEET);
  applyLedgerClear(p.next, p.removed, keepBal, `${scopeLabel(sc)} 기록 ${p.count}건을 지웠어요`);
}

export function openLedgerClear() {
  ensure();
  scopeKey = 'month';
  onlyImp = false;
  keepBal = true;
  const inp = document.getElementById('lc-confirm') as HTMLInputElement | null;
  if (inp) inp.value = '';
  paint();
  openSheet(SHEET);
}
