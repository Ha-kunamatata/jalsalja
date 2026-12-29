// ════════════════════════════════════════════════════════
// money/report.js — 통계 리포트
// ════════════════════════════════════════════════════════
import { fixedActiveIn } from '../fixedSync';
import { openYearReview } from './yearReview';
import { buildYearReview, reviewYearFor } from '../yearReview';
import { openYearStory, hasStory } from '../storyView';
import { CAT_COLORS, LEDGER_CAT_COLORS } from '../config';
import { getMonthBudget, getMonthActual } from '../budget';
import { computeStreak } from '../streak';
import { today, yyyymm, p2, fmtShort, fmtSigned, escapeHtml } from '../utils';
import { state } from '../state';
import { hasGeminiKey, renderMarkdown, getWeeklyCoachingInsight } from '../ai';
import { getMonthCashflow, isSpend } from './ledgerData';
import { monthSpendLines, monthCategoryTotals } from '../monthSpend';
import { spendPace } from '../spendPace';
import { icon } from './icons';
import { renderRecat } from './recat';
import { replaceOldCategoryNames } from '../categoryNames';

let _annualReviewYear = null;
let _annualReviewListenerReady = false;

// ════════════════════════════════════════════════════════
// 리포트 탭 (고퀄리티 전면 개편)
// ════════════════════════════════════════════════════════

// 차트 팔레트: 테마 토큰. 도넛과 범례는 큰 순서대로 이 색을 쓴다
const CHART_PALETTE = ['var(--k1t)', 'var(--k0t)', 'var(--k2t)', 'var(--k4t)', 'var(--k3t)', 'var(--k5t)'];
const _pal = (i) => CHART_PALETTE[i % CHART_PALETTE.length];
const _catTone = (cat) => CAT_COLORS[cat] || LEDGER_CAT_COLORS[cat] || 'var(--k5t)';

function _calcHealthScore(cf) {
  const { income, expense } = cf;
  const now = today();

  // 저축률 (0~25)
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;
  const savPts = savingsRate >= 20 ? 25 : savingsRate >= 10 ? 18 : savingsRate >= 0 ? 10 : 0;

  // 지출비율 (0~20)
  const expenseRatio = income > 0 ? Math.round((expense / income) * 100) : 100;
  const expPts = expenseRatio <= 70 ? 20 : expenseRatio <= 85 ? 12 : expenseRatio <= 100 ? 5 : 0;

  // 할부비중 (0~15)
  const halbuAmt = state.entries
    .filter(e => e.type === 'expense' && e.repeat === '매월' && e.category === '할부' && fixedActiveIn(e, yyyymm(now)))
    .reduce((s, e) => s + e.amount, 0);
  const halbuPct = expense > 0 ? Math.round((halbuAmt / expense) * 100) : 0;
  const halbuPts = halbuPct <= 10 ? 15 : halbuPct <= 25 ? 9 : halbuPct <= 40 ? 4 : 0;

  // 활성 할부 수 (0~10)
  const activeHalbu = state.entries.filter(
    e => e.category === '할부' && e.repeat === '매월' && fixedActiveIn(e, yyyymm(now))
  ).length;
  const halbuCntPts = activeHalbu <= 2 ? 10 : activeHalbu <= 5 ? 6 : 2;

  // 연속 기록 스트릭 (0~15)
  const { count: streak } = computeStreak(state.ledgerData);
  const streakPts = streak >= 14 ? 15 : streak >= 7 ? 10 : streak >= 3 ? 5 : 0;

  // 예산 준수율 (0~15) — 예산 미설정 시 중립 8점
  const budget = getMonthBudget(state.budgets || {}, now.getFullYear(), now.getMonth());
  const budgetCats = Object.keys(budget);
  let budgetPts = 8;
  let budgetCompliance = null; // null = 예산 없음
  if (budgetCats.length > 0) {
    const actual = getMonthActual(state.ledgerData, now.getFullYear(), now.getMonth());
    const overCount = budgetCats.filter(cat => (actual[cat] || 0) > budget[cat]).length;
    const ratio = overCount / budgetCats.length;
    budgetPts = ratio === 0 ? 15 : ratio <= 0.2 ? 10 : ratio <= 0.5 ? 5 : 0;
    budgetCompliance = Math.round((1 - ratio) * 100);
  }

  const score = Math.max(0, Math.min(100, savPts + expPts + halbuPts + halbuCntPts + streakPts + budgetPts));
  const grade = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 45 ? 'C' : score >= 30 ? 'D' : 'F';
  const color = score >= 70 ? 'var(--green2)' : score >= 45 ? 'var(--yellow)' : 'var(--red2)';
  const label = score >= 70 ? '우수' : score >= 45 ? '양호' : '주의';
  return { score, grade, color, label, savingsRate, expenseRatio, halbuPct, streak, budgetCompliance };
}

function _calcMonthCF(d) {
  const cf = getMonthCashflow(d.getFullYear(), d.getMonth());
  return { income: cf.income, expense: cf.expense, net: cf.net, ym: cf.ym };
}

