// ════════════════════════════════════════════════════════
// money/assetSheet.ts — 자산 하나 자세히 보기, 금액 한꺼번에 업데이트
//  목록에서 자산을 누르면 금액 흐름, 빠른 금액 수정, 적금 만기, 메모를 한 화면에서 본다.
// ════════════════════════════════════════════════════════
import '../styles/cardui.css';
import { openSheet, closeSheet, fmtShort, fmtFull, escapeHtml as esc, today, dateKey, showBadge, toast } from '../utils';
import { icon } from './icons';
import { state, save } from '../state';
import { ASSET_TYPES, PURPOSE_COLORS } from '../assets';
import { assetSavings } from '../savings';
import { assetChange, staleDays, isAutoAsset, markChecked, applyBulkUpdate, daysBetween } from '../assetHistory';
import { krwWords } from '../krwWords';
import { openAssetForm, deleteAsset } from '../ui';
import { ASSET_ICON, ASSET_TONE } from './assets';
import * as renderModule from '../render';
import type { Asset } from '../types';


const DETAIL = 'asset-detail-sheet';
const BULK = 'asset-bulk-sheet';
let curId: string | null = null;

const todayKey = () => dateKey(today());
const find = (id: string | null) => (state.assets || []).find((a) => a.id === id) || null;
const md = (dk: string) => `${Number(dk.slice(5, 7))}월 ${Number(dk.slice(8, 10))}일`;
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtShort(Math.abs(n))}`;
const ago = (n: number) => (n <= 0 ? '오늘' : n === 1 ? '어제' : n < 60 ? `${n}일 전` : n < 365 ? `${Math.round(n / 30)}달 전` : `${Math.floor(n / 365)}년 전`);

function after() {
  save();
  renderModule.renderAssets();
}

// ── 자세히 보기 ──────────────────────────────────────────
function ensureDetail() {
  if (document.getElementById(DETAIL)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay cd-overlay';
  el.id = DETAIL;
  el.innerHTML = `
    <div class="sheet-panel imp-panel cd-panel ad-panel" role="dialog" aria-modal="true" aria-labelledby="ad-t">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <span></span>
        <h2 id="ad-t">자산</h2>
        <button type="button" class="imp-icon-btn" data-ad="close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body cd-body" id="ad-body"></div>
      <footer class="cd-foot ad-foot">
        <button type="button" class="cd-btn danger" data-ad="del">${icon('trash', 16)} 지우기</button>
        <button type="button" class="cd-btn" data-ad="edit">자세히 수정</button>
      </footer>
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) { closeSheet(DETAIL); return; }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ad]');
    if (!b) return;
    const act = b.dataset.ad;
    if (act === 'close') closeSheet(DETAIL);
    if (act === 'edit' && curId) { const id = curId; closeSheet(DETAIL); setTimeout(() => openAssetForm(id), 120); }
    if (act === 'del' && curId) { const id = curId; closeSheet(DETAIL); deleteAsset(id); }
    if (act === 'save') quickSave();
    if (act === 'same') quickSame();
    if (act === 'step') stepAmount(Number(b.dataset.v) || 0);
  });
  el.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'ad-amt') paintWords();
  });
  el.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).id === 'ad-amt' && e.key === 'Enter') { e.preventDefault(); quickSave(); }
  });
}

function amtInput() { return document.getElementById('ad-amt') as HTMLInputElement | null; }

function paintWords() {
  const inp = amtInput(), w = document.getElementById('ad-words'), btn = document.querySelector<HTMLButtonElement>('[data-ad="save"]');
  const a = find(curId);
  if (!inp || !w || !a) return;
  const v = Number(inp.value);
  const ok = inp.value.trim() !== '' && Number.isFinite(v);
  const diff = ok ? v - (Number(a.amount) || 0) : 0;
  w.textContent = !ok ? '' : `${krwWords(v) || '0원'}${diff ? `, 지금보다 ${signed(diff)}` : ''}`;
  if (btn) btn.disabled = !ok || !diff;
}

function stepAmount(d: number) {
  const inp = amtInput();
  if (!inp) return;
  inp.value = String(Math.max(0, (Number(inp.value) || 0) + d));
  paintWords();
}

