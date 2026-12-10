// 휴대폰에서 실제로 깨졌던 화면 규칙이 지워지지 않게 지킨다.
//  달력 오늘 날짜가 두 줄로 갈라짐, 입력 시트 분류 칩 줄이 찌그러짐, hidden 인데 보이던 줄.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('./styles/theme.css', import.meta.url)), 'utf8');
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
});