function _buildDonutSvg(cats, total, R = 52, CX = 60, CY = 60, hole = 0.48) {
  if (!cats.length || total === 0) return '';
  let paths = '', angle = -Math.PI / 2;
  cats.forEach(([name, amt], ci) => {
    const pct = amt / total;
    const a = pct * 2 * Math.PI;
    const x1 = CX + R * Math.cos(angle), y1 = CY + R * Math.sin(angle);
    const x2 = CX + R * Math.cos(angle + a), y2 = CY + R * Math.sin(angle + a);
    const large = a > Math.PI ? 1 : 0;
    const col = name ? _pal(ci) : 'var(--c-text4)'; // 이름 없는 조각은 '그 밖에'
    // 분류가 하나뿐이면 시작과 끝이 겹쳐 호가 사라지니 원으로 그린다
    if (pct > 0.9999) { paths += `<circle cx="${CX}" cy="${CY}" r="${R}" fill="${col}" opacity="0.88"/>`; return; }
    paths += `<path d="M${CX},${CY} L${x1.toFixed(1)},${y1.toFixed(1)} A${R},${R} 0 ${large},1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${col}" opacity="0.88"/>`;
    angle += a;
  });
  paths += `<circle cx="${CX}" cy="${CY}" r="${Math.round(R * hole)}" fill="var(--bg2)"/>`;
  return paths;
}




// ════════════════════════════════════════════════════════
// 연간 히트맵 (GitHub contribution style)
// ════════════════════════════════════════════════════════
export function _renderHeatmap(year) {
  const el = document.getElementById('ledger-heatmap');
  if (!el) return;

  // 해당 연도의 모든 일별 지출 수집
  const dayExp = {};
  const yearPfx = `${year}-`;
  for (const [dk, items] of Object.entries(state.ledgerData || {})) {
    if (!dk.startsWith(yearPfx)) continue;
    const exp = items.filter(isSpend).reduce((s, i) => s + i.amount, 0);
    if (exp > 0) dayExp[dk] = exp;
  }

  const maxExp = Math.max(...Object.values(dayExp), 1);
  const jan1 = new Date(year, 0, 1);
  const startDow = jan1.getDay(); // 0=일
  const totalDays = (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 366 : 365;

  const cellSize = 13, gap = 2;
  const cols = Math.ceil((totalDays + startDow) / 7);
  const W = cols * (cellSize + gap);
  const H = 7 * (cellSize + gap);

  let cells = '';
  const monthLabels = [];
  let lastMonth = -1;

  for (let i = 0; i < totalDays + startDow; i++) {
    const col = Math.floor(i / 7);
    const row = i % 7;
    if (i < startDow) continue; // 첫 주 빈칸
    const dayIdx = i - startDow;
    const d = new Date(year, 0, dayIdx + 1);
    const dk = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    const exp = dayExp[dk] || 0;
    const intensity = exp > 0 ? Math.min(1, exp / maxExp) : 0;

    // 월 레이블
    if (d.getMonth() !== lastMonth && row === 0) {
      lastMonth = d.getMonth();
      monthLabels.push({ col, label: `${d.getMonth() + 1}월` });
    }

    const col4 = intensity === 0 ? 'var(--bg4)' :
      intensity < 0.33 ? 'color-mix(in srgb, var(--c-accent) 35%, var(--bg3))' : intensity < 0.66 ? 'color-mix(in srgb, var(--c-accent) 65%, var(--bg3))' : 'var(--c-accent)';
    const x = col * (cellSize + gap);
    const y = row * (cellSize + gap);
    cells += `<rect x="${x}" y="${y + 14}" width="${cellSize}" height="${cellSize}" rx="2" fill="${col4}" opacity="${exp > 0 ? '0.92' : '0.4'}"><title>${dk}: ${exp > 0 ? fmtShort(exp) : '기록 없음'}</title></rect>`;
  }

  const labels = monthLabels.map(({ col, label }) =>
    `<text x="${col * (cellSize + gap)}" y="11" fill="var(--text3)" font-size="10" font-family="Pretendard Variable,Pretendard,sans-serif">${label}</text>`
  ).join('');

  el.innerHTML = `<svg width="${W}" height="${H + 14}" viewBox="0 0 ${W} ${H + 14}" style="overflow:visible">${labels}${cells}</svg>`;
}

// ════════════════════════════════════════════════════════
// 카테고리별 6개월 트렌드 차트
// ════════════════════════════════════════════════════════
let _trendSelectedCats = [];

export function setTrendCategory(cat) {
  if (_trendSelectedCats.includes(cat)) {
    _trendSelectedCats = _trendSelectedCats.filter(c => c !== cat);
  } else if (_trendSelectedCats.length < 4) {
    _trendSelectedCats.push(cat);
  }
  document.querySelectorAll('#report-cat-trend-chips .ledger-tag-btn').forEach(b =>
    b.classList.toggle('active', _trendSelectedCats.includes(b.dataset.cat))
  );
  _renderTrendChart();
}

function _renderCategoryTrend() {
  const chipsEl = document.getElementById('report-cat-trend-chips');
  const chartEl = document.getElementById('report-cat-trend-chart');
  if (!chipsEl || !chartEl) return;

  const now = today();
  const months = [];
  const allCatTotals = {};

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    // 위 '어디에 썼나요'와 같은 기준 (고정 지출 + 카드 + 기록)
    const cats = Object.fromEntries(monthCategoryTotals(monthSpendLines(state.entries || [], state.ledgerData || {}, d.getFullYear(), d.getMonth(), state.cardData || {})).cats);
    for (const [c, v] of Object.entries(cats)) allCatTotals[c] = (allCatTotals[c] || 0) + v;
    months.push({ label: `${d.getMonth() + 1}월`, cats });
  }
  while (months.length > 2 && !Object.keys(months[0].cats).length) months.shift();

  // 상위 6개 카테고리 (6개월 합산 기준)
  const topCats = Object.entries(allCatTotals)
    .sort((a, b) => b[1] - a[1]).slice(0, 6).map(([cat]) => cat);

  if (!topCats.length) {
    chipsEl.innerHTML = '<div style="font-size:var(--fs-caption);color:var(--text3)">데이터 없음</div>';
    chartEl.innerHTML = '';
    return;
  }

  if (_trendSelectedCats.length === 0) _trendSelectedCats = topCats.slice(0, 2);

  chipsEl.innerHTML = topCats.map(cat =>
    `<button class="ledger-tag-btn${_trendSelectedCats.includes(cat) ? ' active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`
  ).join('');

  window._trendMonths = months;
  _renderTrendChart();
}

