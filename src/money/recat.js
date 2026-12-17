// ════════════════════════════════════════════════════════
// money/recat.js — '기타'로 남은 불러온 기록을 알맞은 분류로 다시 나누기
//  은행 내역을 불러올 때 모르던 가게도, 나중에 규칙이나 다른 기록, 새 가게 이름 목록으로 알 수 있게 된다.
//  통계 화면에 한 줄로 알리고, 눌러서 확인하면 한 번에 바꾼다 (실행 취소 가능).
// ════════════════════════════════════════════════════════
import { state, save, syncLedgerToBalance } from '../state';
import { suggestRecategorize } from '../bankImport';
import { confirmDialog, escapeHtml as esc, fmtShort } from '../utils';
import { showUndo } from './undoToast';
import { icon } from './icons';
import { renderAll } from './all';

/** 다시 나눌 수 있는 기록 목록 */
export function recatList() {
  return suggestRecategorize(state.ledgerData || {}, state.catRules || {});
}

/** 알림 한 줄을 그린다. 없으면 비운다 */
export function renderRecat(el) {
  if (!el) return;
  const list = recatList();
  if (!list.length) { el.innerHTML = ''; el.hidden = true; return; }
  el.hidden = false;
  const first = list[0];
  const name = (first.memo || '').length > 14 ? `${first.memo.slice(0, 14)}…` : first.memo;
  el.innerHTML = `
    <div class="recat-note">
      <span class="recat-ic">${icon('sparkle', 16)}</span>
      <span class="recat-txt"><b>'기타'로 남은 기록 ${list.length}건</b>을 알맞게 나눌 수 있어요<small>${esc(name)} → ${esc(first.to)}${list.length > 1 ? ` 외 ${list.length - 1}건` : ''}</small></span>
      <button type="button" class="btn btn-ghost recat-btn" data-recat>나누기</button>
    </div>`;
  el.querySelector('[data-recat]').onclick = () => { void openRecat(); };
}

async function openRecat() {
  const list = recatList();
  if (!list.length) return;
  const lines = list.slice(0, 8).map((r) => `${(r.memo || '').slice(0, 16)} ${fmtShort(r.amount)} → ${r.to}`);
  if (list.length > 8) lines.push(`외 ${list.length - 8}건`);
  const ok = await confirmDialog({
    title: `${list.length}건을 이렇게 나눌까요?`,
    body: lines.join('\n'),
    ok: '모두 나누기',
  });
  if (!ok) return;
  const before = [];
  for (const r of list) {
    const it = (state.ledgerData[r.dk] || []).find((x) => x.id === r.id);
    if (!it || it.category !== r.from) continue;
    before.push({ dk: r.dk, id: r.id, category: it.category });
    it.category = r.to;
  }
  const after = () => { syncLedgerToBalance(); save(); renderAll(); };
  after();
  showUndo(`${before.length}건을 알맞은 분류로 나눴어요`, () => {
    for (const b of before) {
      const it = (state.ledgerData[b.dk] || []).find((x) => x.id === b.id);
      if (it) it.category = b.category;
    }
    after();
  });
}
