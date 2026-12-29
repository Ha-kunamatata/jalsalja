// ════════════════════════════════════════════════════════
// money/assets.js — 자산
// ════════════════════════════════════════════════════════
import { icon } from './icons';
import { ASSET_TYPES, PURPOSE_COLORS, getTotalAssets, getUsableMoney, getAssetsByPurpose, liquidAssets, ledgerAsset, syncLinkedAsset, splitAdvice, monthlyFixedExpense, runway, negativeAssets, upsertNetWorth, netWorthSeries } from '../assets';
import { loanStatus } from '../loans';
import { assetSavings, syncSavingsAssets } from '../savings';
import { groupAssets, assetChange, staleDays, isAutoAsset, netWorthChange, trackAssetHistory } from '../assetHistory';
import { getSpendModel } from '../forecast';
import { today, fmtShort, escapeHtml, josa, dateKey } from '../utils';
import { state } from '../state';

// 자산 탭
// ════════════════════════════════════════════════════════
export function renderAssets() {
  const container = document.getElementById('assets-page-content');
  if (!container) return;

  const assets = state.assets || [];
  // 가계부 통장은 가계부 잔고를 그대로 따라간다
  syncLinkedAsset(assets, state.balance);
  syncSavingsAssets(assets, dateKey(today()));
  trackAssetHistory(assets, dateKey(today()));
  const linked = ledgerAsset(assets);
  const total = getTotalAssets(assets);
  // 가계부 통장을 자산에 안 넣었으면 가계부 잔고도 바로 쓸 수 있는 돈이다 (0원이라고 하면 헷갈린다)
  const usable = getUsableMoney(assets) + (ledgerAsset(assets) ? 0 : Math.max(0, state.balance || 0));
  const byPurpose = getAssetsByPurpose(assets);

  // 용도별 비율 막대
  const purposes = Object.entries(byPurpose).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const posTotal = purposes.reduce((s, [, v]) => s + v, 0);
  const purposeBar = purposes.length && posTotal > 0 ? `
    <div class="ah-mix">
      <div class="ah-bar" role="img" aria-label="${purposes.map(([p, v]) => `${p} ${Math.round((v / posTotal) * 100)}%`).join(', ')}">${purposes.map(([p, v]) => `<i style="flex:${v};background:${PURPOSE_COLORS[p] || 'var(--k5t)'}"></i>`).join('')}</div>
      <div class="ah-legend">${purposes.map(([p, v]) => `<span><i style="background:${PURPOSE_COLORS[p] || 'var(--k5t)'}"></i>${escapeHtml(p)} <b>${Math.round((v / posTotal) * 100)}%</b></span>`).join('')}</div>
    </div>` : '';

  const todayKey = dateKey(today());
  const groups = groupAssets(assets);
  const staleList = assets.filter((a) => staleDays(a, todayKey) != null);
  const manualCount = assets.filter((a) => !isAutoAsset(a)).length;
  const meta = (a) => {
    const bits = [];
    const r = assetSavings(a, todayKey);
    if (r) bits.push(r.daysLeft > 0 ? `만기 D-${r.daysLeft}` : r.daysLeft === 0 ? '오늘 만기' : '만기 지남');
    if (a.link === 'ledger') bits.push('가계부 연동');
    else if (isAutoAsset(a)) bits.push('매달 자동');
    const st = staleDays(a, todayKey);
    return `${bits.length ? `<span class="ar-meta">${bits.join(', ')}</span>` : ''}${st != null ? `<span class="ar-stale">${st >= 365 ? `${Math.floor(st / 365)}년` : st >= 60 ? `${Math.round(st / 30)}달` : `${st}일`} 전 금액</span>` : ''}`;
  };
  const row = (a, typeLabel = '') => {
    const col = PURPOSE_COLORS[a.purpose] || 'var(--k5t)';
    const ch = assetChange(a, todayKey);
    return `<button type="button" class="asset-row" data-asset-open="${escapeHtml(a.id)}">
      <span class="asset-icon cat-ic ${ASSET_TONE[a.type] || 'k5'}">${icon(ASSET_ICON[a.type] || 'box', 19)}</span>
      <span class="ar-main">
        <span class="ar-name">${escapeHtml(a.name)}</span>
        <span class="ar-sub"><span class="purpose-dot" style="background:${col}"></span>${typeLabel ? `${escapeHtml(typeLabel)}, ` : ''}${escapeHtml(a.purpose)}${meta(a)}</span>
      </span>
      <span class="ar-right">
        <b class="ar-amt bal-amt">${(Number(a.amount) || 0) < 0 ? '−' : ''}${fmtShort(Math.abs(Number(a.amount) || 0))}</b>
        ${ch && ch.delta ? `<small class="ar-ch ${ch.delta > 0 ? 'pos' : 'neg'} bal-amt">${ch.delta > 0 ? '+' : '−'}${fmtShort(Math.abs(ch.delta))}</small>` : ''}
      </span>
      <span class="ar-chev">${icon('chev', 16)}</span>
    </button>`;
  };
  // 유형마다 하나씩뿐이면 묶음 제목 없이 한 줄로 늘어놓고 유형을 줄 안에 적는다
  const flat = groups.every((g) => g.items.length === 1);
  const listHtml = flat ? `<div class="ag-rows">${groups.map((g) => row(g.items[0], g.label)).join('')}</div>` : groups.map((g) => `
    <section class="ag">
      <h3 class="ag-head"><span>${escapeHtml(g.label)}<small>${g.items.length}</small></span><b class="bal-amt">${g.total < 0 ? '−' : ''}${fmtShort(Math.abs(g.total))}</b></h3>
      <div class="ag-rows">${g.items.map((a) => row(a)).join('')}</div>
    </section>`).join('');

  // 순자산 = 자산 − 대출 남은 원금
  const now = today();
  const loanList = Array.isArray(state.loans) ? state.loans : [];
  const debt = loanList.reduce((sum, l) => sum + loanStatus(l, now).balance, 0);
  const net = total - debt;
  const hasDebt = debt > 0;
  const ym = now.getFullYear() * 100 + (now.getMonth() + 1);

  // 순자산 히스토리 스냅샷 저장 (자산과 부채를 따로 적어 둔다)
  if (assets.length > 0 || hasDebt) {
    state.netWorthHistory = upsertNetWorth(state.netWorthHistory, ym, total, debt);
  }

  // 순자산 히스토리 미니 차트
  // 대출을 빼기 전 기록은 그달 대출 잔액을 추정해 뺀다
  const series = netWorthSeries(state.netWorthHistory, loanList, now);
  const nwCh = netWorthChange(series, ym);
  const history = series.slice(-12).map(h => ({ ym: h.ym, total: h.net, estimated: h.estimated }));
  let historyChart = '';
  if (history.length >= 2) {
    const W = 280, H = 52;
    const minV = Math.min(...history.map(h => h.total));
    const maxV = Math.max(...history.map(h => h.total));
    const range = Math.max(maxV - minV, 1);
    const pts = history.map((h, i) => {
      const x = (i / (history.length - 1)) * W;
      const y = H - ((h.total - minV) / range) * (H - 8) - 4;
      return [x.toFixed(1), y.toFixed(1)];
    });
    const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ');
    const areaD = `${lineD} L${pts[pts.length-1][0]},${H} L${pts[0][0]},${H} Z`;
    const trend = history[history.length-1].total - history[0].total;
    const trendColor = trend >= 0 ? 'var(--c-pos)' : 'var(--c-neg)';
    historyChart = `
      <div class="ah-chart">
        <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="${history.length}개월 순자산 흐름, ${trend >= 0 ? '늘었어요' : '줄었어요'}">
          <defs>
            <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${trendColor}" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="${trendColor}" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <path d="${areaD}" fill="url(#nwGrad)"/>
          <path d="${lineD}" fill="none" stroke="${trendColor}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div class="ah-axis"><span>${history[0].ym % 100}월</span><span>${history.length}개월 ${trend >= 0 ? '+' : '−'}${fmtShort(Math.abs(trend))}</span><span>이번 달</span></div>
        ${hasDebt && history.some(h => h.estimated) ? '<div class="nw-note">대출을 넣기 전 달은 상환 일정으로 남은 원금을 추정해 뺐어요</div>' : ''}
      </div>`;
  }

  const emptyHtml = `<div class="card asset-start">
      <div class="as-title">어떤 자산부터 넣을까요?</div>
      <p class="as-sub">통장, 적금, 주식을 넣으면 순자산과 한 달 변화를 알아서 계산해 드려요.</p>
      <div class="as-tiles">${Object.entries(ASSET_TYPES).map(([k, t]) => `<button type="button" class="as-tile" data-asset-new="${k}"><span class="asset-icon cat-ic ${ASSET_TONE[k] || 'k5'}">${icon(ASSET_ICON[k] || 'box', 20)}</span>${escapeHtml(t.label)}</button>`).join('')}</div>
    </div>`;

  container.innerHTML = `
    ${assets.length || hasDebt ? `<div class="card asset-hero">
      <div class="ah-top">
        <div class="ah-label">${hasDebt ? '순자산' : '총 자산'}</div>
        <div class="ah-net bal-amt">${net < 0 ? '−' : ''}${fmtShort(Math.abs(net))}</div>
        ${nwCh && nwCh.delta ? `<div class="ah-ch ${nwCh.delta > 0 ? 'pos' : 'neg'}">${nwCh.prevYm % 100}월보다 <b class="bal-amt">${nwCh.delta > 0 ? '+' : '−'}${fmtShort(Math.abs(nwCh.delta))}</b></div>` : ''}
      </div>
      ${hasDebt ? `<div class="nw-lines">
        <div class="nw-line"><span>자산</span><b class="bal-amt">${fmtShort(total)}</b></div>
        <button type="button" class="nw-line nw-debt" data-nw-loans><span>부채 <small>대출 남은 원금</small></span><b class="bal-amt">−${fmtShort(debt)}</b></button>
      </div>` : ''}
      ${assets.length ? `<div class="ah-usable"><span>바로 쓸 수 있는 돈 <small>${linked ? '비상금, 저축, 투자금, 부동산 빼고' : '가계부 잔고를 더하고 비상금과 저축은 뺐어요'}</small></span><b class="bal-amt">${fmtShort(usable)}</b></div>` : ''}
      ${_doubleDebtHint(assets, hasDebt)}
      ${purposeBar}
      ${historyChart}
      ${staleList.length ? `<button type="button" class="ah-stale" data-asset-bulk>${icon('clock', 16)}<span><b>금액을 확인할 자산 ${staleList.length}개</b><small>${escapeHtml(staleList.slice(0, 2).map((a) => a.name).join(', '))}${staleList.length > 2 ? ` 외 ${staleList.length - 2}개` : ''}</small></span>${icon('chev', 16)}</button>` : ''}
    </div>` : ''}

    ${assets.length ? `<div class="card asset-list-card">
      <div class="al-head">
        <span class="card-title">내 자산 <small>${assets.length}개</small></span>
        ${manualCount ? '<button type="button" class="al-bulk" data-asset-bulk>금액 한꺼번에 업데이트</button>' : ''}
      </div>
      ${listHtml}
    </div>` : emptyHtml}

    ${_runwayHtml(assets)}

    ${_splitHtml(assets)}

    ${linked ? '' : _linkSuggestHtml()}
  `;
}

