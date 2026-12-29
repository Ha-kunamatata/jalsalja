// ════════════════════════════════════════════════════════
// money/forecastChart.js — 잔고 예측 차트
//  선은 하루하루 값을 그대로 잇는다 (부드럽게 휘면 월급 직전에 실제보다 더 내려간 것처럼 보인다).
//  손가락으로 훑으면 그날의 잔고, 범위, 들어오고 나가는 돈을 위 읽기판에 보여 준다.
// ════════════════════════════════════════════════════════
import { DAYS_KR } from '../config';
import { fmtShort, escapeHtml } from '../utils';

const W = 360, H = 208, pT = 22, pR = 10, pB = 24, pL = 42;
const cW = W - pL - pR, cH = H - pT - pB;
let _d = null; // 지금 그려진 데이터
let _at = -1;  // 훑고 있는 날 (-1이면 안 훑는 중)

const n1 = (v) => v.toFixed(1);
const txt = (x, y, s, o = '') => `<text x="${n1(x)}" y="${n1(y)}" font-size="10.5" ${o}>${s}</text>`;

export function drawForecast(svg, data) {
  _d = data;
  const { fc, sim, compare, line, axis } = data;
  if (_at >= fc.length) _at = -1;
  const vals = fc.map((f) => f.balance).concat(sim ? [...sim.p10, ...sim.p90] : [], compare ? compare.map((f) => f.balance) : []);
  let min = Math.min(...vals, 0), max = Math.max(...vals, line);
  const step = niceStep((max - min || 1) / 4);
  max = Math.ceil(max / step) * step;
  if (min < 0) min = Math.floor(min / step) * step;
  const px = (i) => pL + (i / Math.max(fc.length - 1, 1)) * cW;
  const py = (v) => pT + cH - ((v - min) / (max - min || 1)) * cH;
  data.px = px; data.py = py;
  const path = (xs) => xs.map((v, i) => `${i ? 'L' : 'M'}${n1(px(i))},${n1(py(v))}`).join('');
  const band = (hi, lo) => `${path(hi)}${lo.map((v, i) => [i, v]).reverse().map(([i, v]) => `L${n1(px(i))},${n1(py(v))}`).join('')}Z`;

  let g = '';
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-6; v += step) {
    g += `<line x1="${pL}" x2="${W - pR}" y1="${n1(py(v))}" y2="${n1(py(v))}" class="${Math.abs(v) < 1 ? 'fcx-zero' : 'fcx-grid'}"/>`;
    g += txt(pL - 6, py(v) + 3.5, axis(v), 'text-anchor="end" class="bal-amt"');
  }
  // 날짜 눈금: 첫날과 마지막 날은 늘, 사이는 겹치지 않게
  const every = Math.max(1, Math.ceil((fc.length - 1) / 5));
  fc.forEach((f, i) => {
    const last = i === fc.length - 1;
    if (!last && (i % every || fc.length - 1 - i < every * 0.7)) return;
    g += txt(px(i), H - 6, `${f.date.getMonth() + 1}/${f.date.getDate()}`, `text-anchor="${last ? 'end' : i ? 'middle' : 'start'}"`);
  });

  let m = '';
  if (sim) m += `<path d="${band(sim.p90, sim.p10)}" class="fcx-b80"/><path d="${band(sim.p75, sim.p25)}" class="fcx-b50"/>`;
  if (line > 0) {
    m += `<line x1="${pL}" x2="${W - pR}" y1="${n1(py(line))}" y2="${n1(py(line))}" class="fcx-danger"/>`;
  }
  if (compare) m += `<path d="${path(compare.map((f) => f.balance))}" class="fcx-old"/>`;
  m += `<path d="${path(fc.map((f) => f.balance))}" class="fcx-line"/>`;

  // 가장 낮은 날 하나만 이름표를 붙인다 (오늘이 가장 낮으면 붙일 것이 없다)
  let li = 0;
  fc.forEach((f, i) => { if (f.balance < fc[li].balance) li = i; });
  if (li > 0) {
    const x = px(li), y = py(fc[li].balance);
    const up = y > pT + 34;
    const anchor = x > W - 70 ? 'end' : x < pL + 40 ? 'start' : 'middle';
    const f = fc[li];
    m += `<circle cx="${n1(x)}" cy="${n1(y)}" r="4.5" class="fcx-low${f.balance < line ? ' bad' : ''}"/>`;
    m += txt(x + (anchor === 'end' ? 6 : 0), up ? y - 12 : y + 18, `${f.date.getMonth() + 1}/${f.date.getDate()} 가장 낮아요`, `text-anchor="${anchor}" class="fcx-lab"`);
  }
  svg.innerHTML = `${g}${m}<g id="fcx-cur"></g>`;
  bind();
  read();
}

