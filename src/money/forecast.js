// ════════════════════════════════════════════════════════
// money/forecast.js — 잔고 예측
// ════════════════════════════════════════════════════════
import { fixedToCount, ledgerFloorYm } from '../fixedSync';
import { isFixedSpend } from '../insights';
import { DAYS_KR } from '../config';
import { today, dateKey, yyyymm, p2, fmtShort, escapeHtml } from '../utils';
import { state } from '../state';
import { buildForecast, getSpendModel, estimateOn } from '../forecast';
import { simulateBalance, scaleModel } from '../spendModel';
import { outlookNow, OUTLOOK_DAYS } from '../outlookNow';
import { drawForecast } from './forecastChart';
import { cashOutlook, simDays } from '../cashOutlook';
import { fixedFits } from '../fixedSpread';
import { backtestSpend } from '../backtest';
import { getCards, spendEntries } from '../forecast';
import { getMonthCashflow } from './ledgerData';
import { save } from '../state';

let _chartPeriod = 30;

/** 축 눈금은 좁으니 '원'을 빼고 짧게 */
function _axis(v) {
  const a = Math.abs(v), sign = v < 0 ? '\u2212' : '';
  if (a >= 1e8) return sign + (a / 1e8).toFixed(a >= 1e9 ? 0 : 1).replace(/\.0$/, '') + '억';
  if (a >= 1e4) return sign + Math.round(a / 1e4).toLocaleString() + '만';
  return sign + Math.round(a).toLocaleString();
}
let _forecastFilter = 'event';

