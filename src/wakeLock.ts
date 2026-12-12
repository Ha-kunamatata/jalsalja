// ════════════════════════════════════════════════════════
// wakeLock.ts — 화면 켜 두기 (여러 곳이 함께 쓴다)
//  쓰는 곳마다 이름을 달아 켜고 끈다. 하나라도 켜 두면 화면이 꺼지지 않는다.
//  다른 앱에 다녀오면 브라우저가 풀어 버리므로 돌아올 때 다시 잡는다.
// ════════════════════════════════════════════════════════
type Lock = { release: () => Promise<void> };
const holders = new Set<string>();
let lock: Lock | null = null;
let asking = false;

async function apply() {
  const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Lock> } };
  if (holders.size && !lock && !asking && nav.wakeLock && document.visibilityState === 'visible') {
    asking = true;
    try {
      const l = await nav.wakeLock.request('screen');
      if (holders.size) lock = l; else void l.release();
    } catch { /* 지원하지 않거나 거절 */ }
    asking = false;
  } else if (!holders.size && lock) {
    const l = lock;
    lock = null;
    try { await l.release(); } catch { /* 이미 풀림 */ }
  }
}

export function holdScreen(key: string, on: boolean) {
  const had = holders.has(key);
  if (on === had) return;
  if (on) holders.add(key); else holders.delete(key);
  void apply();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { lock = null; void apply(); }
  });
}