function quickSave() {
  const a = find(curId), inp = amtInput();
  if (!a || !inp || isAutoAsset(a)) return;
  const v = Number(inp.value);
  if (inp.value.trim() === '' || !Number.isFinite(v)) { toast('금액을 숫자로 적어 주세요'); return; }
  const diff = v - (Number(a.amount) || 0);
  markChecked(a, todayKey(), v);
  after();
  paintDetail();
  showBadge(diff ? `${signed(diff)} 반영했어요` : '금액을 확인했어요');
}

function quickSame() {
  const a = find(curId);
  if (!a) return;
  markChecked(a, todayKey(), Number(a.amount) || 0);
  after();
  paintDetail();
  showBadge('그대로라고 적어 뒀어요');
}

/** 금액 흐름 작은 그래프 (기록 2개 이상일 때) */
function chart(a: Asset): string {
  const pts = (a.history || []).slice(-24);
  // 마지막 기록부터 오늘까지는 그 금액 그대로다
  const tk = todayKey();
  if (pts.length && pts[pts.length - 1].d < tk) pts.push({ d: tk, v: pts[pts.length - 1].v });
  if (pts.length < 2 || new Set(pts.map((p) => p.v)).size < 2) return '<p class="cd-note ad-empty-chart">금액을 고칠 때마다 여기에 흐름이 그려져요.</p>';
  const W = 300, H = 72;
  const vs = pts.map((p) => p.v);
  const min = Math.min(...vs), max = Math.max(...vs), range = Math.max(max - min, 1);
  // 날짜 간격대로 놓아 오래 안 바뀐 구간이 길게 보이게 한다
  const d0 = pts[0].d, span = Math.max(1, daysBetween(d0, pts[pts.length - 1].d));
  const xy = pts.map((p) => [(daysBetween(d0, p.d) / span) * W, H - 6 - ((p.v - min) / range) * (H - 14)]);
  // 계단 모양: 다음 기록 전까지는 그 금액 그대로다
  let line = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let i = 1; i < xy.length; i++) line += ` H${xy[i][0].toFixed(1)} V${xy[i][1].toFixed(1)}`;
  const area = `${line} V${H} H0 Z`;
  const up = vs[vs.length - 1] >= vs[0];
  const col = up ? 'var(--c-pos)' : 'var(--c-neg)';
  const last = xy[xy.length - 1];
  return `<figure class="ad-chart" aria-label="${md(d0)}부터 금액 흐름, 가장 적을 때 ${fmtShort(min)}, 가장 많을 때 ${fmtShort(max)}">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <path d="${area}" fill="${col}" opacity=".1"/>
      <path d="${line}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
      <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.5" fill="${col}"/>
    </svg>
    <figcaption><span>${md(d0)}</span><span class="bal-amt">최고 ${fmtShort(max)}</span><span>오늘</span></figcaption>
  </figure>`;
}

/** 최근 바뀐 기록 몇 개 */
function recent(a: Asset): string {
  const pts = a.history || [];
  if (pts.length < 2) return '';
  const rows = [];
  for (let i = pts.length - 1; i >= 1 && rows.length < 5; i--) {
    const d = pts[i].v - pts[i - 1].v;
    rows.push(`<li><span>${md(pts[i].d)}</span><b class="bal-amt">${fmtShort(pts[i].v)}</b><em class="${d >= 0 ? 'pos' : 'neg'}">${signed(d)}</em></li>`);
  }
  return `<section class="cd-sec ad-sec"><h3 class="ad-h">최근 바뀐 금액</h3><ul class="ad-log">${rows.join('')}</ul></section>`;
}

function savingsBlock(a: Asset): string {
  const r = assetSavings(a, todayKey());
  if (!r) return '';
  const when = r.daysLeft > 0 ? `D-${r.daysLeft}` : r.daysLeft === 0 ? '오늘' : '지남';
  const pct = r.kind === 'installment' && r.paidSoFar != null ? Math.min(100, Math.round((r.paidSoFar / r.principal) * 100)) : null;
  return `<section class="cd-sec ad-sec ad-sav">
    <h3 class="ad-h">만기 <small>${md(a.maturity!)} ${when}</small></h3>
    <div class="ad-grid">
      <div><span>세후 받는 돈</span><b class="bal-amt">${fmtShort(r.payout)}</b></div>
      <div><span>이자 (세후)</span><b class="bal-amt">${fmtShort(r.interest - r.tax)}</b></div>
      <div><span>원금</span><b class="bal-amt">${fmtShort(r.principal)}</b></div>
      <div><span>금리</span><b>${a.rate}%${a.compound ? ' 복리' : ''}</b></div>
    </div>
    ${pct != null ? `<div class="ad-prog" role="img" aria-label="원금 중 ${pct}% 냈어요"><i style="width:${pct}%"></i></div><p class="cd-note">${r.months}개월 중 원금 ${pct}% 냈어요</p>` : ''}
    ${a.toLedger ? '<p class="cd-note">만기 수령액을 잔고 예측에 넣었어요.</p>' : ''}
  </section>`;
}