// ════════════════════════════════════════════════════════
// 예측
// ════════════════════════════════════════════════════════
export function setChartPeriod(days, btn) {
  _chartPeriod = days;
  document.querySelectorAll('.period-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  renderForecast();
}

export function setForecastFilter(filter, btn) {
  _forecastFilter = filter;
  document
    .querySelectorAll('#page-forecast .filter-tab')
    .forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  renderForecastTable();
}

export function renderForecast() {
  // 위험 기준선 입력칸을 항상 저장된 값과 맞춘다 (입력 중이면 건드리지 않음)
  const dl = document.getElementById('danger-line-input');
  if (dl && document.activeElement !== dl) dl.value = state.dangerLine ? state.dangerLine.toLocaleString('ko-KR') : '';
  renderOutlook();
  renderForecastChart();
  renderAccuracy();
  renderMonthlyChart();
  renderForecastTable();
}

// ── 잔고 진단 ───────────────────────────────────────────
/** 다른 화면(홈)에서도 쓰는 요약 */
export function getCashOutlook() {
  return outlookNow().o;
}

const _md = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
const _pct = (p) => (p == null ? '' : p > 0 && p < 0.01 ? '1% 미만' : `${Math.round(p * 100)}%`);

// 잔고를 알 수 있는 금액: 잔고 숨기기를 켜면 흐리게 가린다 (money.css의 .bal-amt)
const _bal = (v) => `<span class="bal-amt">${fmtShort(v)}</span>`;

/** HTML을 돌려준다 (잔고 금액은 .bal-amt로 감싼다) */
export function outlookHeadline(o) {
  const lowTxt = `${_md(o.low.date)}쯤 ${_bal(Math.max(0, o.low.mid))}`;
  if (o.low.mid < 0) return { title: `${_md((o.firstBelow || o.low).date)}쯤 잔고가 모자랄 수 있어요`, sub: `가장 낮을 때 ${_bal(o.low.mid)}까지 내려가요` };
  if (o.level === 'ok') return { title: '앞으로 3개월 잔고는 안전해요', sub: `가장 낮을 때는 ${lowTxt}이에요` };
  return { title: `${_md(o.low.date)}쯤 ${_bal(o.low.mid)}까지 내려가요`, sub: o.pBelow != null ? `위험 기준선 아래로 갈 확률 ${_pct(o.pBelow)}` : '위험 기준선보다 낮아져요' };
}

function renderOutlook() {
  const el = document.getElementById('fc-outlook');
  if (!el) return;
  const { o } = outlookNow();
  const hl = outlookHeadline(o);
  const badge = { ok: '안전', warn: '주의', danger: '위험' }[o.level];
  const until = o.nextIncome ? `${escapeHtml(o.nextIncome.name)}(${o.nextIncome.date.getMonth() + 1}/${o.nextIncome.date.getDate()}) 전까지` : '30일 동안';

  const tiles = [];
  if (o.safeDaily != null) {
    const diff = o.usualDaily ? o.safeDaily - o.usualDaily : 0;
    tiles.push(`<div class="fco-tile${o.safeDaily === 0 ? ' neg' : ''}">
      <span>${until} 하루</span>
      <b>${o.safeDaily === 0 ? '0원' : fmtShort(o.safeDaily)}</b>
      <em>${o.safeDaily === 0 ? '생활비를 아껴도 빠듯해요' : o.usualDaily ? `평소 ${fmtShort(o.usualDaily)}${diff >= 0 ? '보다 여유 있어요' : '보다 줄여야 해요'}` : '써도 안전한 생활비'}</em>
    </div>`);
  }
  tiles.push(`<div class="fco-tile${o.need > 0 ? ' neg' : ''}">
    <span>${o.need > 0 ? '안전하려면' : '가장 낮은 날'}</span>
    <b>${o.need > 0 ? '+' + fmtShort(o.need) : _bal(Math.max(0, o.low.mid))}</b>
    <em>${o.need > 0 ? '더 있거나 덜 써야 해요' : `${o.low.date.getMonth() + 1}월 ${o.low.date.getDate()}일${o.low.bad != null ? `<br>나쁘면 ${_bal(o.low.bad)}` : ''}`}</em>
  </div>`);

  const drivers = o.level !== 'ok' && o.drivers.length
    ? `<p class="fco-drivers">${o.drivers.slice(0, 2).map((d) => `<b>${+d.dk.slice(5, 7)}/${+d.dk.slice(8)} ${escapeHtml(d.name)}</b> ${fmtShort(d.amt)}`).join(', ')}이 가장 크게 끌어내려요</p>`
    : '';

  el.className = `card fc-outlook lv-${o.level}`;
  el.innerHTML = `
    <div class="fco-head">
      <span class="fco-badge">${badge}</span>
      <h2>${hl.title}</h2>
      <p>${hl.sub}</p>
    </div>
    <div class="fco-tiles">${tiles.join('')}</div>
    ${drivers}
    <details class="fco-whatif" ${_whatIf.open ? 'open' : ''}>
      <summary>이걸 사면 어떻게 될까?</summary>
      <form class="fco-wi-row" data-fco-whatif>
        <span class="setting-input-wrap"><input type="text" inputmode="numeric" id="fco-amt" class="setting-input" placeholder="금액" aria-label="살 물건 금액" value="${_whatIf.amt ? _whatIf.amt.toLocaleString() : ''}" autocomplete="off"><span class="unit">원</span></span>
        <button type="submit" class="btn btn-primary">계산</button>
      </form>
      <div id="fco-result">${_whatIf.html || ''}</div>
    </details>
    ${o.probabilistic ? '' : '<p class="fco-note">가계부를 4주 넘게 쓰면 생활비 흔들림까지 넣어 확률로 알려 드려요</p>'}`;
  if (!el.dataset.bound) {
    el.dataset.bound = '1';
    el.addEventListener('submit', (e) => {
      if (!e.target.closest('[data-fco-whatif]')) return;
      e.preventDefault();
      runWhatIf();
    });
    el.addEventListener('toggle', (e) => { if (e.target.classList?.contains('fco-whatif')) _whatIf.open = e.target.open; }, true);
    el.addEventListener('input', (e) => {
      if (e.target.id !== 'fco-amt') return;
      const n = parseInt(e.target.value.replace(/[^\d]/g, ''), 10);
      e.target.value = n ? n.toLocaleString() : '';
    });
  }
}

const _whatIf = { open: false, amt: 0, html: '' };

// ── 예측 정확도: 과거 시점에서 예측했다면 얼마나 맞았을까 ──
let _accCache = null;
let _accOpen = false;
function renderAccuracy() {
  const el = document.getElementById('fc-accuracy');
  if (!el) return;
  const ld = state.ledgerData || {};
  const key = `${Object.keys(ld).length}|${(state.entries || []).length}|${dateKey(today())}`;
  if (_accCache?.key !== key) {
    let bt = null;
    try { bt = backtestSpend(ld, spendEntries(), getCards(), today()); } catch { bt = null; }
    _accCache = { key, bt };
  }
  const bt = _accCache.bt;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const md = (dk) => `${+dk.slice(5, 7)}/${+dk.slice(8)}`;
  const how = `
    <ol class="fca-how">
      <li><b>정해진 돈</b> 월급, 월세, 구독, 카드값처럼 고정 항목에 넣은 돈은 그 날짜에 그 금액 그대로 넣어요.</li>
      <li><b>생활비</b> 지난 1년 가계부에서 고정 항목을 뺀 지출을 주마다 모아, 지금 씀씀이 수준을 따라가요. 한 주만 튀면 덜 믿고, 바뀐 채로 이어지면 따라 움직여요. 주말, 월급 직후, 설과 추석 앞에 더 쓰는 버릇도 기록에서 찾아 넣어요. 1년에 몇 번 크게 나가는 지출은 따로 세요.</li>
      <li><b>카드값</b> 은행 내역에 찍힌 카드 결제(현대카드 결제 등)를 카드사별로 모아, 최근 6개월 중앙값을 평소 결제일에 넣어요. 고정 지출이나 카드 관리에 이미 넣은 카드는 빼요.</li>
      <li><b>공과금처럼 달마다 다른 돈</b> 지난 기록에서 얼마나 달라지는지 재서 범위에 넣어요. 적어 둔 금액보다 늘 많이 나갔으면 최근 금액으로 바꿔 계산해요.</li>
      <li><b>범위와 확률</b> 씀씀이 수준, 하루하루, 큰 지출, 공과금을 함께 흔들어 앞날을 400번 굴려 봐요. 가운데 80%가 차트의 옅은 띠, 가운데 50%가 짙은 띠예요. 위험 기준선 아래로 간 비율이 위험 확률이에요.</li>
    </ol>`;
  let body;
  if (!bt) {
    body = `<p class="fca-sum">가계부가 두 달 넘게 쌓이면 지난 예측이 실제와 얼마나 맞았는지 보여 드려요.</p>`;
  } else {
    const n = bt.windows.length;
    const inB = bt.windows.filter((w) => w.inBand).length;
    const grade = bt.typicalError <= 0.1 ? '잘 맞는 편이에요' : bt.typicalError <= 0.2 ? '대체로 맞아요' : '오차가 큰 편이에요';
    const vsNaive = bt.naiveError != null && bt.naiveError > bt.typicalError + 0.02
      ? `<p class="fca-note">"지난달만큼 또 쓴다"고 단순히 볼 때(오차 ${pct(bt.naiveError)})보다 정확해요.</p>` : '';
    // 한 줄에 하나: 옅은 막대 = 그때 말한 범위, 세로 줄 = 예측, 점 = 실제로 쓴 돈
    const ws = bt.windows.slice(0, 5);
    const lo = Math.min(...ws.flatMap((w) => [w.lo, w.actual])) * 0.96, hi = Math.max(...ws.flatMap((w) => [w.hi, w.actual])) * 1.03;
    const at = (v) => `${(((v - lo) / (hi - lo || 1)) * 100).toFixed(1)}%`;
    const rows = ws.map((w) => `
      <li aria-label="${md(w.from)}부터 ${md(w.to)}까지 예측 ${fmtShort(w.predicted)}, 실제 ${fmtShort(w.actual)}">
        <span class="fcb-when">${md(w.from)}~${md(w.to)}</span><span class="fcb-val">실제 <b>${fmtShort(w.actual)}</b>, 예측 ${fmtShort(w.predicted)}</span>
        <span class="fcb-track"><i class="fcb-band" style="left:${at(w.lo)};width:calc(${at(w.hi)} - ${at(w.lo)})"></i><i class="fcb-mid" style="left:${at(w.predicted)}"></i><i class="fcb-dot${w.inBand ? '' : ' off'}" style="left:${at(w.actual)}"></i></span></li>`).join('');
    body = `
      <p class="fca-sum">생활비 예측 오차는 보통 <b>${pct(bt.typicalError)}</b>, ${grade}</p>
      <p class="fca-sub">지난 ${n}번(30일씩) 그때까지의 가계부만으로 예측해 실제와 비교했어요. 실제 지출이 80% 범위 안에 든 건 ${n}번 중 ${inB}번이에요.</p>
      ${vsNaive}
      <ul class="fcb-list">${rows}</ul>
      <div class="fcb-leg"><span><i class="fcb-band"></i>예상 범위</span><span><i class="fcb-mid"></i>예측</span><span><i class="fcb-dot"></i>실제</span></div>`;
  }
  el.innerHTML = `
    <div class="card-title">예측은 얼마나 맞나요?</div>
    ${body}
    <details class="fca-details" ${_accOpen ? 'open' : ''}><summary>어떻게 계산하나요?</summary>${how}
      <p class="fca-note">고정 항목에 안 넣은 큰 지출(경조사, 병원비 등)과 수입 변화는 예측하지 못해요. 가계부를 꾸준히 적고 고정 항목을 최신으로 두면 더 정확해져요.</p>
    </details>`;
  el.querySelector('details')?.addEventListener('toggle', (e) => { _accOpen = e.target.open; });
}

function runWhatIf() {
  const inp = document.getElementById('fco-amt');
  const amt = parseInt((inp?.value || '').replace(/[^\d]/g, ''), 10) || 0;
  _whatIf.amt = amt;
  if (!amt) { _whatIf.html = ''; renderOutlook(); return; }
  const { fc, model, o } = outlookNow();
  const line = state.dangerLine || 0;
  const now = cashOutlook(fc, model, state.balance, line, { extra: { 1: amt } });
  const rows = [_wiRow('내일 사면', now, o)];
  let verdict, tone = now.level;
  const score = (x) => (x.pBelow ?? (x.low.mid < line ? 1 : 0));
  if (now.level === 'ok') verdict = '지금 사도 괜찮아요';
  else {
    let later = null;
    if (o.nextIncome && o.nextIncome.i + 1 < fc.length) {
      later = cashOutlook(fc, model, state.balance, line, { extra: { [o.nextIncome.i]: amt } });
      rows.push(_wiRow(`${o.nextIncome.date.getMonth() + 1}/${o.nextIncome.date.getDate()} ${escapeHtml(o.nextIncome.name)} 뒤에 사면`, later, o));
    }
    const name = o.nextIncome ? escapeHtml(o.nextIncome.name) : '';
    if (later && later.level === 'ok') { verdict = `${name} 들어온 뒤에 사면 괜찮아요`; tone = 'ok'; }
    else if (later && score(later) + 0.05 < score(now)) { verdict = `${name} 뒤에 사는 게 덜 위험하지만, 그때도 빠듯해요`; tone = later.level; }
    else verdict = now.level === 'danger' ? '지금은 사지 않는 게 좋아요' : '사도 되지만 한동안 아껴 써야 해요';
  }
  _whatIf.html = `<p class="fco-verdict lv-${tone}">${verdict}</p><ul class="fco-wi-list">${rows.join('')}</ul>`;
  renderOutlook();
}

function _wiRow(label, x, base) {
  const p = x.pBelow != null ? `<span>위험 확률 ${_pct(base.pBelow)} → <b class="${x.pBelow > base.pBelow + 0.05 ? 'neg' : ''}">${_pct(x.pBelow)}</b></span>` : '';
  return `<li><em>${label}</em><span>가장 낮을 때 <b>${_bal(x.low.mid)}</b></span>${p}</li>`;
}

// 생활비를 몇 % 바꿔 볼지 (0이면 그대로). 화면에서만 쓰고 저장하지 않는다
let _scn = 0;

export function renderForecastChart() {
  const el = document.getElementById('forecast-chart');
  if (!el) return;
  const model = estimateOn() ? getSpendModel() : null;
  const base = buildForecast(_chartPeriod, [], { model });
  if (!base.length) { el.innerHTML = ''; return; }
  const m2 = model?.ok && _scn ? scaleModel(model, 1 + _scn / 100) : model;
  const fc = m2 === model ? base : buildForecast(_chartPeriod, [], { model: m2 });
  const sim = m2?.ok ? _simulate(fc, m2) : null;
  drawForecast(el, { fc, sim, compare: fc === base ? null : base, line: state.dangerLine || 0, axis: _axis, bal: _bal });
  _renderEstimateNote(model, sim);
  _renderScenario(model);
}

/** '생활비를 바꾸면' 조절 막대 */
function _renderScenario(model) {
  const el = document.getElementById('fc-scenario');
  if (!el) return;
  if (!model?.ok) { el.innerHTML = ''; return; }
  if (!el.dataset.bound) {
    el.dataset.bound = '1';
    el.innerHTML = `
      <div class="fcs-head"><label for="fcs-range">생활비를 바꾸면?</label><b id="fcs-val"></b></div>
      <input type="range" id="fcs-range" min="-40" max="40" step="5" value="0">
      <p id="fcs-out" aria-live="polite"></p>`;
    const r = el.querySelector('#fcs-range');
    r.addEventListener('input', () => { _scn = Number(r.value) || 0; _scnLabel(); });
    r.addEventListener('change', () => renderForecastChart());
  }
  _scnLabel();
  const out = document.getElementById('fcs-out');
  if (!_scn) { out.textContent = '막대를 움직이면 1년 뒤 잔고와 위험 확률이 어떻게 달라지는지 보여 드려요'; return; }
  const k = 1 + _scn / 100;
  const m2 = scaleModel(model, k);
  const { o } = outlookNow();
  const o2 = cashOutlook(buildForecast(OUTLOOK_DAYS, [], { model: m2 }), m2, state.balance, state.dangerLine || 0);
  const y1 = buildForecast(365, [], { model }), y2 = buildForecast(365, [], { model: m2 });
  const diff = y2[y2.length - 1].balance - y1[y1.length - 1].balance;
  out.innerHTML = `1년 뒤 잔고가 <b>${fmtShort(Math.abs(diff))} ${diff >= 0 ? '늘어요' : '줄어요'}</b>. ` +
    (Math.round(o.pBelow * 100) === Math.round(o2.pBelow * 100)
      ? `3개월 안 위험 확률은 ${_pct(o2.pBelow)}로 같아요.`
      : `3개월 안 위험 확률은 ${_pct(o.pBelow)}에서 <b>${_pct(o2.pBelow)}</b>${josaRo(o2.pBelow)} ${o2.pBelow < o.pBelow ? '줄어요' : '올라가요'}.`);
}
const josaRo = (p) => (p > 0 && p < 0.01 ? '으로' : '로');

function _scnLabel() {
  const v = document.getElementById('fcs-val');
  const model = outlookNow().model;
  if (!v || !model?.ok) return;
  const now = fmtShort(Math.round(model.daily * (1 + _scn / 100)));
  v.textContent = _scn ? `${_scn > 0 ? '+' : '\u2212'}${Math.abs(_scn)}%, 하루 ${now}` : `지금처럼 하루 ${now}`;
  const r = document.getElementById('fcs-range');
  if (r) { r.value = String(_scn); r.style.setProperty('--p', `${((_scn + 40) / 80) * 100}%`); r.setAttribute('aria-valuetext', v.textContent); }
}

function _simulate(fc, model) {
  const days = simDays(fc);
  // 같은 데이터면 같은 결과 (다시 그려도 띠가 흔들리지 않게)
  const seed = Math.round(state.balance) ^ (fc.length * 2654435761) ^ Math.round(model.daily * 7);
  return simulateBalance(state.balance, days, model, state.dangerLine, { seed });
}

function _renderEstimateNote(model, sim) {
  const el = document.getElementById('fc-est-note');
  if (!el) return;
  const on = estimateOn();
  const btn = (label) => `<button type="button" class="fc-est-toggle" data-fc-est="${on ? 'off' : 'on'}">${label}</button>`;
  if (!on) {
    el.innerHTML = `<div class="fc-est-row"><span>고정 항목과 카드값만으로 계산하고 있어요</span>${btn('생활비 넣기')}</div>`;
    return;
  }
  if (!model?.ok) {
    el.innerHTML = '<div class="fc-est-row"><span>가계부를 4주 넘게 쓰면 평소 생활비도 예측에 넣어 드려요</span></div>';
    return;
  }
  let html = `<div class="fc-est-row"><span>지난 ${model.months}개월 가계부를 보고 생활비 하루 약 <b>${fmtShort(Math.round(model.daily))}</b>을 함께 뺐어요</span>${btn('빼고 보기')}</div>`;
  if (model.lumpy && model.lumpy >= 1000) {
    html += `<p class="fc-shift">1년에 몇 번 크게 나간 지출(보험료, 세금, 가전 등)도 한 달 <b>${fmtShort(Math.round(model.lumpy * 30.4))}</b>꼴로 나눠 넣었어요.</p>`;
  }
  if (model.billStreams?.length) {
    const list = model.billStreams.map((b) => `${escapeHtml(b.name)} 매월 ${b.day}일 약 ${fmtShort(b.amount)}`).join(', ');
    html += `<p class="fc-shift">은행 내역에서 찾은 카드값도 넣었어요: <b>${list}</b>. 고정 지출에 카드값을 등록하면 그 금액을 대신 써요.</p>`;
  }
  if (model.shift && Math.abs(model.shift) >= 0.1) {
    const up = model.shift > 0;
    html += `<p class="fc-shift">요즘 생활비가 평소보다 <b>${Math.round(Math.abs(model.shift) * 100)}% ${up ? '많아요' : '적어요'}</b>. 당분간 이 수준으로 보고, 뒤로 갈수록 평소 쪽으로 돌아가게 했어요.</p>`;
  }
  const moved = [...fixedFits(state.ledgerData || {}, state.entries || [], today())].filter(([, f]) => f.moved)
    .map(([id, f]) => { const e = state.entries.find((x) => x.id === id); return `${escapeHtml(e.name)} ${fmtShort(f.amount)}`; });
  if (moved.length) html += `<p class="fc-shift">실제로 나간 금액이 적어 둔 것보다 늘 많아서 최근 금액으로 계산했어요: <b>${moved.join(', ')}</b></p>`;
  el.innerHTML = html;
}

export function toggleForecastEstimate(on) {
  state.forecastEstimate = !!on;
  save();
  renderForecast();
}

export function renderMonthlyChart() {
  const now = today();
  const months = [];
  const model = estimateOn() ? getSpendModel() : null;
  let anyVariable = false;

  for (let i = -2; i <= 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const ym = yyyymm(d);
    // 지난 달과 이번 달은 앱 전체와 같은 기준(getMonthCashflow: 고정 + 기록, 기록으로 들어온 고정은 한 번만, 격주, 카드값)
    // 이번 달은 남은 날 생활비 추정을 더하고, 다음 달부터는 그 달에 셀 고정 항목 + 생활비 추정
    const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const daily = model?.ok ? model.daily : 0;
    let income, expense, variable;
    if (i <= 0) {
      const cf = getMonthCashflow(d.getFullYear(), d.getMonth());
      const rest = i === 0 ? daily * (dim - now.getDate()) : 0;
      income = cf.income;
      expense = cf.expense + rest;
      variable = cf.ledgerExpense + rest;
    } else {
      const fixed = fixedToCount(state.entries, state.ledgerData, ym, ledgerFloorYm(state.ledgerData));
      income = fixed.filter((e) => e.type === 'income').reduce((s2, e) => s2 + (Number(e.amount) || 0), 0);
      variable = daily * dim;
      expense = fixed.filter(isFixedSpend).reduce((s2, e) => s2 + (Number(e.amount) || 0), 0) + variable;
    }
    if (variable > 0) anyVariable = true;

    months.push({
      label: `${d.getMonth() + 1}월`,
      income: Math.round(income),
      expense: Math.round(expense),
      variable: Math.round(variable),
      future: i > 0,
      current: i === 0 && daily > 0 && now.getDate() < dim,
    });
  }

  // 기록을 시작하기 전 지난 달(수입, 지출 모두 0)은 빈 줄만 남으니 뺀다
  while (months.length && !months[0].future && !months[0].current && !months[0].income && !months[0].expense) months.shift();
  const maxVal = Math.max(...months.map((m) => Math.max(m.income, m.expense)), 1);
  const el = document.getElementById('monthly-chart');
  if (!el) return;
  if (months.every((m) => !m.income && !m.expense)) {
    el.innerHTML = '<div class="empty-state" style="padding:18px 0"><div class="empty-state-desc">월급, 월세 같은 고정 항목을 넣으면<br>달마다 들어오고 나갈 돈을 보여 드려요</div></div>';
    return;
  }

  el.innerHTML = `
    <div class="monthly-chart-bar">
      ${months
        .map(
          (m) => `
            <div>
              <div style="font-size:var(--fs-micro);color:var(--text3);margin-bottom:4px;font-weight:600">${m.label}${m.future && m.variable ? ' <span style="font-weight:500">(예상)</span>' : m.current ? ' <span style="font-weight:500">(예상 포함)</span>' : ''}</div>
              <div class="bar-row">
                <span class="bar-label" style="color:var(--green2)">수입</span>
                <div class="bar-track">
                  <div class="bar-fill income" style="width:${((m.income / maxVal) * 100).toFixed(1)}%"></div>
                </div>
                <span class="bar-value" style="color:var(--green2)">${fmtShort(m.income)}</span>
              </div>
              <div class="bar-row">
                <span class="bar-label" style="color:var(--red2)">지출</span>
                <div class="bar-track">
                  <div class="bar-fill expense" style="width:${((m.expense / maxVal) * 100).toFixed(1)}%"></div>
                </div>
                <span class="bar-value" style="color:var(--red2)">${fmtShort(m.expense)}</span>
              </div>
            </div>
          `
        )
        .join('<div style="height:8px"></div>')}
    </div>
    ${anyVariable ? '<div class="fc-month-note">지출에는 가계부 생활비가 들어 있어요. 고정 항목처럼 이미 따로 센 지출은 빼고 계산했어요.</div>' : ''}
  `;
}

// 사용자가 펼치거나 접은 달 (키: 'YYYY-M'). 기본값은 이번 달과 위험한 달만 펼침
const _monthToggle = new Map();

export function renderForecastTable() {
  const fc = buildForecast(365);
  const todayKey = dateKey(today());
  // 달별로 묶기
  const months = [];
  for (const f of fc) {
    const key = `${f.date.getFullYear()}-${f.date.getMonth() + 1}`;
    let g = months[months.length - 1];
    if (!g || g.key !== key) { g = { key, y: f.date.getFullYear(), m: f.date.getMonth() + 1, days: [], inc: 0, exp: 0, min: Infinity, danger: 0 }; months.push(g); }
    g.days.push(f);
    g.inc += f.income; g.exp += f.expense;
    if (f.balance < g.min) g.min = f.balance;
    if (f.balance < state.dangerLine) g.danger++;
  }

  let html = '';
  months.forEach((g, idx) => {
    const rows = g.days.filter((f) => {
      if (_forecastFilter === 'event' && f.income === 0 && f.expense - (f.est || 0) === 0) return false;
      if (_forecastFilter === 'danger' && f.balance >= state.dangerLine) return false;
      return true;
    });
    if (!rows.length) return;
    const open = _monthToggle.has(g.key) ? _monthToggle.get(g.key) : (idx === 0 || g.danger > 0);
    const end = g.days[g.days.length - 1].balance;
    html += `<tr class="month-header fc-month${open ? ' open' : ''}${g.danger ? ' has-danger' : ''}" data-month="${g.key}" role="button" tabindex="0" aria-expanded="${open}">
      <td colspan="3"><div class="fc-month-row">
        <span class="fc-month-name">${g.y}년 ${g.m}월</span>
        ${g.danger ? `<span class="fc-month-badge">위험 ${g.danger}일</span>` : ''}
        <span class="fc-month-end">월말 ${_bal(end)}</span>
        <span class="fc-month-chev" aria-hidden="true"></span>
      </div></td></tr>`;
    if (!open) return;
    for (const f of rows) {
      const isDanger = f.balance < state.dangerLine;
      const dow = f.date.getDay();
      const isToday = dateKey(f.date) === todayKey;
      const fixedOut = f.expense - (f.est || 0);
      const names = f.events.filter((e) => !e.estimate || e.amt > 0).map((e) => escapeHtml(e.name));
      const sub = names.length ? names.slice(0, 2).join(', ') + (names.length > 2 ? ` 외 ${names.length - 2}` : '') : f.est ? '생활비 예상' : '';
      const net = f.income - f.expense;
      html += `
      <tr class="${isDanger ? 'danger' : f.income > 0 ? 'income-row' : ''}${isToday ? ' is-today' : ''}">
        <td class="col-date"><b>${g.m}/${p2(f.date.getDate())} <span class="dw${dow === 0 ? ' sun' : dow === 6 ? ' sat' : ''}">${DAYS_KR[dow]}</span></b>${sub ? `<small>${sub}</small>` : ''}</td>
        <td class="col-chg">${f.income > 0 ? `<span class="in">+${fmtShort(f.income)}</span>` : ''}${fixedOut > 0 ? `<span class="out">\u2212${fmtShort(fixedOut)}</span>` : ''}${f.est ? `<span class="out est">${fixedOut > 0 ? '생활비 ' : ''}\u2212${fmtShort(f.est)}</span>` : ''}${!f.income && !f.expense ? '<span class="zero">-</span>' : ''}</td>
        <td class="col-bal${isDanger ? ' danger' : ''}">${_bal(f.balance)}${net && isDanger ? '<small>기준선 아래</small>' : ''}</td>
      </tr>`;
    }
  });
  if (!html) html = `<tr><td colspan="3" class="fc-empty">${_forecastFilter === 'danger' ? '1년 동안 위험한 날이 없어요' : '표시할 날이 없어요'}</td></tr>`;

  const el = document.getElementById('forecast-tbody');
  if (el) {
    el.innerHTML = html;
    if (!el.dataset.accordion) {
      el.dataset.accordion = '1';
      const toggle = (row) => {
        const key = row.dataset.month;
        _monthToggle.set(key, !row.classList.contains('open'));
        renderForecastTable();
      };
      el.addEventListener('click', (e) => { const row = e.target.closest('tr.fc-month'); if (row) toggle(row); });
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const row = e.target.closest('tr.fc-month'); if (row) { e.preventDefault(); toggle(row); }
      });
    }
  }
}
