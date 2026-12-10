// ════════════════════════════════════════════════════════
// money/ledgerDoctorSheet.ts — 가계부 점검 화면
//  두 번 들어간 거래와 내 통장끼리 오간 돈을 찾아 보여 주고, 고른 것만 한 번에 고친다. 실행 취소 가능.
// ════════════════════════════════════════════════════════
import '../styles/cardui.css';
import { openSheet, closeSheet, fmtFull, escapeHtml as esc } from '../utils';
import { icon } from './icons';
import { state } from '../state';
import { applyLedgerClear } from '../ui';
import { diagnose, applyDoctor, type DoctorReport } from './ledgerDoctor';

const SHEET = 'ledger-doctor-sheet';
const SHOW = 60;
let report: DoctorReport = { dups: [], pairs: [] };
let pick = new Set<string>();
let keepBal = true;

const md = (dk: string) => `${Number(dk.slice(5, 7))}월 ${Number(dk.slice(8, 10))}일`;
const src = (it: { imp?: string; acct?: string }) => (it.acct === 'card' ? '카드 명세서' : it.acct ? '다른 통장' : it.imp ? '불러온 기록' : '직접 적은 기록');
const nm = (it: { memo?: string; category: string }) => (it.memo || '').trim() || it.category;

function ensure() {
  if (document.getElementById(SHEET)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay cd-overlay';
  el.id = SHEET;
  el.innerHTML = `
    <div class="sheet-panel imp-panel cd-panel lc-panel" role="dialog" aria-modal="true" aria-labelledby="ld-t">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <span></span>
        <h2 id="ld-t">가계부 점검</h2>
        <button type="button" class="imp-icon-btn" data-ld="close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body cd-body" id="ld-body"></div>
      <footer class="cd-foot"><button type="button" class="cd-btn ld-go" data-ld="go"></button></footer>
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) { closeSheet(SHEET); return; }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ld]');
    if (b?.dataset.ld === 'close') closeSheet(SHEET);
    if (b?.dataset.ld === 'go') go();
    if (b?.dataset.ld === 'all') {
      const ids = b.dataset.kind === 'dup' ? report.dups.map((d) => d.id) : report.pairs.map((p) => p.id);
      const on = !ids.every((id) => pick.has(id));
      ids.forEach((id) => (on ? pick.add(id) : pick.delete(id)));
      paint();
    }
  });
  el.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.pick) { if (t.checked) pick.add(t.dataset.pick); else pick.delete(t.dataset.pick); paintFoot(); }
    if (t.id === 'ld-keep') { keepBal = t.checked; paint(); }
  });
}

function row(id: string, title: string, lines: string[], amount: string) {
  return `<label class="ld-row"><input type="checkbox" data-pick="${esc(id)}"${pick.has(id) ? ' checked' : ''}>
    <span class="ld-main"><b>${esc(title)}</b>${lines.map((l) => `<small>${esc(l)}</small>`).join('')}</span>
    <span class="ld-amt">${amount}</span></label>`;
}

function paint() {
  const body = document.getElementById('ld-body');
  if (!body) return;
  const { dups, pairs } = report;
  if (!dups.length && !pairs.length) {
    body.innerHTML = `<div class="ld-ok">${icon('check', 28, 2.2)}<b>고칠 게 없어요</b><span>두 번 들어간 거래도, 내 통장끼리 오간 돈도 찾지 못했어요.</span></div>`;
    paintFoot();
    return;
  }
  const dupHtml = dups.slice(0, SHOW).map((d) => row(
    d.id,
    nm(d.keep.item),
    [`${md(d.keep.dk)} ${src(d.keep.item)}을 남기고`, ...d.drop.map((x) => `${md(x.dk)} ${src(x.item)}을 지워요`)],
    `${d.keep.item.type === 'income' ? '+' : '−'}${fmtFull(d.keep.item.amount)}${d.drop.length > 1 ? ` ×${d.drop.length + 1}` : ''}`,
  )).join('');
  const pairHtml = pairs.slice(0, SHOW).map((p) => row(
    p.id,
    `${nm(p.out.item)} → ${nm(p.in.item)}`,
    [`${md(p.out.dk)} ${src(p.out.item)}에서 나가고, ${md(p.in.dk)} ${src(p.in.item)}에 들어왔어요`, '둘 다 \'이체\'로 바꿔 지출과 수입에서 빼요'],
    fmtFull(p.out.item.amount),
  )).join('');
  const sec = (kind: string, title: string, sub: string, list: string, n: number) => n ? `
    <section class="ld-sec">
      <div class="ld-sec-head"><div><b>${title} ${n}건</b><small>${sub}</small></div><button type="button" class="ld-all" data-ld="all" data-kind="${kind}">모두 ${kind === 'dup' ? (report.dups.every((d) => pick.has(d.id)) ? '풀기' : '고르기') : (report.pairs.every((p) => pick.has(p.id)) ? '풀기' : '고르기')}</button></div>
      ${list}${n > SHOW ? `<p class="cd-note">외 ${n - SHOW}건도 같이 고쳐요 (골랐을 때)</p>` : ''}
    </section>` : '';
  body.innerHTML = `
    <p class="fb-lead">불러오기를 여러 번 하거나, 직접 적은 것과 불러온 것이 섞이면 같은 거래가 두 번 들어가요. 서로 다른 곳에서 온 같은 날(하루 차이까지), 같은 금액, 같은 가게만 골랐어요.</p>
    ${sec('dup', '두 번 들어간 거래', '직접 적은 기록이 있으면 그걸 남겨요', dupHtml, dups.length)}
    ${sec('pair', '내 통장끼리 오간 돈', '한 통장에서 나가고 다른 통장에 같은 금액이 들어왔어요', pairHtml, pairs.length)}
    ${dups.length ? `<label class="cd-tg lc-keep"><input type="checkbox" id="ld-keep"${keepBal ? ' checked' : ''}><span class="cd-tg-ui" aria-hidden="true"></span><span class="cd-tg-tx">지금 잔고 ${esc(fmtFull(state.balance))} 그대로 두기</span></label>
    <p class="cd-note">${keepBal ? '잔고를 은행 잔액에 맞춰 뒀다면 켜 두세요.' : '두 번 빠졌던 돈만큼 잔고를 다시 계산해요.'}</p>` : ''}`;
  paintFoot();
}

function paintFoot() {
  const btn = document.querySelector<HTMLButtonElement>(`#${SHEET} [data-ld="go"]`);
  if (!btn) return;
  const n = report.dups.filter((d) => pick.has(d.id)).length + report.pairs.filter((p) => pick.has(p.id)).length;
  const empty = !report.dups.length && !report.pairs.length;
  btn.textContent = empty ? '닫기' : n ? `${n}건 고치기` : '고칠 것을 골라 주세요';
  btn.disabled = !empty && !n;
}

function go() {
  if (!report.dups.length && !report.pairs.length) { closeSheet(SHEET); return; }
  const res = applyDoctor(state.ledgerData || {}, report, pick);
  if (!res.removed.length && !res.retyped) return;
  closeSheet(SHEET);
  const parts = [res.removed.length ? `겹친 기록 ${res.removed.length}건을 지우고` : '', res.retyped ? `${res.retyped / 2}쌍을 이체로 바꿨어요` : ''].filter(Boolean);
  const text = parts.join(' ').replace(/지우고$/, '지웠어요');
  applyLedgerClear(res.next, res.removed, keepBal, text);
}

/** 점검 결과 건수 (가계부 버튼에 숫자로 보여 줄 때) */
export function doctorCount(): number {
  const r = diagnose(state.ledgerData || {});
  return r.dups.length + r.pairs.length;
}

export function openLedgerDoctor() {
  ensure();
  report = diagnose(state.ledgerData || {});
  pick = new Set([...report.dups.map((d) => d.id), ...report.pairs.map((p) => p.id)]);
  keepBal = true;
  paint();
  openSheet(SHEET);
}