function paintDetail() {
  const a = find(curId), body = document.getElementById('ad-body');
  if (!body) return;
  if (!a) { closeSheet(DETAIL); return; }
  const dk = todayKey();
  const type = ASSET_TYPES[a.type] || ASSET_TYPES.other;
  const col = PURPOSE_COLORS[a.purpose] || 'var(--k5t)';
  const ch = assetChange(a, dk);
  const stale = staleDays(a, dk);
  const seen = a.checkedAt;
  const auto = isAutoAsset(a);
  const t = document.getElementById('ad-t');
  if (t) t.textContent = a.name;

  const quick = auto
    ? `<p class="cd-note ad-auto">${icon('repeat', 14)} ${a.link === 'ledger' ? '가계부 잔고를 따라 금액이 알아서 바뀌어요.' : '가입일부터 낸 돈으로 금액이 매달 알아서 늘어나요.'}</p>`
    : `<section class="cd-sec ad-sec ad-quick${stale ? ' stale' : ''}">
        <h3 class="ad-h"><label for="ad-amt">지금 금액</label>${stale ? `<small class="ad-stale">${ago(stale)} 금액이에요</small>` : seen ? `<small>${ago(daysBetween(seen, dk))} 확인</small>` : ''}</h3>
        <div class="ad-inrow">
          <input id="ad-amt" type="number" inputmode="numeric" value="${Number(a.amount) || 0}" aria-describedby="ad-words">
          <button type="button" class="cd-btn primary" data-ad="save" disabled>업데이트</button>
        </div>
        <div class="ad-words" id="ad-words" aria-live="polite"></div>
        <div class="ad-steps">${[-1_000_000, -100_000, 100_000, 1_000_000].map((v) => `<button type="button" data-ad="step" data-v="${v}">${v > 0 ? '+' : '−'}${fmtShort(Math.abs(v))}</button>`).join('')}
          ${stale ? '<button type="button" class="ad-same" data-ad="same">그대로예요</button>' : ''}</div>
      </section>`;

  body.innerHTML = `
    <div class="ad-hero">
      <div class="ad-id">
        <span class="asset-icon cat-ic ${ASSET_TONE[a.type] || 'k5'}">${icon(ASSET_ICON[a.type] || 'box', 20)}</span>
        <span class="ad-tags"><span>${esc(type.label)}</span><span class="purpose-tag" style="background:color-mix(in srgb, ${col} 14%, transparent);color:color-mix(in srgb, ${col} 65%, var(--c-text));border-color:transparent">${esc(a.purpose)}</span>${a.link === 'ledger' ? '<span class="asset-link-tag">가계부 연동</span>' : ''}</span>
      </div>
      <div class="ad-amt bal-amt">${(Number(a.amount) || 0) < 0 ? '−' : ''}${fmtFull(Math.abs(Number(a.amount) || 0))}</div>
      ${ch ? `<div class="ad-change ${ch.delta > 0 ? 'pos' : ch.delta < 0 ? 'neg' : ''}">한 달 전보다 <b class="bal-amt">${ch.delta ? signed(ch.delta) : '그대로'}</b></div>` : ''}
      ${auto && (a.history || []).length < 2 ? '' : chart(a)}
    </div>
    ${quick}
    ${savingsBlock(a)}
    ${recent(a)}
    ${a.memo ? `<section class="cd-sec ad-sec"><h3 class="ad-h">메모</h3><p class="ad-memo">${esc(a.memo)}</p></section>` : ''}`;
  paintWords();
}

export function openAssetDetail(id: string) {
  if (!find(id)) return;
  ensureDetail();
  curId = id;
  paintDetail();
  openSheet(DETAIL);
}