/** 가계부 잔고를 자산에 넣자는 카드 (아직 연결한 통장이 없을 때) */
function _linkSuggestHtml() {
  return `<div class="card asset-link-card">
    <div class="alc-main">
      <b>가계부 잔고를 자산에 넣을까요?</b>
      <span>지금 가계부 잔고 <span class="bal-amt">${fmtShort(state.balance || 0)}</span>을 '가계부 통장'으로 넣으면, 기록할 때마다 자산 금액이 알아서 바뀌어요. 이미 적은 통장과 연결하면 그 통장 금액이 가계부 잔고로 바뀌어요.</span>
    </div>
    <div class="alc-acts">
      <button type="button" class="alc-btn primary" data-asset-link="new">가계부 통장으로 넣기</button>
      ${(state.assets || []).filter((a) => a.type === 'bank').slice(0, 3).map((a) => `<button type="button" class="alc-btn" data-asset-link="${escapeHtml(a.id)}">${escapeHtml(josa(a.name, '과', '와'))} 연결</button>`).join('')}
    </div>
  </div>`;
}

/** 마이너스 자산이 대출 탭의 대출과 같은 빚이면 두 번 빠진다. 단정하지 않고 알려만 준다 */
function _doubleDebtHint(assets, hasDebt) {
  if (!hasDebt) return '';
  const neg = negativeAssets(assets);
  if (!neg.length) return '';
  const names = neg.slice(0, 2).map(a => `'${escapeHtml(a.name)}'`).join(', ') + (neg.length > 2 ? ` 외 ${neg.length - 2}개` : '');
  return `<div class="nw-hint">마이너스로 적은 자산 ${names}이 대출 탭에 넣은 대출과 같은 빚이면 순자산에서 두 번 빠져요. 같은 빚이라면 자산에서 지워 주세요.</div>`;
}