function _renderTrendChart() {
  const chartEl = document.getElementById('report-cat-trend-chart');
  if (!chartEl) return;
  const months = window._trendMonths;
  if (!months?.length || !_trendSelectedCats.length) {
    chartEl.innerHTML = '<div style="font-size:var(--fs-caption);color:var(--text3);padding:10px 0">카테고리를 선택하세요</div>';
    return;
  }

  const COLORS = CHART_PALETTE;
  const W = 340, H = 168, PAD = { t: 12, b: 24, l: 42, r: 14 };
  const innerW = W - PAD.l - PAD.r, innerH = H - PAD.t - PAD.b;
  const N = months.length, stepX = innerW / Math.max(1, N - 1);
  const top = Math.max(..._trendSelectedCats.flatMap((c) => months.map((m) => m.cats[c] || 0)), 1);
  const rough = top / 3, mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => v >= rough);
  const max = Math.ceil(top / step) * step;
  const X = (i) => (PAD.l + i * stepX).toFixed(1), Y = (v) => (PAD.t + innerH - (v / max) * innerH).toFixed(1);
  let out = '';
  for (let v = 0; v <= max + 1; v += step) {
    out += `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--c-line)"/><text x="${PAD.l - 6}" y="${(+Y(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="var(--c-text3)">${v ? fmtShort(v).replace(/원$/, '') : '0'}</text>`;
  }
  out += months.map((m, i) => `<text x="${X(i)}" y="${H - 5}" text-anchor="middle" font-size="10.5" fill="var(--c-text3)">${m.label}</text>`).join('');
  _trendSelectedCats.forEach((cat, ci) => {
    const col = COLORS[ci % COLORS.length];
    out += `<path d="${months.map((m, i) => `${i ? 'L' : 'M'}${X(i)},${Y(m.cats[cat] || 0)}`).join('')}" fill="none" stroke="${col}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"/>`;
    out += months.map((m, i) => `<circle cx="${X(i)}" cy="${Y(m.cats[cat] || 0)}" r="4" fill="${col}" stroke="var(--c-surface)" stroke-width="1.5"><title>${m.label} ${escapeHtml(cat)} ${fmtShort(m.cats[cat] || 0)}</title></circle>`).join('');
  });
  const legend = _trendSelectedCats.map((cat, ci) => `<span><i style="background:${COLORS[ci % COLORS.length]}"></i>${escapeHtml(cat)} <b>${fmtShort(months[N - 1].cats[cat] || 0)}</b></span>`).join('');
  chartEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="rp-svg" role="img" aria-label="카테고리별 달마다 지출">${out}</svg><div class="rp-leg">${legend}</div>`;
}


// ════════════════════════════════════════════════════════
// AI 주간 소비 코칭 카드
// ════════════════════════════════════════════════════════
export async function renderWeeklyCoachingCard(force = false) {
  const el = document.getElementById('ai-coaching-content');
  if (!el) return;

  if (!hasGeminiKey()) {
    el.innerHTML = `<div style="font-size:var(--fs-caption);color:var(--text3);padding:4px 0">Gemini API 키를 설정하면 AI 소비 코칭을 받을 수 있어요. 설정 탭에서 키를 입력해 주세요.</div>`;
    return;
  }

  const CACHE_KEY = 'cashflow_coaching_cache';
  const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  const TTL = 7 * 24 * 3600 * 1000;
  if (!force && cached && Date.now() - cached.ts < TTL) {
    el.innerHTML = `<div class="ai-coaching-body">${replaceOldCategoryNames(cached.html)}</div>
      <div style="font-size:var(--fs-micro);color:var(--text3);margin-top:8px">마지막 업데이트: ${new Date(cached.ts).toLocaleDateString('ko-KR')}</div>`;
    return;
  }

  el.innerHTML = `<div class="ai-skeleton-wrap"><div class="ai-skeleton" style="width:82%"></div><div class="ai-skeleton" style="width:66%"></div><div class="ai-skeleton" style="width:74%"></div></div>`;

  try {
    const insight = await getWeeklyCoachingInsight(state);
    const html = renderMarkdown(insight);
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), html }));
    el.innerHTML = `<div class="ai-coaching-body">${html}</div>
      <div style="font-size:var(--fs-micro);color:var(--text3);margin-top:8px">방금 업데이트됨</div>`;
  } catch (err) {
    el.innerHTML = `<div style="font-size:var(--fs-caption);color:var(--text3)">${escapeHtml(err.message || 'AI 분석 실패')}</div>`;
  }
}

export function renderReport() {
  const now = today();

  // ── 6개월 데이터 수집 ─────────────────────────────────
  const months = [];
  for (let i = -5; i <= 0; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const cf = _calcMonthCF(d);
    months.push({ label: `${d.getMonth() + 1}월`, ...cf, d });
  }
  const curMonth = months[months.length - 1];
  const prevMonth = months[months.length - 2];
  // 기록을 시작하기 전 달은 0원이 아니라 '모르는 달'이다: 차트에서 뺀다 (비교하려면 두 달은 남긴다)
  while (months.length > 2 && !months[0].income && !months[0].expense) months.shift();

  // ── 이달 요약 헤더 ────────────────────────────────────
  const pace = spendPace(state.entries || [], state.ledgerData || {}, state.cardData || {}, now);
  _renderPace(pace);
  const headerEl = document.getElementById('report-header-card');
  if (headerEl) {
    headerEl.onclick = (e) => {
      if (e.target.closest('[data-ms-open]')) void import('./review').then((m) => m.openReview({ kind: 'month', year: now.getFullYear(), month: now.getMonth() }));
    };
    const savingsRate = curMonth.income > 0
      ? Math.round(((curMonth.income - curMonth.expense) / curMonth.income) * 100)
      : 0;
    const srColor = savingsRate >= 20 ? 'var(--c-pos)' : savingsRate >= 0 ? 'var(--c-text)' : 'var(--c-neg)';
    const netColor = curMonth.net >= 0 ? 'var(--c-pos)' : 'var(--c-neg)';
    const vsInc = prevMonth.income > 0 ? Math.round(((curMonth.income - prevMonth.income) / prevMonth.income) * 100) : 0;
    const at = pace.prev[Math.min(pace.today, pace.prev.length) - 1];
    const vsExp = pace.diff != null && at > 0 ? Math.round((pace.diff / at) * 100) : 0;
    const badge = (pct, label, inv = false) => {
      if (!pct) return '';
      const good = inv ? pct < 0 : pct > 0;
      return `<small>${label} <b style="color:${good ? 'var(--c-pos)' : 'var(--c-neg)'}">${pct > 0 ? '▲' : '▼'}${Math.abs(pct)}%</b></small>`;
    };
    headerEl.innerHTML = `
      <div class="report-hdr-top"><div class="report-hdr-title">${now.getFullYear()}년 ${now.getMonth() + 1}월</div><button type="button" class="ms-open" data-ms-open>${icon('chart', 15)}월 결산</button></div>
      <div class="report-hdr-grid">
        <div class="report-hdr-cell">
          <div class="report-hdr-label">수입</div>
          <div class="report-hdr-val" style="color:var(--green2)">${fmtShort(curMonth.income)}</div>${badge(vsInc, '지난달보다')}
        </div>
        <div class="report-hdr-cell">
          <div class="report-hdr-label">지출</div>
          <div class="report-hdr-val">${fmtShort(curMonth.expense)}</div>${badge(vsExp, '지난달 이맘때보다', true)}
        </div>
        <div class="report-hdr-cell">
          <div class="report-hdr-label">남는 돈</div>
          <div class="report-hdr-val" style="color:${netColor}">${fmtSigned(curMonth.net)}</div>
        </div>
        <div class="report-hdr-cell">
          <div class="report-hdr-label">저축률</div>
          <div class="report-hdr-val" style="color:${srColor}">${savingsRate}%</div>
        </div>
      </div>`;
  }

  // ── 6개월 현금 흐름 SVG 차트 ──────────────────────────
  // 설계: Y축 눈금(좌측)으로 scale 제공 → 바 위 텍스트 불필요 → 겹침 해결
  //       하단 이중 라벨: 월 이름 + 순현금(+/-) → 정보 손실 없음
  const netEl = document.getElementById('report-net-chart');
  const noFlow = months.every(m => !m.income && !m.expense);
  if (netEl && noFlow) {
    netEl.innerHTML = '<div class="empty-state" style="padding:24px 0"><div class="empty-state-desc">수입이나 지출을 기록하면<br>최근 6개월 흐름을 보여 드려요</div></div>';
  } else if (netEl) {
    const isLight = document.body.classList.contains('light-theme');
    const rawMax = Math.max(...months.flatMap(m => [m.income, m.expense]), 1);
    // 눈금은 딱 떨어지는 값으로: 4칸 × (1, 2, 2.5, 5 × 10^n)
    const TICKS = 4;
    const rough = rawMax / TICKS;
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(v => v >= rough) || rough;
    const maxAmt = step * TICKS;
    const tickLabel = (v) => v >= 1e8 ? `${+(v / 1e8).toFixed(1)}억` : v >= 1e4 ? `${+(v / 1e4).toFixed(v % 1e4 ? 1 : 0)}만` : `${Math.round(v)}`;
    const W = 340, H = 220;
    const pT = 34, pR = 6, pB = 30, pL = 44; // 위쪽은 범례 자리
    const chartW = W - pL - pR;
    const chartH = H - pT - pB;
    const mW = chartW / months.length;
    const bW = Math.min(mW * 0.3, 16);
    const gap = 5;

    const gridCol  = isLight ? 'color-mix(in srgb, var(--accent) 8%, transparent)'  : 'var(--c-line)';
    const axisCol  = isLight ? 'color-mix(in srgb, var(--accent) 18%, transparent)'  : 'rgba(255,255,255,0.15)';
    const labelCol = 'var(--c-text3)';
    const incCol   = 'var(--c-pos)';
    const expCol   = 'color-mix(in srgb, var(--c-neg) 75%, transparent)';
    const FONT     = 'Pretendard Variable,Pretendard,sans-serif';

    // ── Y축 라인 ─────────────────────────────────────────
    let grid = `<line x1="${pL}" y1="${pT}" x2="${pL}" y2="${pT+chartH}" stroke="${axisCol}" stroke-width="1.5"/>`;

    // ── Y축 눈금 4개 + 가로 그리드 라인 ─────────────────
    for (let t = 1; t <= TICKS; t++) {
      const val = maxAmt * (t / TICKS);
      const y   = (pT + chartH - chartH * (t / TICKS)).toFixed(1);
      // 그리드 라인
      grid += `<line x1="${pL}" y1="${y}" x2="${W - pR}" y2="${y}" stroke="${gridCol}" stroke-width="1" stroke-dasharray="3 4"/>`;
      // Y축 눈금 텍스트 (우측 정렬, 바와 겹치지 않음)
      grid += `<text x="${pL - 5}" y="${(parseFloat(y) + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${labelCol}" font-family="${FONT}">${tickLabel(val)}</text>`;
    }

    // ── 바 + 하단 이중 라벨 ──────────────────────────────
    let bars = '', labels = '';
    months.forEach((m, i) => {
      const cx  = pL + (i + 0.5) * mW;
      const incH = m.income  > 0 ? Math.max((m.income  / maxAmt) * chartH, 3) : 0;
      const expH = m.expense > 0 ? Math.max((m.expense / maxAmt) * chartH, 3) : 0;
      const incX = (cx - gap / 2 - bW).toFixed(1);
      const expX = (cx + gap / 2).toFixed(1);
      const baseY = pT + chartH;

      // 수입 바
      if (incH > 0) bars += `<rect x="${incX}" y="${(baseY - incH).toFixed(1)}" width="${bW}" height="${incH.toFixed(1)}" rx="4" fill="${incCol}"/>`;
      // 지출 바
      if (expH > 0) bars += `<rect x="${expX}" y="${(baseY - expH).toFixed(1)}" width="${bW}" height="${expH.toFixed(1)}" rx="4" fill="${expCol}"/>`;

      // 하단 라벨 1: 월 이름
      const monthY = (baseY + 18).toFixed(1);
      labels += `<text x="${cx.toFixed(1)}" y="${monthY}" text-anchor="middle" font-size="12" fill="${labelCol}" font-family="${FONT}" font-weight="700">${m.label}</text>`;


      
    });

    // ── 범례 (우상단) ────────────────────────────────────
    const lx = W - pR;
    const legend = `
      <circle cx="${lx-84}" cy="12" r="4.5" fill="${incCol}"/>
      <text x="${lx-74}" y="16" font-size="12" fill="${labelCol}" font-family="${FONT}">수입</text>
      <circle cx="${lx-38}" cy="12" r="4.5" fill="${expCol}"/>
      <text x="${lx-28}" y="16" font-size="12" fill="${labelCol}" font-family="${FONT}">지출</text>`;

    netEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;display:block">${grid}${bars}${labels}${legend}</svg>`;
  }

  renderRecat(document.getElementById('report-recat'));

  // ── 이번 달 카테고리별 지출 (고정 지출 + 카드 + 가계부, 헤더의 지출과 같은 합) ──
  const lines = monthSpendLines(state.entries || [], state.ledgerData || {}, now.getFullYear(), now.getMonth(), state.cardData || {});
  const { cats, total } = monthCategoryTotals(lines);

  const donutEl = document.getElementById('report-cat-donut');
  if (donutEl) {
    if (total === 0) {
      donutEl.innerHTML = '<div class="empty-state" style="padding:16px 0"><div class="empty-state-desc">이번 달 지출을 기록하면<br>어디에 썼는지 나눠서 보여 드려요</div></div>';
    } else {
      const svgPaths = _buildDonutSvg(cats.length > 5 ? [...cats.slice(0, 5), ['', cats.slice(5).reduce((t, [, v]) => t + v, 0)]] : cats, total, 48, 52, 52, 0.66);
      const shown = cats.slice(0, 5);
      const rest = cats.slice(5).reduce((s, [, v]) => s + v, 0);
      const legend = shown.map(([cat, amt], li) => {
        const col = _pal(li);
        const pct = Math.round((amt / total) * 100);
        return `<div class="report-cat-legend-row">
          <span class="rcl-dot" style="background:${col}"></span>
          <span class="rcl-name">${escapeHtml(cat)}</span>
          <span class="rcl-amt">${fmtShort(amt)}</span>
          <span class="rcl-pct">${pct}%</span>
        </div>`;
      }).join('') + (rest > 0 ? `<div class="report-cat-legend-row rcl-rest"><span class="rcl-dot" style="background:var(--c-text4)"></span><span class="rcl-name">그 밖에</span><span class="rcl-amt">${fmtShort(rest)}</span><span class="rcl-pct">${Math.round((rest / total) * 100)}%</span></div>` : '');
      donutEl.innerHTML = `
        <svg class="rcl-donut" viewBox="0 0 104 104" role="img" aria-label="이번 달 지출 ${fmtShort(total)}">${svgPaths}
          <text x="52" y="56" fill="var(--text)" font-size="10.5" text-anchor="middle" font-family="Pretendard Variable,Pretendard,sans-serif" font-weight="800">${fmtShort(total)}</text>
        </svg>
        <div class="rcl-list">${legend}</div>`;
    }
  }
  const catCard = document.getElementById('report-cat-card');
  if (catCard) {
    catCard.style.cursor = total ? 'pointer' : 'default';
    catCard.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); catCard.click(); } };
  }

  // ── 카테고리 모달 렌더링 (나중에 클릭 시 사용) ────────
  window._reportCatData = { cats, total };

  // ── 이번 달 큰 지출 TOP 5 ──────────────────────────────
  const topEl = document.getElementById('report-top-expenses');
  if (topEl) {
    const top = lines.slice(0, 5);
    if (!top.length) {
      topEl.innerHTML = '<div class="empty-state" style="padding:12px 0"><div class="empty-state-desc">이번 달 지출이 아직 없어요</div></div>';
    } else {
      const maxAmt2 = top[0].amount;
      const meta = (l) => l.kind === 'L'
        ? `${escapeHtml(l.category)}, ${+l.dk.slice(5, 7)}월 ${+l.dk.slice(8, 10)}일`
        : l.kind === 'F' ? `${escapeHtml(l.category)}, 매월 ${l.day || '-'}일 고정` : '카드 변동 지출';
      topEl.innerHTML = top.map((l, i) => {
        const col = _catTone(l.category);
        const pct = Math.round((l.amount / maxAmt2) * 100);
        const attrs = l.kind === 'L' ? ` role="button" tabindex="0" data-edit-dk="${l.dk}" data-edit-id="${escapeHtml(l.id)}" aria-label="${escapeHtml(l.name)} 고치기"` : '';
        return `<div class="report-top-item${l.kind === 'L' ? ' is-tap' : ''}"${attrs}>
          <span class="report-top-rank">${i + 1}</span>
          <div style="flex:1;min-width:0">
            <div class="rti-head">
              <span class="rti-name">${escapeHtml(l.name)}</span>
              <span class="rti-amt">\u2212${fmtShort(l.amount)}</span>
            </div>
            <div class="rti-bar"><div style="width:${pct}%;background:${col}"></div></div>
            <div class="rti-meta">${meta(l)}</div>
          </div>
        </div>`;
      }).join('');
      topEl.onclick = (e) => {
        const r = e.target.closest('[data-edit-id]');
        if (r) window._openLedgerEdit?.(r.dataset.editDk, r.dataset.editId);
      };
      topEl.onkeydown = (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-edit-id]')) { e.preventDefault(); e.target.click(); }
      };
    }
  }

  // ── 재정 건강 지수 ────────────────────────────────────
  const healthEl = document.getElementById('report-health-score');
  if (healthEl && !curMonth.income && !curMonth.expense) {
    healthEl.innerHTML = '<div class="empty-state" style="padding:18px 0"><div class="empty-state-desc">이번 달 수입이나 지출이 생기면<br>재정 건강 지수를 계산해 드려요</div></div>';
  } else if (healthEl) {
    const hs = _calcHealthScore(curMonth);
    const { score, color: scoreColor, label: scoreLabel, savingsRate, expenseRatio, halbuPct } = hs;

    healthEl.innerHTML = `
      <div style="display:flex;align-items:center;gap:16px;margin-bottom:14px">
        <div class="report-health-circle" style="border-color:${scoreColor}">
          <div class="rhs-num" style="color:${scoreColor}">${score}<small>/100</small></div>
        </div>
        <div>
          <div style="font-size:var(--fs-body-lg);font-weight:800;color:${scoreColor}">${hs.grade}등급, ${scoreLabel}</div>
          <div style="font-size:var(--fs-micro);color:var(--text3);margin-top:3px">수입, 지출, 할부, 기록, 예산으로 매긴 점수</div>
        </div>
      </div>
      <div class="report-health-items">
        <div class="report-health-row">
          <span>저축률</span>
          <div class="report-health-bar-wrap"><div class="report-health-bar" style="width:${Math.min(100,Math.max(0,savingsRate))}%;background:${savingsRate >= 20 ? 'var(--green2)' : savingsRate >= 0 ? 'var(--yellow)' : 'var(--red2)'}"></div></div>
          <span style="font-family:var(--mono);font-weight:700;color:${savingsRate >= 0 ? 'var(--green2)' : 'var(--red2)'}">${savingsRate}%</span>
        </div>
        <div class="report-health-row">
          <span>지출 비율</span>
          <div class="report-health-bar-wrap"><div class="report-health-bar" style="width:${Math.min(100,expenseRatio)}%;background:${expenseRatio <= 70 ? 'var(--green2)' : expenseRatio <= 85 ? 'var(--yellow)' : 'var(--red2)'}"></div></div>
          <span style="font-family:var(--mono);font-weight:700">${expenseRatio}%</span>
        </div>
        <div class="report-health-row">
          <span>할부 비중</span>
          <div class="report-health-bar-wrap"><div class="report-health-bar" style="width:${halbuPct}%;background:${halbuPct <= 10 ? 'var(--green2)' : halbuPct <= 25 ? 'var(--yellow)' : 'var(--red2)'}"></div></div>
          <span style="font-family:var(--mono);font-weight:700">${halbuPct}%</span>
        </div>
        <div class="report-health-row">
          <span>연속 기록</span>
          <div class="report-health-bar-wrap"><div class="report-health-bar" style="width:${Math.min(100, hs.streak / 14 * 100)}%;background:${hs.streak >= 7 ? 'var(--green2)' : hs.streak >= 3 ? 'var(--yellow)' : 'var(--red2)'}"></div></div>
          <span style="font-family:var(--mono);font-weight:700;color:${hs.streak >= 7 ? 'var(--green2)' : hs.streak >= 3 ? 'var(--yellow)' : 'var(--text2)'}">${hs.streak}일</span>
        </div>
        <div class="report-health-row">
          <span>예산 지키기</span>
          <div class="report-health-bar-wrap"><div class="report-health-bar" style="width:${hs.budgetCompliance !== null ? hs.budgetCompliance : 50}%;background:${hs.budgetCompliance === null ? 'var(--text3)' : hs.budgetCompliance >= 80 ? 'var(--green2)' : hs.budgetCompliance >= 50 ? 'var(--yellow)' : 'var(--red2)'}"></div></div>
          <span style="font-family:var(--mono);font-weight:700">${hs.budgetCompliance !== null ? hs.budgetCompliance + '%' : '-'}</span>
        </div>
      </div>`;
  }

  renderWeeklyCoachingCard();
  _renderCategoryTrend();
  renderAnnualReview();
}

