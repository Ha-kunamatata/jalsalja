import { defineConfig } from 'vitest/config';
import { execSync } from 'node:child_process';
import pkg from './package.json';

/** 빌드 표시: 버전 + 날짜 + 커밋 (의견 보내기, 프로필 아래에 보인다) */
function buildId(): string {
  let sha = (process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || '').slice(0, 7);
  if (!sha) { try { sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { sha = 'dev'; } }
  const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  return `${pkg.version} (${d}, ${sha})`;
}

export default defineConfig({
  base: '/',
  define: { __APP_BUILD__: JSON.stringify(buildId()) },
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: {
      // 앱(index.html)과 받는 사람이 여는 명함 화면(card.html, 로그인 없이 열린다)
      input: { main: 'index.html', card: 'card.html' },
      output: {
        // firebase SDK를 별도 청크로 분리 — 앱 코드 변경 시에도 캐시가 유지되고,
        // 번들 리포트에서 앱 코드 크기를 firebase SDK 크기와 분리해 확인 가능
        manualChunks: (id: string) =>
          id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')
            ? 'firebase'
            : undefined,
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