/** 한 달 필요한 돈: 고정 지출 + 생활비 추정 (비상금 지수와 통장 쪼개기가 같은 값을 쓴다) */
function _monthNeed() {
  const now = today();
  let fixed = monthlyFixedExpense(state.entries, now.getFullYear() * 100 + now.getMonth() + 1);
  let living = 0;
  try { const m = getSpendModel(); if (m.ok) living = Math.round(m.daily * 30.44); } catch { living = 0; }
  // 대출 상환은 고정 항목이 아니라 대출 탭에 있다 (생활비 추정에서도 빠진다). 다음 상환액을 한 달 몫으로 더한다
  for (const l of Array.isArray(state.loans) ? state.loans : []) {
    if (l.inForecast === false) continue;
    fixed += Math.round(loanStatus(l, now).next?.payment || 0);
  }
  return { fixed, living };
}

/** 통장 쪼개기: 생활비, 비상금, 저축에 지금 얼마 있고 얼마가 좋은지 */
function _splitHtml(assets) {
  const { fixed, living } = _monthNeed();
  const a = splitAdvice(assets, state.balance || 0, fixed + living);
  if (!a || !(assets || []).length) return '';
  const rows = a.buckets.map((b) => {
    const pct = b.target ? Math.min(100, Math.round((b.now / b.target) * 100)) : null;
    const tone = b.target == null ? '' : b.now >= b.target ? ' ok' : ' low';
    return `<div class="sp-row${tone}">
      <div class="sp-top"><span>${b.label}</span><b class="bal-amt">${fmtShort(b.now)}</b></div>
      ${pct != null ? `<div class="sp-bar"><i style="width:${pct}%"></i></div><div class="sp-sub">${b.key === 'living' ? '목표(한 달치에 여유 20%)' : '목표(3개월치)'} ${fmtShort(b.target)} 중 ${pct}%</div>` : '<div class="sp-sub">생활비와 비상금을 채우고 남는 돈</div>'}
    </div>`;
  }).join('');
  const name = { living: '생활비 통장', emergency: '비상금 통장', saving: '저축, 투자 통장' };
  const msg = a.move
    ? `${name[a.move.from]}에서 <b class="bal-amt">${fmtShort(a.move.amount)}</b>을 ${name[a.move.to]}으로 옮기면 좋아요.${a.move.to === 'emergency' ? ' 쓸 돈과 모아 둘 돈이 섞이지 않아요.' : ' 생활비와 비상금은 이미 충분해요.'}`
    : a.buckets[0].now < a.need ? '생활비 통장에 한 달 쓸 돈이 부족해요. 이번 달은 지출을 조금 줄여 보세요.' : '잘 나눠 두었어요.';
  return `<div class="card split-card">
    <div class="sp-head"><span class="rw-title">통장 쪼개기</span><small>한 달 필요한 돈 ${fmtShort(a.need)}</small></div>
    ${rows}
    <div class="rw-msg">${msg}</div>
    <div class="rw-calc">자산의 용도(생활비, 비상금, 저축, 투자금)로 나눴어요. 가계부 잔고는 생활비 통장으로 봐요.</div>
  </div>`;
}