/** 이번 달 쌓인 지출과 지난달 같은 날까지 쌓인 지출 */
function _renderPace(p) {
  const el = document.getElementById('report-pace');
  if (!el) return;
  const curV = p.cur[p.cur.length - 1];
  const card = el.closest('.card');
  if (card) card.hidden = !curV && p.diff == null;
  const W = 340, H = 132, pT = 10, pB = 20, pL = 4, pR = 4;
  const n = Math.max(p.prev.length, p.cur.length, 28);
  const max = Math.max(...p.cur, p.diff == null ? 0 : p.prev[p.prev.length - 1], 1) * 1.04;
  const x = (i) => pL + (i / (n - 1)) * (W - pL - pR), y = (v) => pT + (1 - v / max) * (H - pT - pB);
  const line = (xs) => xs.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const t = p.cur.length - 1;
  const same = p.diff != null && Math.abs(p.diff) < 5000;
  const head = p.diff == null ? `이번 달 지금까지 <b>${fmtShort(curV)}</b> 썼어요`
    : same ? '지난달 이맘때와 비슷하게 쓰고 있어요'
      : `지난달 이맘때보다 <b class="${p.diff > 0 ? 'neg' : 'pos'}">${fmtShort(Math.abs(p.diff))}</b> ${p.diff > 0 ? '더' : '덜'} 썼어요`;
  el.innerHTML = `<p class="rp-head">${head}</p>
    <svg viewBox="0 0 ${W} ${H}" class="rp-svg" role="img" aria-label="이번 달 ${t + 1}일까지 ${fmtShort(curV)}${p.diff == null ? '' : `, 지난달 같은 날까지 ${fmtShort(curV - p.diff)}`}">
      <line x1="${pL}" x2="${W - pR}" y1="${H - pB}" y2="${H - pB}" stroke="var(--c-line)"/>
      ${p.diff == null ? '' : `<path d="${line(p.prev)}" fill="none" stroke="var(--c-text3)" stroke-width="1.75" stroke-dasharray="4 4"/>`}
      <path d="${line(p.cur)} L${x(t).toFixed(1)},${H - pB} L${x(0)},${H - pB}Z" fill="var(--c-accent)" opacity=".1"/>
      <path d="${line(p.cur)}" fill="none" stroke="var(--c-accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${x(t).toFixed(1)}" cy="${y(curV).toFixed(1)}" r="4.5" fill="var(--c-accent)" stroke="var(--c-surface)" stroke-width="2"/>
      ${[1, 10, 20, n].map((d) => `<text x="${x(d - 1).toFixed(1)}" y="${H - 5}" font-size="10.5" fill="var(--c-text3)" text-anchor="${d === 1 ? 'start' : d === n ? 'end' : 'middle'}">${d}일</text>`).join('')}
    </svg>
    <div class="rp-leg"><span><i></i>이번 달 <b>${fmtShort(curV)}</b></span>${p.diff == null ? '' : `<span><i class="old"></i>지난달 ${Math.min(p.today, p.prev.length)}일까지 <b>${fmtShort(curV - p.diff)}</b></span>`}</div>`;
}

