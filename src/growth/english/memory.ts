// 단어 기억 모델 (순수 함수): 얼마나 단단히 외웠는지(안정도 s, 일)와 얼마나 어려운지(난이도 d, 1~10)로 잊는 때를 셈한다
//  식은 공개된 FSRS-5(open-spaced-repetition)와 그 기본 계수. 안정도 s는 기억할 확률이 90%로 떨어질 때까지의 날 수다
//  사람마다 다른 잊는 빠르기는 실제로 맞힌 결과로 조금씩 맞춘다 (pace)

const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315];
/** 1 틀림, 2 보기에서 알아봄, 3 스스로 떠올려 씀 */
export type Grade = 1 | 2 | 3;
export interface Mem { s: number; d: number }

const FACTOR = 19 / 81;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const round = (x: number) => Math.round(x * 100) / 100;
export const MAX_IV = 730;

/** t일이 지났을 때 기억할 확률. pace가 1보다 크면 남보다 빨리 잊는 사람 */
export const recall = (t: number, s: number, pace = 1) => (1 + (FACTOR * Math.max(0, t) * pace) / Math.max(0.1, s)) ** -0.5;

const d0 = (g: number) => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10);
export const firstMem = (g: Grade): Mem => ({ s: W[g - 1], d: round(d0(g)) });

/** t일 만에 다시 물어본 결과로 고친다 */
export function review(m: Mem, g: Grade, t: number, pace = 1): Mem {
  const r = recall(t, m.s, pace);
  const moved = m.d + (-W[6] * (g - 3) * (10 - m.d)) / 9;
  const d = clamp(W[7] * d0(4) + (1 - W[7]) * moved, 1, 10);
  const s = g === 1
    ? Math.min(m.s, W[11] * m.d ** -W[12] * ((m.s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r)))
    : m.s * (1 + Math.exp(W[8]) * (11 - m.d) * m.s ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1) * (g === 2 ? W[15] : 1));
  return { s: round(clamp(s, 0.1, 3650)), d: round(d) };
}

/** 기억할 확률이 90%로 떨어지는 날까지 (일) */
export const nextIv = (m: Mem, pace = 1) => clamp(Math.round(m.s / pace), 1, MAX_IV);

/** 예상과 실제를 견줘 잊는 빠르기를 조금씩 맞춘다. 예상보다 자주 틀리면 커진다 (하루 이상 지난 복습만) */
export function tunePace(pace: number, ok: boolean, t: number, s: number): number {
  if (t < 1) return pace;
  const p = recall(t, s, pace);
  return Math.round(clamp(pace * Math.exp(0.08 * (p - (ok ? 1 : 0))), 0.5, 2.5) * 1000) / 1000;
}

/** 예전 기록(간격과 쉬운 정도)에서 옮겨 온다 */
export const fromOld = (iv: number, ease: number): Mem => ({ s: Math.max(0.5, iv), d: round(clamp(5.3 + (2.5 - ease) * 4, 1, 10)) });
