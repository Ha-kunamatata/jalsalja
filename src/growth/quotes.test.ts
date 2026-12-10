import { describe, it, expect } from 'vitest';
import * as Q from './quotes';
import { normalizeGrowth, type Book } from './model';

const book = (p: Partial<Book> = {}): Book => ({
  id: 'b1', title: '총, 균, 쇠', totalPages: 300, page: 0, status: 'reading', addedOn: '2026-12-01', startedOn: '2026-12-01',
  finishedOn: null, rating: null, pageLog: {}, ...p,
});

describe('quotePageError', () => {
  it('page is optional', () => {
    expect(Q.quotePageError(null, 300)).toBeNull();
    expect(Q.quotePageError(null, null)).toBeNull();
  });

  it('must be within 1..totalPages when known', () => {
    expect(Q.quotePageError(1, 300)).toBeNull();
    expect(Q.quotePageError(300, 300)).toBeNull();
    expect(Q.quotePageError(301, 300)).toBe('이 책은 300쪽까지예요');
    expect(Q.quotePageError(0, 300)).not.toBeNull();
    expect(Q.quotePageError(-5, null)).not.toBeNull();
    expect(Q.quotePageError(2.5, 300)).not.toBeNull();
  });

  it('any positive page when total is unknown', () => {
    expect(Q.quotePageError(9999, null)).toBeNull();
  });
});

describe('sortedQuotes', () => {
  it('orders by page, unknown pages last, keeps insert order on ties', () => {
    const b = book({
      quotes: [
        { id: 'a', text: 'A', addedOn: '2026-12-01' },
        { id: 'b', text: 'B', page: 120, addedOn: '2026-12-01' },
        { id: 'c', text: 'C', page: 12, addedOn: '2026-12-02' },
        { id: 'd', text: 'D', page: 120, addedOn: '2026-12-03' },
      ],
    });
    expect(Q.sortedQuotes(b).map((q) => q.id)).toEqual(['c', 'b', 'd', 'a']);
    expect(Q.quoteCount(b)).toBe(4);
    expect(Q.quoteCount(book())).toBe(0);
    expect(Q.sortedQuotes(book())).toEqual([]);
  });
});

describe('normalize quotes', () => {
  it('old books without quotes load without the field', () => {
    const g = normalizeGrowth({ books: [{ id: 'b1', title: '책', page: 3 }] });
    expect(g.books[0].quotes).toBeUndefined();
    expect('quotes' in g.books[0]).toBe(false);
  });

  it('drops empty text and bad pages, fills missing date', () => {
    const g = normalizeGrowth({
      books: [{
        id: 'b1', title: '책', totalPages: 100,
        quotes: [
          { id: 'a', text: '  좋은 문장  ', page: 12, addedOn: '2026-12-01' },
          { id: 'b', text: '   ' },
          { id: 'c', text: '쪽 없음', page: 'x' },
          { id: 'd', text: '쪽 0', page: 0, addedOn: 'bad' },
          { text: 'id 없음' },
        ],
      }],
    });
    expect(g.books[0].quotes).toEqual([
      { id: 'a', text: '좋은 문장', page: 12, addedOn: '2026-12-01' },
      { id: 'c', text: '쪽 없음', addedOn: '2000-01-01' },
      { id: 'd', text: '쪽 0', addedOn: '2000-01-01' },
    ]);
  });
});