export function renderAnnualReview() {
  const yearNavEl = document.getElementById('annual-review-year-nav');
  const contentEl = document.getElementById('annual-review-content');
  if (!contentEl) return;

  const now = today();
  // 기록이 있는 해만 고를 수 있게
  const years = [...new Set(Object.keys(state.ledgerData || {}).map((k) => +k.slice(0, 4)))].filter(Boolean).sort();
  if (!years.includes(now.getFullYear())) years.push(now.getFullYear());
  const shown = years.slice(-3);
  if (_annualReviewYear === null || !shown.includes(_annualReviewYear)) _annualReviewYear = now.getFullYear();

  if (yearNavEl && !_annualReviewListenerReady) {
    yearNavEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-annual-year]');
      if (btn) {
        _annualReviewYear = parseInt(btn.dataset.annualYear, 10);
        renderAnnualReview();
      }
    });
    contentEl.addEventListener('click', e => {
      if (e.target.closest('[data-annual-story]')) openYearStory((y) => openYearReview(y));
      else if (e.target.closest('[data-annual-open]')) openYearReview(_annualReviewYear);
    });
    _annualReviewListenerReady = true;
  }

  if (yearNavEl) {
    yearNavEl.hidden = shown.length < 2;
    yearNavEl.innerHTML = shown.length > 1 ? shown.map(y => `
      <button class="filter-tab ${_annualReviewYear === y ? 'active' : ''}" data-annual-year="${y}">${y}년</button>
    `).join('') : '';
  }

  const r = buildYearReview(state.ledgerData || {}, null, _annualReviewYear, now);
  const m = r.money;
  if (!m) {
    contentEl.innerHTML = `<div class="empty-state" style="padding:18px 0"><div class="empty-state-desc">${_annualReviewYear}년 가계부 기록이 아직 없어요</div></div>`;
    return;
  }
  const top = m.topCats[0];
  contentEl.innerHTML = `
    <div class="ar-grid">
      <div><span>가계부에 쓴 돈</span><b>${fmtShort(m.spend)}</b></div>
      <div><span>기록한 날</span><b>${m.recordDays}일</b></div>
      <div><span>가장 많이 쓴 곳</span><b>${top ? escapeHtml(top.category) : '-'}</b></div>
      <div><span>가장 아낀 달</span>${m.bestMonth ? `<b>${m.bestMonth.month}월</b>` : '<small class="ar-wait">끝난 달이 쌓이면 알려 드려요</small>'}</div>
    </div>
    ${_annualReviewYear === reviewYearFor(now) && hasStory(now)
      // 스토리 마지막 카드에서 자세한 결산으로 이어지므로 버튼은 하나만 둔다
      ? `<button type="button" class="btn btn-ghost ar-open ar-story" data-annual-story>${_annualReviewYear}년 돌아보기</button>`
      : `<button type="button" class="btn btn-ghost ar-open" data-annual-open>${_annualReviewYear}년 돌아보기</button>`}`;
}