function niceStep(rough) {
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  return [1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => v >= rough) || rough;
}

/** 위 읽기판: 훑는 중이면 그날, 아니면 마지막 날 */
function read() {
  const el = document.getElementById('fc-read');
  if (!el || !_d) return;
  const { fc, sim, axis, bal, line, px, py } = _d;
  const i = _at >= 0 ? _at : fc.length - 1;
  const f = fc[i];
  const when = i === 0 ? '오늘' : `${f.date.getMonth() + 1}월 ${f.date.getDate()}일 ${DAYS_KR[f.date.getDay()]}요일`;
  const ev = f.events.slice().sort((a, b) => b.amt - a.amt);
  const evText = ev.length
    ? ev.slice(0, 2).map((e) => `${escapeHtml(e.name)} <b class="${e.type === 'income' ? 'pos' : ''}">${e.type === 'income' ? '+' : '\u2212'}${fmtShort(e.amt)}</b>`).join(', ') + (ev.length > 2 ? ` 외 ${ev.length - 2}` : '')
    : '';
  const range = sim && i > 0 ? `<span class="bal-amt">${axis(sim.p10[i])}~${axis(sim.p90[i])}원</span> 사이일 확률 80%` : '';
  el.innerHTML = `<span class="fcr-when">${when} 예상 잔고</span>
    <strong class="${f.balance < line ? 'neg' : ''}">${bal(f.balance)}</strong>
    <span class="fcr-sub">${_at >= 0 && evText ? evText : range || '고정 항목만으로 계산했어요'}</span>`;
  const box = document.getElementById('fc-chart');
  if (box) {
    box.setAttribute('aria-valuemin', '0');
    box.setAttribute('aria-valuemax', String(fc.length - 1));
    box.setAttribute('aria-valuenow', String(i));
    box.setAttribute('aria-valuetext', `${when} ${document.body.classList.contains('bal-hidden') ? '' : fmtShort(f.balance)}`);
  }
  const cur = document.getElementById('fcx-cur');
  if (cur) {
    cur.innerHTML = _at < 0 ? '' : `<line x1="${n1(px(i))}" x2="${n1(px(i))}" y1="${pT - 8}" y2="${pT + cH}" class="fcx-cross"/><circle cx="${n1(px(i))}" cy="${n1(py(f.balance))}" r="5" class="fcx-dot"/>`;
  }
}

function bind() {
  const box = document.getElementById('fc-chart');
  if (!box || box.dataset.bound) return;
  box.dataset.bound = '1';
  const at = (e) => {
    const r = box.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const n = _d.fc.length - 1;
    const i = Math.max(0, Math.min(n, Math.round(((x - pL) / cW) * n)));
    if (i !== _at) { _at = i; read(); }
  };
  const off = () => { if (_at >= 0) { _at = -1; read(); } };
  // 세로로 밀면 화면이 스크롤되고 (touch-action: pan-y), 가로로 밀면 차트를 훑는다
  box.addEventListener('pointerdown', (e) => { box.setPointerCapture?.(e.pointerId); at(e); });
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) at(e); });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
  box.addEventListener('pointercancel', off);
  box.addEventListener('blur', off);
  box.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: -1, ArrowRight: 1, PageDown: -7, PageUp: 7 }[e.key];
    if (e.key === 'Escape') return off();
    if (!k) return;
    e.preventDefault();
    const n = _d.fc.length - 1;
    _at = Math.max(0, Math.min(n, (_at < 0 ? 0 : _at) + k));
    read();
  });
}
