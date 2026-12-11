import { today, dateKey, keyDate } from './utils';

/** 가계부 입력 창 날짜 칸에 보일 말: 오늘, 어제, 12월 8일 (월), 다른 해면 2025. 3. 1. */
export function ledgerDateText(dk: string, now: Date = today()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dk)) return '날짜 고르기';
  const t = dateKey(now);
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (dk === t) return '오늘';
  if (dk === dateKey(y)) return '어제';
  const d = keyDate(dk);
  if (d.getFullYear() !== now.getFullYear()) return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})`;
}