/** 비상금 지수: 수입이 끊겨도 몇 달 버틸 수 있나 */
function _runwayHtml(assets) {
  const { fixed, living } = _monthNeed();
  // 생활비 통장은 잔고와 같은 돈일 때가 많아 따로 더하지 않는다
  // 가계부 통장은 잔고 그 자체라 두 번 세지 않는다
  const extra = liquidAssets((assets || []).filter((a) => a.purpose !== '생활비' && a.link !== 'ledger'));
  const liquid = Math.max(0, state.balance || 0) + extra;
  const r = runway(liquid, fixed + living);
  if (!r) return '';
  const shown = r.months >= 24 ? '24+' : r.months < 10 ? r.months.toFixed(1) : String(Math.round(r.months));
  const pct = Math.min(100, (r.months / 12) * 100);
  const msg = r.level === 'low'
    ? `3개월치(${fmtShort(r.need * 3)})는 모아두는 걸 권해요. <span class="bal-amt">${fmtShort(Math.max(0, r.need * 3 - liquid))}</span> 더 있으면 돼요.`
    : r.level === 'ok' ? '기본은 갖췄어요. 6개월치면 이직이나 큰 병원비에도 든든해요.' : '넉넉해요. 남는 돈은 투자나 목표 저축으로 돌려도 좋아요.';
  return `<div class="card runway-card ${r.level}">
    <div class="rw-head"><span class="rw-title">비상금 지수</span><span class="rw-val"><b>${shown}</b>개월</span></div>
    <div class="rw-bar" role="img" aria-label="12개월 중 ${shown}개월"><i style="width:${pct.toFixed(1)}%"></i><span class="rw-mark" style="left:25%"></span><span class="rw-mark" style="left:50%"></span></div>
    <div class="rw-scale"><span>0</span><span style="left:25%">3개월</span><span style="left:50%">6개월</span><span style="right:0">12개월</span></div>
    <div class="rw-msg">${msg}</div>
    <div class="rw-calc">잔고${extra ? '와 예적금, 현금' : ''} <span class="bal-amt">${fmtShort(liquid)}</span> ÷ 한 달 필요한 돈 ${fmtShort(r.need)} (고정 지출과 대출 상환 ${fmtShort(fixed)}${living ? `, 생활비 ${fmtShort(living)}` : ''})</div>
  </div>`;
}

export const ASSET_ICON = { bank: 'bank', savings: 'coin', investment: 'trend', cash: 'cash', crypto: 'coin', real_estate: 'home', other: 'box' };
export const ASSET_TONE = { bank: 'k1', savings: 'k4', investment: 'k2', cash: 'k0', crypto: 'k0', real_estate: 'k5', other: 'k5' };
