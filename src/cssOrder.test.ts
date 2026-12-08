import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// 테마 토큰(theme.css)은 예전 변수(style.css)보다 뒤에 와야 한다.
// 다른 입구(card.html)의 TS가 theme.css를 직접 import하면 Vite가 공통 CSS 조각으로 빼서
// 앱 화면에서 style.css보다 먼저 불러오고, 밝은 테마 색이 예전 색으로 덮인다 (2026-12-08에 실제로 났다).
function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === '__fixtures__' ? [] : tsFiles(p);
    return p.endsWith('.ts') && !p.endsWith('.test.ts') ? [p] : [];
  });
}

describe('CSS 불러오는 순서', () => {
  it('theme.css와 seal.css는 app.ts에서만 import한다', () => {
    const bad = tsFiles('src').filter((f) => !f.endsWith(join('src', 'app.ts')))
      .filter((f) => /import\s+['"][./]+styles\/(theme|seal)\.css['"]/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });

  it('app.ts에서는 style.css 다음에 theme.css', () => {
    const s = readFileSync('src/app.ts', 'utf8');
    expect(s.indexOf("'./styles/style.css'")).toBeGreaterThan(-1);
    expect(s.indexOf("'./styles/theme.css'")).toBeGreaterThan(s.indexOf("'./styles/style.css'"));
  });
});