export function renderReportCatModal() {
  const { cats, total } = window._reportCatData || { cats: [], total: 0 };
  const el = document.getElementById('report-cat-modal-content');
  if (!el || !cats.length) return;

  const svgPaths = _buildDonutSvg(cats, total, 68, 80, 80);
  const rows = cats.map(([cat, amt], i) => {
    const col = _pal(i);
    const pct = Math.round((amt / total) * 100);
    return `<div class="report-modal-cat-row" style="animation-delay:${i * 40}ms">
      <span style="width:10px;height:10px;border-radius:50%;background:${col};flex-shrink:0;margin-top:3px"></span>
      <div style="flex:1">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:var(--fs-body-sm);font-weight:700">${escapeHtml(cat)}</span>
          <span style="font-family:var(--mono);font-size:var(--fs-body-sm);font-weight:800;color:var(--red2)">\u2212${fmtShort(amt)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:5px">
          <div style="flex:1;height:6px;background:rgba(255,255,255,.07);border-radius:6px;overflow:hidden">
            <div style="height:100%;width:${pct}%;background:${col};border-radius:6px;opacity:.85"></div>
          </div>
          <span style="font-size:var(--fs-micro);color:var(--text3);min-width:30px;text-align:right">${pct}%</span>
        </div>
      </div>
    </div>`;
  }).join('');

  el.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;padding:16px 0 8px">
      <svg width="160" height="160" viewBox="0 0 160 160">${svgPaths}
        <text x="80" y="76" fill="var(--text)" font-size="11" text-anchor="middle" font-family="Pretendard Variable,Pretendard,sans-serif" font-weight="700">총 지출</text>
        <text x="80" y="91" fill="var(--accent2)" font-size="13" text-anchor="middle" font-family="Pretendard Variable,Pretendard,sans-serif" font-weight="900">${fmtShort(total)}</text>
      </svg>
    </div>
    <div style="padding:0 4px 16px;display:flex;flex-direction:column;gap:10px">${rows}</div>`;
}