// ── 한꺼번에 업데이트 ────────────────────────────────────
function ensureBulk() {
  if (document.getElementById(BULK)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay cd-overlay';
  el.id = BULK;
  el.innerHTML = `
    <div class="sheet-panel imp-panel cd-panel ab-panel" role="dialog" aria-modal="true" aria-labelledby="ab-t">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <span></span>
        <h2 id="ab-t">금액 한꺼번에 업데이트</h2>
        <button type="button" class="imp-icon-btn" data-ab="close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body cd-body" id="ab-body"></div>
      <footer class="cd-foot"><button type="button" class="cd-btn primary" data-ab="go"></button></footer>
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el) { closeSheet(BULK); return; }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ab]');
    if (b?.dataset.ab === 'close') closeSheet(BULK);
    if (b?.dataset.ab === 'go') bulkSave();
  });
  el.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.abId) {
      const row = t.closest('.ab-row'), a = find(t.dataset.abId), sub = row?.querySelector<HTMLElement>('.ab-main small');
      const on = bulkChanged(t);
      row?.classList.toggle('changed', on);
      if (sub && a) sub.textContent = on ? `지금보다 ${signed(Number(t.value) - (Number(a.amount) || 0))}` : sub.dataset.base || '';
      paintBulkFoot();
    }
  });
}

function bulkChanged(inp: HTMLInputElement): boolean {
  const a = find(inp.dataset.abId || null);
  return !!a && inp.value.trim() !== '' && Number(inp.value) !== (Number(a.amount) || 0);
}

function bulkInputs() { return [...document.querySelectorAll<HTMLInputElement>(`#${BULK} [data-ab-id]`)]; }

function paintBulkFoot() {
  const btn = document.querySelector<HTMLButtonElement>(`#${BULK} [data-ab="go"]`);
  if (!btn) return;
  const n = bulkInputs().filter(bulkChanged).length;
  btn.textContent = n ? `${n}개 바꾸고 모두 확인` : '모두 그대로예요';
}

function paintBulk() {
  const body = document.getElementById('ab-body');
  if (!body) return;
  const dk = todayKey();
  const all = state.assets || [];
  const manual = all.filter((a) => !isAutoAsset(a));
  const auto = all.filter(isAutoAsset);
  // 오래된 것부터 위에
  const sorted = [...manual].sort((x, y) => (staleDays(y, dk) ?? -1) - (staleDays(x, dk) ?? -1));
  body.innerHTML = `
    <p class="cd-note">통장 앱을 보면서 지금 금액을 적어 주세요. 바뀐 칸만 색이 바뀌어요.</p>
    <div class="ab-list">${sorted.map((a) => {
      const s = staleDays(a, dk);
      return `<label class="ab-row">
        <span class="asset-icon cat-ic ${ASSET_TONE[a.type] || 'k5'}">${icon(ASSET_ICON[a.type] || 'box', 17)}</span>
        <span class="ab-main"><b>${esc(a.name)}</b><small${s ? ' class="ad-stale"' : ''} data-base="${s ? `${ago(s)} 금액` : esc((ASSET_TYPES[a.type] || ASSET_TYPES.other).label)}">${s ? `${ago(s)} 금액` : esc((ASSET_TYPES[a.type] || ASSET_TYPES.other).label)}</small></span>
        <input type="number" inputmode="numeric" data-ab-id="${esc(a.id)}" value="${Number(a.amount) || 0}" aria-label="${esc(a.name)} 금액">
      </label>`;
    }).join('')}</div>
    ${auto.length ? `<p class="cd-note">알아서 맞춰지는 자산은 빠졌어요: ${auto.map((a) => esc(a.name)).join(', ')}</p>` : ''}`;
  paintBulkFoot();
}

function bulkSave() {
  const values: Record<string, number> = {};
  for (const inp of bulkInputs()) {
    if (inp.value.trim() === '') continue;
    const v = Number(inp.value);
    if (Number.isFinite(v)) values[inp.dataset.abId!] = v;
  }
  const n = applyBulkUpdate(state.assets || [], values, todayKey());
  after();
  closeSheet(BULK);
  showBadge(n ? `${n}개 자산 금액을 바꿨어요` : '모든 금액을 확인했어요');
}

export function openAssetBulk() {
  if (!(state.assets || []).some((a) => !isAutoAsset(a))) { toast('직접 적는 자산이 없어요'); return; }
  ensureBulk();
  paintBulk();
  openSheet(BULK);
}
