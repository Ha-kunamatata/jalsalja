// 책 밑줄, 메모
import type { Book, Quote } from './model';

/** 쪽 입력 확인: 괜찮으면 null, 아니면 알림 글. 비운 쪽(null)은 괜찮다 */
export function quotePageError(page: number | null, totalPages: number | null): string | null {
  if (page == null) return null;
  if (!Number.isInteger(page) || page < 1) return '쪽은 1 이상 정수로 입력해 주세요';
  if (totalPages != null && page > totalPages) return `이 책은 ${totalPages}쪽까지예요`;
  return null;
}

/** 쪽 순서로 (쪽이 없는 건 뒤에, 같으면 넣은 순서) */
export function sortedQuotes(b: Book): Quote[] {
  const list = (b.quotes || []).map((q, i) => ({ q, i }));
  list.sort((x, y) => {
    const a = x.q.page ?? Infinity, c = y.q.page ?? Infinity;
    return a !== c ? a - c : x.i - y.i;
  });
  return list.map((x) => x.q);
}

export const quoteCount = (b: Book): number => b.quotes?.length || 0;
