// 휴대폰에서 실제로 깨졌던 화면 규칙이 지워지지 않게 지킨다.
//  달력 오늘 날짜가 두 줄로 갈라짐, 입력 시트 분류 칩 줄이 찌그러짐, hidden 인데 보이던 줄.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('./styles/theme.css', import.meta.url)), 'utf8');
const money = readFileSync(fileURLToPath(new URL('./styles/money.css', import.meta.url)), 'utf8').replace(/\s+/g, ' ');
const flat = css.replace(/\s+/g, ' ');

describe('화면 깨짐 방지 규칙', () => {
  it('hidden 속성은 클래스의 display 보다 앞선다', () => {
    expect(flat).toContain('[hidden]:not(.rv-icon) { display: none !important; }');
  });
  it('달력 날짜 숫자는 줄바꿈하지 않고, 칸이 좁으면 개수 배지를 숨긴다', () => {
    expect(flat).toMatch(/\.ledger-day-num \{ white-space: nowrap; flex-shrink: 0;/);
    expect(flat).toMatch(/@container \(max-width: [\d.]+rem\) \{ body\[data-theme\] \.ledger-day-dot-count \{ display: none; \}/);
  });
  it('입력 시트는 자식이 찌그러지지 않고 정보 줄만 스크롤한다', () => {
    expect(flat).toContain('.bs-entry-panel > * { flex-shrink: 0; }');
    expect(flat).toMatch(/\.bs-entry-panel > \.bs-info-rows \{[^}]*overflow-y: auto/);
  });
  it('펼친 폴더블과 태블릿에서 화면은 720px 단, 가로면 창은 가운데 대화상자', () => {
    expect(flat).toMatch(/@media \(min-width: 640px\) and \(max-width: 1099px\) \{ body\[data-theme\] \.page \{ max-width: 720px; \}/);
    expect(flat).toMatch(/\(orientation: landscape\) and \(max-height: 900px\) \{ body\[data-theme\] \.sheet-overlay:not\(\.ai-fullscreen\) \{ align-items: center;/);
    expect(flat).toMatch(/body\[data-theme\] \.bs-entry-panel \{[^}]*grid-template-areas/);
  });
  it('홈 잔고 카드는 좁으면 세 칸을 두 칸으로 접고 잔고 숫자는 카드 폭에 맞춘다', () => {
    expect(money).toMatch(/@container \(max-width: 15rem\) \{ body\[data-theme\] \.hero-stats-row \{ grid-template-columns: 1fr 1fr;/);
    expect(flat).toContain('.balance-display-wrap .balance-amount { font-size: min(var(--fs-hero), 15.5cqi);');
  });
  it('시트는 화면보다 길면 안에서 스크롤한다 (위가 잘리지 않게)', () => {
    expect(flat).toMatch(/:where\(\.sheet-overlay\) > :where\(\.sheet-panel\) \{ max-height: calc\(100dvh[^}]*overflow-y: auto/);
  });
  it('그래프는 최소 폭 없이 카드에 맞춰 줄어든다 (끝 날짜가 숨지 않게)', () => {
    expect(flat).toContain('.chart-wrap svg { min-width: 0; }');
  });
  it('가계부 요약은 좁으면 칸 수를 줄인다', () => {
    expect(flat).toMatch(/body\[data-theme\] \.ledger-cal-summary \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\) !important;/);
  });
});

describe('축 날짜 간격', () => {
  it('글씨가 크거나 그래프가 좁으면 날짜를 더 띄엄띄엄 쓴다', async () => {
    const { labelEvery } = await import('./health/charts');
    const labels = Array.from({ length: 30 }, (_, i) => `11/${i + 1}`);
    const wide = labelEvery(labels, 600, 7);
    const narrow = labelEvery(labels, 240, 7);
    expect(narrow).toBeGreaterThanOrEqual(wide);
    // 240칸에 들어가는 글자 수 이상은 쓰지 않는다 (16px 기준 한 글자 약 11칸)
    expect(Math.ceil(30 / narrow)).toBeLessThanOrEqual(Math.floor(240 / (5 * 11 * 0.62 + 11)));
  });
});

