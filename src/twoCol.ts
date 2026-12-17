// ════════════════════════════════════════════════════════
// twoCol.ts — 넓은 화면에서 카드 목록을 두 단으로
//  CSS 다단(column-count)은 카드 높이가 바뀔 때마다 단을 다시 맞춰서, 펼치기를 누르면 카드가 옆 단으로 튄다.
//  그래서 둘째 단이 시작하는 카드를 한 번 정해 표시(col-break)해 두고, 카드 수가 바뀔 때만 다시 정한다.
// ════════════════════════════════════════════════════════

const WIDE = 1100;
const memo = new Map<string, number>();

/** 높이 목록을 둘로 나눌 때 양쪽 차이가 가장 작은 자리 (둘째 단의 첫 카드 번호) */
export function splitIndex(heights: number[]): number {
  const total = heights.reduce((s, h) => s + h, 0);
  let best = 1, bestDiff = Infinity, left = 0;
  for (let i = 1; i < heights.length; i++) {
    left += heights[i - 1];
    const diff = Math.abs(total - 2 * left);
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  }
  return best;
}

/**
 * root 바로 아래 카드들을 두 단으로 나눈다 (넓은 화면에서만 보인다. 좁으면 CSS가 한 단으로 둔다).
 * @param key 화면과 탭 이름. 같은 화면에서 카드 수가 같으면 나눈 자리를 그대로 쓴다
 * @param spanAll 두 단에 걸쳐 놓을 카드 (날짜 줄 같은 것)
 */
export function applyTwoCol(root: HTMLElement | null, key: string, spanAll = '.hl-strip'): void {
  if (!root) return;
  const kids = ([...root.children] as HTMLElement[]).filter((k) => !k.matches(spanAll));
  const on = kids.length >= 4;
  root.classList.toggle('two-col', on);
  if (!on) return;
  const k = `${key}:${kids.length}`;
  let at = memo.get(k);
  if (at == null) {
    if (window.innerWidth < WIDE) return;
    at = splitIndex(kids.map((el) => el.offsetHeight));
    memo.set(k, at);
  }
  kids[at]?.classList.add('col-break');
}
